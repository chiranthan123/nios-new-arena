import { AuditDiffTable, EnrollmentCard, RollupSummary } from './Reports.jsx';
import { NotesLibrary } from './features.jsx';

export function MonitorDashboard({
  user,
  students = [],
  topics = [],
  topicProgress = [],
  sessions = [],
  attendance = [],
  notes = [],
  subjects = [],
  auditLogs = [],
  queueCount = 0,
  onSyncNow,
  onOpenNote,
  onOpenTab
}) {
  const lowAttendanceCount = students.filter((s) => Number(s.attendancePct ?? 0) < 75).length;

  return (
    <div className="bento-grid">
      <section className="panel bento-span-8">
        <div className="panel-header">
          <div>
            <span className="role-kicker">Category A · Monitoring Center</span>
            <h2>{user.centerCode || 'MC-DEL-01'} Regional Overview</h2>
            <p className="muted">
              Oversight across accredited institutes, attendance thresholds, note coverage, and audit trail.
            </p>
          </div>
          <div className="row-actions">
            <button type="button" className="btn btn-sm" onClick={onSyncNow}>
              Sync ({queueCount})
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => onOpenTab && onOpenTab('reports')}
            >
              Reports
            </button>
          </div>
        </div>

        <div className="stats-grid">
          <div className="stat-card">
            <span className="stat-label">Learners</span>
            <strong className="stat-value">{students.length}</strong>
          </div>
          <div className="stat-card">
            <span className="stat-label">Sessions</span>
            <strong className="stat-value">{sessions.length}</strong>
          </div>
          <div className="stat-card">
            <span className="stat-label">At-Risk (&lt;75%)</span>
            <strong
              className={lowAttendanceCount > 0 ? 'stat-value text-emphasis' : 'stat-value'}
              aria-label={`At-risk learners: ${lowAttendanceCount}`}
            >
              {lowAttendanceCount}
            </strong>
          </div>
          <div className="stat-card">
            <span className="stat-label">Queued</span>
            <strong className="stat-value" aria-label={`Queued mutations: ${queueCount}`}>
              {queueCount}
            </strong>
          </div>
        </div>
      </section>

      <section className="panel bento-span-4">
        <span className="role-kicker">System Posture</span>
        <h2>Sync &amp; Compliance</h2>
        <p className="muted" style={{ marginBottom: '14px' }}>
          Monochrome Flow OS telemetry across RLS-scoped records.
        </p>
        <div className="stack">
          <div className="stat-card bento-span-12" style={{ gridColumn: '1 / -1' }}>
            <span className="stat-label">Pending Offline Mutations</span>
            <strong className="stat-value">{queueCount}</strong>
            <span className="muted small">
              {queueCount > 0 ? '[!] Awaiting replay via /api/sync' : 'All changes synchronized'}
            </span>
          </div>
        </div>
      </section>

      <div className="bento-span-12">
        <RollupSummary
          students={students}
          topics={topics}
          topicProgress={topicProgress}
          notes={notes}
          attendance={attendance}
          title="Regional Performance Rollup"
        />
      </div>

      <div className="bento-span-12">
        <NotesLibrary
          notes={notes}
          subjects={subjects}
          canEdit={false}
          onOpenNote={onOpenNote}
        />
      </div>

      <div className="bento-span-12">
        <AuditDiffTable logs={auditLogs} />
      </div>
    </div>
  );
}

export function AdminDashboard({
  user,
  students = [],
  topics = [],
  topicProgress = [],
  sessions = [],
  attendance = [],
  notes = [],
  subjects = [],
  auditLogs = [],
  queueCount = 0,
  onSyncNow,
  onNewSession,
  onOpenAttendance,
  onComposeNote,
  onEditNote,
  onOpenNote
}) {
  return (
    <div className="bento-grid">
      <section className="panel bento-span-7">
        <div className="panel-header" style={{ marginBottom: 0 }}>
          <div>
            <span className="role-kicker">Category B · Institute Admin</span>
            <h2>Study Center {user.centerCode || 'DL-041'}</h2>
            <p className="muted">
              Manage enrollment readiness, teaching sessions, attendance matrices, and study notes.
            </p>
          </div>
        </div>
      </section>

      <section className="panel bento-span-5">
        <span className="role-kicker">Quick Actions</span>
        <div className="row-actions" style={{ marginTop: '10px' }}>
          <button type="button" className="btn btn-sm" onClick={onSyncNow}>
            Sync ({queueCount})
          </button>
          <button type="button" className="btn btn-sm" onClick={onNewSession}>
            New Session
          </button>
          <button
            type="button"
            className="btn btn-sm"
            disabled={sessions.length === 0}
            onClick={() => onOpenAttendance && onOpenAttendance(sessions[0])}
          >
            Attendance
          </button>
          <button type="button" className="btn btn-primary btn-sm" onClick={onComposeNote}>
            Publish Note
          </button>
        </div>
      </section>

      <div className="bento-span-12">
        <RollupSummary
          students={students}
          topics={topics}
          topicProgress={topicProgress}
          notes={notes}
          attendance={attendance}
          title="Institute Rollup"
        />
      </div>

      <section className="panel bento-span-12">
        <div className="panel-header">
          <div>
            <h2>Enrollment Roster ({students.length})</h2>
            <p className="muted">Admission, fee, TMA, and hall-ticket readiness snapshot.</p>
          </div>
        </div>
        <div className="cards-grid">
          {students.map((student) => (
            <EnrollmentCard key={student.id} student={student} />
          ))}
        </div>
      </section>

      <div className="bento-span-12">
        <NotesLibrary
          notes={notes}
          subjects={subjects}
          canEdit
          onComposeNote={onComposeNote}
          onEditNote={onEditNote}
          onOpenNote={onOpenNote}
        />
      </div>

      <div className="bento-span-12">
        <AuditDiffTable logs={auditLogs} />
      </div>
    </div>
  );
}

export function TeacherDashboard({
  user,
  students = [],
  topics = [],
  topicProgress = [],
  sessions = [],
  attendance = [],
  notes = [],
  subjects = [],
  queueCount = 0,
  onSyncNow,
  onNewSession,
  onEditSession,
  onOpenAttendance,
  onComposeNote,
  onEditNote,
  onOpenNote
}) {
  return (
    <div className="bento-grid">
      <section className="panel bento-span-8">
        <div className="panel-header" style={{ marginBottom: 0 }}>
          <div>
            <span className="role-kicker">Category C · Teacher / Mentor</span>
            <h2>Teaching &amp; Field Console — {user.centerCode || 'DL-041'}</h2>
            <p className="muted">
              Schedule PCP sessions, record multi-session daily attendance, and push targeted notes.
            </p>
          </div>
          <div className="row-actions">
            <button type="button" className="btn btn-sm" onClick={onNewSession}>
              New Session
            </button>
            <button type="button" className="btn btn-primary btn-sm" onClick={onComposeNote}>
              Compose Note
            </button>
          </div>
        </div>
      </section>

      <section className="panel bento-span-4">
        <span className="role-kicker">Offline Queue</span>
        <div className="control-row" style={{ marginTop: '8px' }}>
          <strong className="stat-value" aria-label={`Queued mutations: ${queueCount}`}>
            {queueCount}
          </strong>
          <button type="button" className="btn btn-sm" onClick={onSyncNow}>
            Sync Now
          </button>
        </div>
        <span className="muted small">
          {queueCount > 0 ? '[!] Pending idempotent replay' : 'Queue clear'}
        </span>
      </section>

      <div className="bento-span-12">
        <RollupSummary
          students={students}
          topics={topics}
          topicProgress={topicProgress}
          notes={notes}
          attendance={attendance}
          title="Classroom & Topic Rollup"
        />
      </div>

      <section className="panel bento-span-12">
        <div className="panel-header">
          <div>
            <h2>Teaching Sessions ({sessions.length})</h2>
            <p className="muted">
              Shared session schedule with linked syllabus topics and quick attendance drawers.
            </p>
          </div>
          <button type="button" className="btn btn-sm" onClick={onNewSession}>
            + Add Session
          </button>
        </div>

        <div className="cards-grid">
          {sessions.length === 0 ? (
            <p className="muted">No teaching sessions scheduled yet.</p>
          ) : (
            sessions.map((sess) => (
              <article key={sess.id} className="learner-card">
                <div className="learner-top">
                  <div>
                    <h3>{sess.title}</h3>
                    <span className="muted small">
                      {String(sess.session_date || '').slice(0, 10)} ·{' '}
                      {String(sess.start_time || '').slice(0, 5)}–{String(sess.end_time || '').slice(0, 5)} ·{' '}
                      {sess.mode}
                    </span>
                  </div>
                  <span
                    className={
                      sess.status === 'completed'
                        ? 'badge badge-ok'
                        : sess.status === 'cancelled'
                          ? 'badge badge-danger'
                          : 'badge badge-info'
                    }
                    aria-label={`Session status: ${sess.status}`}
                  >
                    {sess.status}
                  </span>
                </div>
                {sess.summary && <p className="note-snippet">{sess.summary}</p>}
                <div className="card-footer">
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => onOpenAttendance && onOpenAttendance(sess)}
                  >
                    Attendance
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => onEditSession && onEditSession(sess)}
                  >
                    Edit
                  </button>
                </div>
              </article>
            ))
          )}
        </div>
      </section>

      <div className="bento-span-12">
        <NotesLibrary
          notes={notes}
          subjects={subjects}
          canEdit
          onComposeNote={onComposeNote}
          onEditNote={onEditNote}
          onOpenNote={onOpenNote}
        />
      </div>
    </div>
  );
}

export function StudentDashboard({
  user,
  students = [],
  topics = [],
  topicProgress = [],
  attendance = [],
  notes = [],
  subjects = [],
  queueCount = 0,
  onOpenNote
}) {
  const myStudent =
    students.find((s) => String(s.id) === String(user.studentId)) || students[0] || null;
  const myList = myStudent ? [myStudent] : [];
  const myAttendance = myStudent
    ? attendance.filter((a) => String(a.student_id) === String(myStudent.id))
    : [];
  const myProgress = myStudent
    ? topicProgress.filter((p) => String(p.student_id) === String(myStudent.id))
    : [];

  return (
    <div className="bento-grid">
      <section className="panel bento-span-8">
        <div className="panel-header" style={{ marginBottom: 0 }}>
          <div>
            <span className="role-kicker">Category D · Learner Portal</span>
            <h2>Welcome, {user.name || (myStudent && myStudent.fullName) || 'Learner'}</h2>
            <p className="muted">
              Track your NIOS enrollment, attendance, topic mastery, and offline study notes.
            </p>
          </div>
          <span className="chip" aria-label={`Offline queue count: ${queueCount}`}>
            Queue: {queueCount}
          </span>
        </div>
      </section>

      <div className="bento-span-4">
        {myStudent && <EnrollmentCard student={myStudent} />}
      </div>

      <div className="bento-span-12">
        <RollupSummary
          students={myList}
          topics={topics}
          topicProgress={myProgress}
          notes={notes}
          attendance={myAttendance}
          title="My Learning Progress"
        />
      </div>

      <div className="bento-span-12">
        <NotesLibrary
          notes={notes}
          subjects={subjects}
          canEdit={false}
          onOpenNote={onOpenNote}
        />
      </div>
    </div>
  );
}

export function RoleDashboard(props) {
  const role = String(props.role || 'monitoring_center').toLowerCase();
  if (role === 'student') {
    return <StudentDashboard {...props} />;
  }
  if (role === 'institute' || role === 'admin') {
    return <AdminDashboard {...props} />;
  }
  if (role === 'teacher' || role === 'mentor' || role === 'field') {
    return <TeacherDashboard {...props} />;
  }
  return <MonitorDashboard {...props} />;
}
