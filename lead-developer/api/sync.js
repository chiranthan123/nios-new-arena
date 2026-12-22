import {
  buildRlsContextFromUser,
  getAuthenticatedUser,
  isDatabaseConfigured,
  mapPgErrorStatus,
  readJsonBody,
  sendJson,
  withUnpooledTransaction
} from '../db/client.js';

const MAX_SYNC_BATCH_SIZE = 100;

async function processSyncEvent(client, event, user) {
  const eventId = String(event.id || `evt-${Date.now()}`);
  const type = String(event.type || '').trim();
  const payload = event.payload && typeof event.payload === 'object' ? event.payload : {};

  if (type === 'teaching_session.upsert') {
    const instituteId = Number(user.instituteId || payload.instituteId || 0);
    const teacherId = Number(user.teacherId || payload.teacherId || 0);
    const subjectId = Number(payload.subjectId || 0);
    if (!instituteId || !teacherId || !subjectId || !payload.sessionDate || !payload.title) {
      return { id: eventId, type, status: 'rejected', error: 'Missing required session fields' };
    }
    const topicIds = Array.isArray(payload.topicIds)
      ? payload.topicIds.map((v) => Number(v)).filter((n) => Number.isFinite(n) && n > 0)
      : [];

    const res = await client.query(
      `SELECT upsert_teaching_session(
         $1::bigint, $2::bigint, $3::bigint, $4::date, $5::text,
         $6::text, $7::text, $8::text, $9::time, $10::time, $11::text, $12::bigint[]
       ) AS session_id`,
      [
        instituteId,
        teacherId,
        subjectId,
        payload.sessionDate,
        String(payload.title),
        String(payload.mode || 'in_person'),
        String(payload.summary || ''),
        String(payload.status || 'scheduled'),
        payload.startTime || null,
        payload.endTime || null,
        String(payload.clientUid || eventId),
        topicIds
      ]
    );
    return {
      id: eventId,
      type,
      status: 'synced',
      sessionId: res.rows[0] ? Number(res.rows[0].session_id) : null,
      syncedAt: new Date().toISOString()
    };
  }

  if (type === 'attendance.mark') {
    const sessionId = Number(payload.sessionId || 0);
    const teacherId = Number(user.teacherId || payload.teacherId || 0);
    const records = Array.isArray(payload.records) ? payload.records : null;
    if (!sessionId || !records) {
      return { id: eventId, type, status: 'rejected', error: 'sessionId and records[] required' };
    }
    const res = await client.query(
      'SELECT mark_session_attendance($1::bigint, $2::bigint, $3::jsonb) AS updated_count',
      [sessionId, teacherId || null, JSON.stringify(records)]
    );
    return {
      id: eventId,
      type,
      status: 'synced',
      updatedCount: res.rows[0] ? Number(res.rows[0].updated_count) : 0,
      syncedAt: new Date().toISOString()
    };
  }

  if (type === 'study_note.upsert') {
    const instituteId = Number(user.instituteId || payload.instituteId || 0);
    const teacherId = Number(user.teacherId || payload.teacherId || 0);
    if (!instituteId || !teacherId || !payload.resourceTypeCode || !payload.title) {
      return { id: eventId, type, status: 'rejected', error: 'Missing required study note fields' };
    }
    const targets = Array.isArray(payload.targets)
      ? payload.targets
      : [{ target_scope: 'all_institute' }];

    const res = await client.query(
      `SELECT upsert_study_note(
         $1::bigint, $2::bigint, $3::text, $4::text, $5::text,
         $6::text, $7::text, $8::text, $9::bigint, $10::bigint,
         $11::boolean, $12::boolean, $13::text, $14::jsonb
       ) AS note_id`,
      [
        instituteId,
        teacherId,
        String(payload.resourceTypeCode),
        String(payload.title),
        String(payload.bodyText || ''),
        String(payload.resourceUrl || ''),
        String(payload.fileName || ''),
        String(payload.mimeType || ''),
        payload.subjectId ? Number(payload.subjectId) : null,
        payload.topicId ? Number(payload.topicId) : null,
        Boolean(payload.isPinned),
        payload.isPublished !== false,
        String(payload.clientUid || eventId),
        JSON.stringify(targets)
      ]
    );
    return {
      id: eventId,
      type,
      status: 'synced',
      noteId: res.rows[0] ? Number(res.rows[0].note_id) : null,
      syncedAt: new Date().toISOString()
    };
  }

  if (type === 'student.update') {
    const studentId = Number(payload.id || payload.studentId || 0);
    if (!studentId) {
      return { id: eventId, type, status: 'rejected', error: 'student id required' };
    }
    const res = await client.query(
      `UPDATE nios_enrollment_records
       SET tma_submitted = COALESCE($2::integer, tma_submitted),
           exam_ready = COALESCE($3::boolean, exam_ready),
           notes = COALESCE($4::text, notes)
       WHERE student_id = $1::bigint
       RETURNING student_id`,
      [
        studentId,
        typeof payload.tmaSubmitted === 'number' ? payload.tmaSubmitted : null,
        typeof payload.examReady === 'boolean' ? payload.examReady : null,
        typeof payload.notes === 'string' ? payload.notes : null
      ]
    );
    if (res.rowCount === 0) {
      return { id: eventId, type, status: 'rejected', error: 'Student record not found or forbidden' };
    }
    return { id: eventId, type, status: 'synced', syncedAt: new Date().toISOString() };
  }

  if (type === 'student.create') {
    if (!payload.fullName || !payload.enrollmentNo) {
      return { id: eventId, type, status: 'rejected', error: 'fullName and enrollmentNo required' };
    }
    const instituteId = Number(user.instituteId || 0);
    if (!instituteId) {
      return { id: eventId, type, status: 'rejected', error: 'No institute scope assigned to user' };
    }

    const streamCode = payload.stream === 'Sr. Secondary' ? 'SR_SEC' : 'SEC';
    const streamRes = await client.query(
      'SELECT id FROM nios_streams WHERE code = $1 LIMIT 1',
      [streamCode]
    );
    if (!streamRes.rows[0]) {
      return { id: eventId, type, status: 'rejected', error: `Unknown stream code: ${streamCode}` };
    }

    const studentCode = String(payload.studentCode || `STU-${payload.enrollmentNo}`);
    const studentRes = await client.query(
      `INSERT INTO students (institute_id, primary_teacher_id, student_code, full_name)
       VALUES ($1::bigint, $2::bigint, $3::text, $4::text)
       ON CONFLICT (student_code) DO UPDATE SET full_name = EXCLUDED.full_name
       RETURNING id`,
      [instituteId, user.teacherId ? Number(user.teacherId) : null, studentCode, String(payload.fullName)]
    );
    const createdStudentId = Number(studentRes.rows[0].id);

    await client.query(
      `INSERT INTO nios_enrollment_records (
         student_id, stream_id, enrollment_no, admission_session, tma_submitted, tma_total, exam_ready, notes
       ) VALUES ($1::bigint, $2::bigint, $3::text, $4::text, $5::integer, $6::integer, $7::boolean, $8::text)
       ON CONFLICT (enrollment_no) DO UPDATE SET
         tma_submitted = EXCLUDED.tma_submitted,
         exam_ready = EXCLUDED.exam_ready,
         notes = EXCLUDED.notes`,
      [
        createdStudentId,
        Number(streamRes.rows[0].id),
        String(payload.enrollmentNo),
        String(payload.admissionSession || 'Oct-2026'),
        Number(payload.tmaSubmitted || 0),
        Number(payload.tmaTotal || 5),
        Boolean(payload.examReady),
        String(payload.notes || '')
      ]
    );

    return {
      id: eventId,
      type,
      status: 'synced',
      studentId: createdStudentId,
      syncedAt: new Date().toISOString()
    };
  }

  return { id: eventId, type: type || 'unknown', status: 'rejected', error: 'Unsupported event type' };
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    sendJson(res, 405, { ok: false, error: 'Method not allowed' });
    return;
  }

  const user = getAuthenticatedUser(req);
  if (!user) {
    sendJson(res, 401, { ok: false, error: 'Authentication required' });
    return;
  }

  if (user.role === 'student') {
    sendJson(res, 403, { ok: false, error: 'Students cannot submit sync batches' });
    return;
  }

  if (!isDatabaseConfigured()) {
    sendJson(res, 503, { ok: false, error: 'Database is not configured' });
    return;
  }

  let body;
  try {
    body = await readJsonBody(req);
  } catch {
    sendJson(res, 400, { ok: false, error: 'Malformed JSON body' });
    return;
  }

  if (!Array.isArray(body.events)) {
    sendJson(res, 400, { ok: false, error: 'events must be an array' });
    return;
  }

  if (body.events.length > MAX_SYNC_BATCH_SIZE) {
    sendJson(res, 400, {
      ok: false,
      error: `Batch exceeds maximum size of ${MAX_SYNC_BATCH_SIZE} events`
    });
    return;
  }

  const rlsContext = buildRlsContextFromUser(user);

  try {
    const results = await withUnpooledTransaction(async (client) => {
      const outcomes = [];
      for (const evt of body.events) {
        if (!evt || typeof evt !== 'object') {
          outcomes.push({ id: 'invalid', type: 'unknown', status: 'rejected', error: 'Invalid event object' });
          continue;
        }
        outcomes.push(await processSyncEvent(client, evt, user));
      }
      return outcomes;
    }, rlsContext);

    const syncedCount = results.filter((r) => r.status === 'synced').length;
    const failedCount = results.length - syncedCount;
    const statusCode = failedCount > 0 && syncedCount > 0 ? 207 : failedCount > 0 ? 400 : 200;

    sendJson(res, statusCode, {
      ok: failedCount === 0,
      actor: user.email || user.id,
      syncedCount,
      failedCount,
      results
    });
  } catch (err) {
    const statusCode = mapPgErrorStatus(err);
    sendJson(res, statusCode, {
      ok: false,
      error: statusCode === 403 ? 'Forbidden by RLS policy' : 'Sync transaction failed'
    });
  }
}
