import {
  isDatabaseConfigured,
  isDemoModeEnabled,
  sendJson,
  withUnpooledTransaction
} from '../db/client.js';

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    sendJson(res, 405, { ok: false, error: 'Method not allowed' });
    return;
  }

  const databaseConfigured = isDatabaseConfigured();
  const demoMode = isDemoModeEnabled();

  if (!databaseConfigured) {
    sendJson(res, 200, {
      ok: true,
      service: 'nios-pwa-api',
      demoMode,
      databaseConfigured: false,
      databaseReachable: false,
      schemaReady: false,
      timestamp: new Date().toISOString()
    });
    return;
  }

  try {
    const check = await withUnpooledTransaction(
      async (client) => {
        const dbRes = await client.query(
          `SELECT current_database() AS database_name,
                  NOW() AS server_time,
                  to_regclass('public.students') AS students_table,
                  to_regclass('public.study_notes') AS study_notes_table,
                  app_current_role() AS rls_role`
        );
        const row = dbRes.rows[0] || {};
        return {
          databaseName: row.database_name || null,
          serverTime: row.server_time || null,
          schemaReady: Boolean(row.students_table && row.study_notes_table),
          rlsRole: row.rls_role || null
        };
      },
      { actorRole: 'service', actorId: 'health-check' }
    );

    sendJson(res, 200, {
      ok: true,
      service: 'nios-pwa-api',
      demoMode,
      databaseConfigured: true,
      databaseReachable: true,
      schemaReady: check.schemaReady,
      serverTime: check.serverTime,
      timestamp: new Date().toISOString()
    });
  } catch {
    sendJson(res, 503, {
      ok: false,
      service: 'nios-pwa-api',
      demoMode,
      databaseConfigured: true,
      databaseReachable: false,
      error: 'Database health check failed',
      timestamp: new Date().toISOString()
    });
  }
}
