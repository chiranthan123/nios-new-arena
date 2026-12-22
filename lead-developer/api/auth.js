import {
  buildClearSessionCookie,
  buildSessionCookie,
  getAuthenticatedUser,
  isDatabaseConfigured,
  isDemoModeEnabled,
  readJsonBody,
  sendJson,
  signToken,
  verifyPassword,
  withUnpooledTransaction
} from '../db/client.js';

const DEMO_ROLE_SPECS = {
  coordinator: {
    id: 'demo-center-1',
    email: 'coordinator@nios-center.org',
    name: 'Asha Verma',
    role: 'coordinator',
    centerCode: 'DL-041',
    monitoringCenterId: 1,
    instituteId: 1,
    teacherId: null,
    studentId: null
  },
  monitoring_center: {
    id: 'demo-center-1',
    email: 'coordinator@nios-center.org',
    name: 'Asha Verma',
    role: 'monitoring_center',
    centerCode: 'MC-DEL-01',
    monitoringCenterId: 1,
    instituteId: null,
    teacherId: null,
    studentId: null
  },
  institute: {
    id: 'demo-institute-1',
    email: 'institute@nios-center.org',
    name: 'Dr. Arvind Kulkarni',
    role: 'institute',
    centerCode: 'DL-041',
    monitoringCenterId: 1,
    instituteId: 1,
    teacherId: null,
    studentId: null
  },
  mentor: {
    id: 'demo-teacher-1',
    email: 'mentor@nios-center.org',
    name: 'Rohan Nair',
    role: 'mentor',
    centerCode: 'DL-041',
    monitoringCenterId: 1,
    instituteId: 1,
    teacherId: 1,
    studentId: null
  },
  teacher: {
    id: 'demo-teacher-1',
    email: 'mentor@nios-center.org',
    name: 'Rohan Nair',
    role: 'teacher',
    centerCode: 'DL-041',
    monitoringCenterId: 1,
    instituteId: 1,
    teacherId: 1,
    studentId: null
  },
  field: {
    id: 'demo-field-1',
    email: 'field@nios-center.org',
    name: 'Meena Kumari',
    role: 'field',
    centerCode: 'DL-041',
    monitoringCenterId: 1,
    instituteId: 1,
    teacherId: null,
    studentId: null
  },
  student: {
    id: 'demo-student-1',
    email: 'kavita@nios-learner.org',
    name: 'Kavita Sharma',
    role: 'student',
    centerCode: 'DL-041',
    monitoringCenterId: 1,
    instituteId: 1,
    teacherId: 1,
    studentId: 1
  }
};

function sanitizeUserResponse(user) {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    centerCode: user.centerCode || '',
    monitoringCenterId: user.monitoringCenterId ?? null,
    instituteId: user.instituteId ?? null,
    teacherId: user.teacherId ?? null,
    studentId: user.studentId ?? null,
    authMode: user.authMode || 'password'
  };
}

function parseConfiguredAuthUsers() {
  const raw = process.env.AUTH_USERS_JSON || '';
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

async function resolveScopeFromDb(client, seed) {
  const resolved = { ...seed };

  if (seed.role === 'monitoring_center' || seed.role === 'coordinator') {
    const mcRes = await client.query(
      'SELECT id, center_code, coordinator_name, contact_email FROM monitoring_centers WHERE LOWER(contact_email) = $1 OR center_code = $2 ORDER BY id LIMIT 1',
      [String(seed.email || '').toLowerCase(), String(seed.centerCode || '')]
    );
    if (mcRes.rows[0]) {
      resolved.monitoringCenterId = Number(mcRes.rows[0].id);
      resolved.centerCode = seed.centerCode || mcRes.rows[0].center_code;
      resolved.name = seed.name || mcRes.rows[0].coordinator_name;
    }
    const instRes = await client.query(
      'SELECT id, institute_code FROM institutes WHERE monitoring_center_id = $1 ORDER BY id LIMIT 1',
      [resolved.monitoringCenterId || 0]
    );
    if (instRes.rows[0] && seed.role === 'coordinator') {
      resolved.instituteId = Number(instRes.rows[0].id);
      resolved.centerCode = instRes.rows[0].institute_code;
    }
  } else if (seed.role === 'teacher' || seed.role === 'mentor') {
    const tRes = await client.query(
      `SELECT t.id, t.institute_id, t.full_name, i.monitoring_center_id, i.institute_code
       FROM teachers t
       JOIN institutes i ON i.id = t.institute_id
       WHERE LOWER(t.email) = $1
       LIMIT 1`,
      [String(seed.email || '').toLowerCase()]
    );
    if (tRes.rows[0]) {
      resolved.teacherId = Number(tRes.rows[0].id);
      resolved.instituteId = Number(tRes.rows[0].institute_id);
      resolved.monitoringCenterId = Number(tRes.rows[0].monitoring_center_id);
      resolved.centerCode = tRes.rows[0].institute_code;
      resolved.name = seed.name || tRes.rows[0].full_name;
    }
  } else if (seed.role === 'institute' || seed.role === 'field') {
    const iRes = await client.query(
      'SELECT id, monitoring_center_id, institute_code FROM institutes WHERE institute_code = $1 ORDER BY id LIMIT 1',
      [String(seed.centerCode || 'DL-041')]
    );
    if (iRes.rows[0]) {
      resolved.instituteId = Number(iRes.rows[0].id);
      resolved.monitoringCenterId = Number(iRes.rows[0].monitoring_center_id);
      resolved.centerCode = iRes.rows[0].institute_code;
    }
  } else if (seed.role === 'student') {
    const sRes = await client.query(
      `SELECT s.id, s.institute_id, s.primary_teacher_id, s.full_name, i.monitoring_center_id, i.institute_code
       FROM students s
       JOIN institutes i ON i.id = s.institute_id
       WHERE ($1::bigint IS NOT NULL AND s.id = $1::bigint)
          OR ($2 <> '' AND s.student_code = $2)
       ORDER BY s.id
       LIMIT 1`,
      [seed.studentId ? Number(seed.studentId) : null, String(seed.studentCode || 'STU-DL041-01')]
    );
    if (sRes.rows[0]) {
      resolved.studentId = Number(sRes.rows[0].id);
      resolved.instituteId = Number(sRes.rows[0].institute_id);
      resolved.teacherId = sRes.rows[0].primary_teacher_id ? Number(sRes.rows[0].primary_teacher_id) : null;
      resolved.monitoringCenterId = Number(sRes.rows[0].monitoring_center_id);
      resolved.centerCode = sRes.rows[0].institute_code;
      resolved.name = seed.name || sRes.rows[0].full_name;
    }
  }

  return resolved;
}

async function authenticateWithPassword(email, password) {
  const configuredUsers = parseConfiguredAuthUsers();
  const hasDb = isDatabaseConfigured();

  if (hasDb) {
    const dbResult = await withUnpooledTransaction(
      async (client) => {
        const reg = await client.query("SELECT to_regclass('public.app_users') AS tbl");
        if (reg.rows[0] && reg.rows[0].tbl) {
          const userRes = await client.query(
            `SELECT id, email, name, role, center_code, password_hash,
                    monitoring_center_id, institute_id, teacher_id, student_id, is_active
             FROM app_users
             WHERE LOWER(email) = $1
             LIMIT 1`,
            [email]
          );
          const row = userRes.rows[0];
          if (!row || !row.is_active || !verifyPassword(password, row.password_hash)) {
            return { status: 'invalid' };
          }
          return {
            status: 'ok',
            user: {
              id: String(row.id),
              email: row.email,
              name: row.name,
              role: row.role,
              centerCode: row.center_code || '',
              monitoringCenterId: row.monitoring_center_id ? Number(row.monitoring_center_id) : null,
              instituteId: row.institute_id ? Number(row.institute_id) : null,
              teacherId: row.teacher_id ? Number(row.teacher_id) : null,
              studentId: row.student_id ? Number(row.student_id) : null,
              authMode: 'password'
            }
          };
        }

        if (configuredUsers) {
          const match = configuredUsers.find(
            (u) => String(u.email || '').trim().toLowerCase() === email
          );
          if (!match || !verifyPassword(password, match.passwordHash)) {
            return { status: 'invalid' };
          }
          const scoped = await resolveScopeFromDb(client, {
            id: String(match.id || email),
            email,
            name: match.name || email,
            role: String(match.role || 'teacher'),
            centerCode: match.centerCode || 'DL-041',
            monitoringCenterId: match.monitoringCenterId ?? null,
            instituteId: match.instituteId ?? null,
            teacherId: match.teacherId ?? null,
            studentId: match.studentId ?? null,
            studentCode: match.studentCode || '',
            authMode: 'password'
          });
          return { status: 'ok', user: scoped };
        }

        return { status: 'unconfigured' };
      },
      { actorRole: 'service', actorId: 'auth-service' }
    );

    return dbResult;
  }

  if (configuredUsers) {
    const match = configuredUsers.find(
      (u) => String(u.email || '').trim().toLowerCase() === email
    );
    if (!match || !verifyPassword(password, match.passwordHash)) {
      return { status: 'invalid' };
    }
    return {
      status: 'ok',
      user: {
        id: String(match.id || email),
        email,
        name: match.name || email,
        role: String(match.role || 'teacher'),
        centerCode: match.centerCode || 'DL-041',
        monitoringCenterId: match.monitoringCenterId ?? null,
        instituteId: match.instituteId ?? null,
        teacherId: match.teacherId ?? null,
        studentId: match.studentId ?? null,
        authMode: 'password'
      }
    };
  }

  return { status: 'unconfigured' };
}

function issueSessionResponse(req, res, user, demoMode) {
  const safeUser = sanitizeUserResponse(user);
  const token = signToken(safeUser);
  const cookie = buildSessionCookie(token, req);
  sendJson(
    res,
    200,
    { ok: true, user: safeUser, demoMode },
    { 'Set-Cookie': cookie, 'Cache-Control': 'no-store' }
  );
}

export default async function handler(req, res) {
  const demoMode = isDemoModeEnabled();

  if (req.method === 'GET') {
    const user = getAuthenticatedUser(req);
    if (!user) {
      sendJson(res, 401, { ok: false, error: 'Authentication required', demoMode });
      return;
    }
    sendJson(
      res,
      200,
      { ok: true, user: sanitizeUserResponse(user), demoMode },
      { 'Cache-Control': 'no-store' }
    );
    return;
  }

  if (req.method === 'DELETE') {
    sendJson(
      res,
      200,
      { ok: true },
      { 'Set-Cookie': buildClearSessionCookie(req), 'Cache-Control': 'no-store' }
    );
    return;
  }

  if (req.method === 'POST') {
    let body;
    try {
      body = await readJsonBody(req);
    } catch {
      sendJson(res, 400, { ok: false, error: 'Malformed JSON body' });
      return;
    }

    if (body.action === 'logout') {
      sendJson(
        res,
        200,
        { ok: true },
        { 'Set-Cookie': buildClearSessionCookie(req), 'Cache-Control': 'no-store' }
      );
      return;
    }

    // Dual-mode demo role login: strictly gated by DEMO_MODE === 'true'
    if (body.action === 'demo_login' || body.demo === true) {
      if (!demoMode) {
        sendJson(res, 403, { ok: false, error: 'Demo mode is disabled' });
        return;
      }

      const requestedRole = String(body.role || 'coordinator').trim().toLowerCase();
      const baseSpec = DEMO_ROLE_SPECS[requestedRole];
      if (!baseSpec) {
        sendJson(res, 400, { ok: false, error: 'Unsupported demo role' });
        return;
      }

      let demoUser = { ...baseSpec, authMode: 'demo' };
      if (isDatabaseConfigured()) {
        try {
          demoUser = await withUnpooledTransaction(
            (client) => resolveScopeFromDb(client, demoUser),
            { actorRole: 'service', actorId: 'auth-demo' }
          );
        } catch {
          // Fall back to static demo scope IDs if DB is unreachable during local preview
        }
      }

      issueSessionResponse(req, res, demoUser, true);
      return;
    }

    // Standard password login deriving scope strictly server-side
    const email = String(body.email || '').trim().toLowerCase();
    const password = typeof body.password === 'string' ? body.password : '';
    if (!email || !password) {
      sendJson(res, 400, { ok: false, error: 'Email and password are required' });
      return;
    }

    try {
      const authResult = await authenticateWithPassword(email, password);
      if (authResult.status === 'unconfigured') {
        sendJson(res, 503, {
          ok: false,
          error: 'Password auth store is not configured (set app_users table or AUTH_USERS_JSON)'
        });
        return;
      }
      if (authResult.status !== 'ok') {
        sendJson(res, 401, { ok: false, error: 'Invalid email or password' });
        return;
      }

      issueSessionResponse(req, res, authResult.user, demoMode);
    } catch {
      sendJson(res, 500, { ok: false, error: 'Authentication service error' });
    }
    return;
  }

  sendJson(res, 405, { ok: false, error: 'Method not allowed' });
}
