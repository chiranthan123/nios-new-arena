import {
  buildRlsContextFromUser,
  getAuthenticatedUser,
  isDatabaseConfigured,
  mapPgErrorStatus,
  readJsonBody,
  sendJson,
  withUnpooledTransaction
} from '../db/client.js';

function mapStudentRow(row) {
  return {
    id: Number(row.id),
    studentCode: row.student_code,
    enrollmentNo: row.enrollment_no || '',
    fullName: row.full_name,
    stream: row.stream_name || 'Secondary',
    centerCode: row.institute_code || '',
    attendancePct: Number(row.attendance_pct || 0),
    tmaSubmitted: Number(row.tma_submitted || 0),
    tmaTotal: Number(row.tma_total || 5),
    examReady: Boolean(row.exam_ready),
    lastContacted: row.last_contacted ? String(row.last_contacted).slice(0, 10) : '',
    notes: row.notes || ''
  };
}

function computeSummary(list) {
  const total = list.length;
  const examReady = list.filter((s) => s.examReady).length;
  const avgAttendance = total
    ? Math.round(list.reduce((sum, s) => sum + s.attendancePct, 0) / total)
    : 0;
  const tmaDone = list.reduce((sum, s) => sum + s.tmaSubmitted, 0);
  const tmaTotal = list.reduce((sum, s) => sum + s.tmaTotal, 0);
  return {
    total,
    examReady,
    avgAttendance,
    tmaCompletionPct: tmaTotal ? Math.round((tmaDone / tmaTotal) * 100) : 0
  };
}

async function queryStudentsWithRls(client, { streamFilter, centerFilter }) {
  const params = [];
  const whereClauses = ['s.is_active = TRUE'];

  if (streamFilter) {
    params.push(streamFilter);
    whereClauses.push(`(LOWER(str.name) = LOWER($${params.length}) OR LOWER(str.code) = LOWER($${params.length}))`);
  }

  if (centerFilter) {
    params.push(centerFilter);
    whereClauses.push(`LOWER(i.institute_code) = LOWER($${params.length})`);
  }

  const sql = `
    SELECT
      s.id,
      s.student_code,
      s.full_name,
      i.institute_code,
      er.enrollment_no,
      COALESCE(str.name, 'Secondary') AS stream_name,
      COALESCE(er.tma_submitted, 0) AS tma_submitted,
      COALESCE(er.tma_total, 5) AS tma_total,
      COALESCE(er.exam_ready, FALSE) AS exam_ready,
      COALESCE(er.notes, '') AS notes,
      GREATEST(s.updated_at, COALESCE(er.updated_at, s.updated_at))::date AS last_contacted,
      COALESCE(
        ROUND(
          100.0 * COUNT(sa.id) FILTER (WHERE sa.status_code IN ('present', 'late'))
          / NULLIF(COUNT(sa.id), 0)
        )::int,
        0
      ) AS attendance_pct
    FROM students s
    JOIN institutes i ON i.id = s.institute_id
    LEFT JOIN nios_enrollment_records er ON er.student_id = s.id
    LEFT JOIN nios_streams str ON str.id = er.stream_id
    LEFT JOIN study_attendance sa ON sa.student_id = s.id
    WHERE ${whereClauses.join(' AND ')}
    GROUP BY s.id, i.institute_code, er.enrollment_no, str.name, er.tma_submitted,
             er.tma_total, er.exam_ready, er.notes, er.updated_at
    ORDER BY s.id ASC
  `;

  const result = await client.query(sql, params);
  return result.rows.map(mapStudentRow);
}

export default async function handler(req, res) {
  const user = getAuthenticatedUser(req);
  if (!user) {
    sendJson(res, 401, { ok: false, error: 'Authentication required' });
    return;
  }

  if (!isDatabaseConfigured()) {
    sendJson(res, 503, { ok: false, error: 'Database is not configured' });
    return;
  }

  const rlsContext = buildRlsContextFromUser(user);

  if (req.method === 'GET') {
    try {
      const url = new URL(req.url || '/api/students', 'http://localhost');
      const streamFilter = (url.searchParams.get('stream') || '').trim();
      const centerFilter = (url.searchParams.get('center') || '').trim();

      const students = await withUnpooledTransaction(
        (client) => queryStudentsWithRls(client, { streamFilter, centerFilter }),
        rlsContext
      );

      sendJson(res, 200, {
        ok: true,
        students,
        summary: computeSummary(students)
      });
    } catch (err) {
      const statusCode = mapPgErrorStatus(err);
      sendJson(res, statusCode, {
        ok: false,
        error: statusCode === 403 ? 'Forbidden by RLS policy' : 'Failed to load students'
      });
    }
    return;
  }

  if (req.method === 'POST') {
    if (user.role === 'student') {
      sendJson(res, 403, { ok: false, error: 'Students cannot modify learner records' });
      return;
    }

    let body;
    try {
      body = await readJsonBody(req);
    } catch {
      sendJson(res, 400, { ok: false, error: 'Malformed JSON body' });
      return;
    }

    const numericId = Number(body.id || body.studentId || 0);

    try {
      const outcome = await withUnpooledTransaction(async (client) => {
        if (numericId > 0) {
          const updateRes = await client.query(
            `UPDATE nios_enrollment_records
             SET tma_submitted = COALESCE($2::integer, tma_submitted),
                 exam_ready = COALESCE($3::boolean, exam_ready),
                 notes = COALESCE($4::text, notes)
             WHERE student_id = $1::bigint
             RETURNING student_id`,
            [
              numericId,
              typeof body.tmaSubmitted === 'number' ? Math.max(0, Math.floor(body.tmaSubmitted)) : null,
              typeof body.examReady === 'boolean' ? body.examReady : null,
              typeof body.notes === 'string' ? body.notes : null
            ]
          );

          if (updateRes.rowCount === 0) {
            return { statusCode: 404, payload: { ok: false, error: 'Student not found or forbidden' } };
          }

          const allStudents = await queryStudentsWithRls(client, { streamFilter: '', centerFilter: '' });
          const updatedStudent = allStudents.find((s) => s.id === numericId) || null;
          return {
            statusCode: 200,
            payload: { ok: true, student: updatedStudent, summary: computeSummary(allStudents) }
          };
        }

        const fullName = String(body.fullName || '').trim();
        const enrollmentNo = String(body.enrollmentNo || '').trim();
        if (!fullName || !enrollmentNo) {
          return {
            statusCode: 400,
            payload: { ok: false, error: 'fullName and enrollmentNo are required' }
          };
        }

        let instituteId = user.instituteId ? Number(user.instituteId) : null;
        if (!instituteId) {
          const centerCode = String(body.centerCode || '').trim();
          const instRes = await client.query(
            centerCode
              ? 'SELECT id FROM institutes WHERE UPPER(institute_code) = UPPER($1) LIMIT 1'
              : 'SELECT id FROM institutes ORDER BY id ASC LIMIT 1',
            centerCode ? [centerCode] : []
          );
          if (instRes.rows[0]) {
            instituteId = Number(instRes.rows[0].id);
          }
        }

        if (!instituteId) {
          return {
            statusCode: 403,
            payload: { ok: false, error: 'No accessible institute scope found for user' }
          };
        }

        const streamCode = body.stream === 'Sr. Secondary' ? 'SR_SEC' : 'SEC';
        const streamRes = await client.query(
          'SELECT id FROM nios_streams WHERE code = $1 LIMIT 1',
          [streamCode]
        );
        if (!streamRes.rows[0]) {
          return { statusCode: 400, payload: { ok: false, error: 'Invalid NIOS stream' } };
        }

        const studentCode = String(body.studentCode || `STU-${enrollmentNo}`).trim();
        const insertedStudent = await client.query(
          `INSERT INTO students (institute_id, primary_teacher_id, student_code, full_name)
           VALUES ($1::bigint, $2::bigint, $3::text, $4::text)
           RETURNING id`,
          [instituteId, user.teacherId ? Number(user.teacherId) : null, studentCode, fullName]
        );
        const createdId = Number(insertedStudent.rows[0].id);

        await client.query(
          `INSERT INTO nios_enrollment_records (
             student_id, stream_id, enrollment_no, admission_session,
             tma_submitted, tma_total, exam_ready, notes
           ) VALUES ($1::bigint, $2::bigint, $3::text, $4::text, $5::integer, $6::integer, $7::boolean, $8::text)`,
          [
            createdId,
            Number(streamRes.rows[0].id),
            enrollmentNo,
            String(body.admissionSession || 'Oct-2026'),
            Math.max(0, Number(body.tmaSubmitted || 0)),
            Math.max(1, Number(body.tmaTotal || 5)),
            Boolean(body.examReady),
            String(body.notes || '')
          ]
        );

        const allStudents = await queryStudentsWithRls(client, { streamFilter: '', centerFilter: '' });
        const createdStudent = allStudents.find((s) => s.id === createdId) || null;
        return {
          statusCode: 201,
          payload: { ok: true, student: createdStudent, summary: computeSummary(allStudents) }
        };
      }, rlsContext);

      sendJson(res, outcome.statusCode, outcome.payload);
    } catch (err) {
      const statusCode = mapPgErrorStatus(err);
      sendJson(res, statusCode, {
        ok: false,
        error:
          statusCode === 409
            ? 'Student code or enrollment number already exists'
            : statusCode === 403
              ? 'Forbidden by RLS policy'
              : 'Failed to save student record'
      });
    }
    return;
  }

  sendJson(res, 405, { ok: false, error: 'Method not allowed' });
}
