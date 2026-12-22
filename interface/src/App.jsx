import { useEffect, useState } from 'react';
import { fetchStudents, postStudentUpdate } from './lib/api.js';
import {
  fetchActiveSession,
  getAvailableDemoRoles,
  getStoredSession,
  isDemoModeEnabled,
  signInWithCredentials,
  signInWithRole,
  signOut
} from './lib/auth.js';
import {
  enqueueMutation,
  flushMutationQueue,
  listQueuedMutations,
  readCachedStudents,
  writeCachedStudents
} from './lib/offline.js';
import { RoleDashboard } from './dashboards.jsx';
import {
  AttendanceDrawer,
  LearnerFeatures,
  NoteComposerModal,
  NotesLibrary,
  OfflineNoteViewer,
  SessionEditorModal
} from './features.jsx';
import Reports from './Reports.jsx';

const DEMO_SUBJECTS = [
  { id: 1, code: '211', name: 'Mathematics (Secondary)' },
  { id: 2, code: '212', name: 'Science & Technology (Secondary)' },
  { id: 3, code: '302', name: 'English (Sr. Secondary)' }
];

const DEMO_TOPICS = [
  { id: 1, subject_id: 1, topic_code: 'MTH-211-01', title: 'Number Systems & Algebra', completed: true, mastery_score: 84 },
  { id: 2, subject_id: 1, topic_code: 'MTH-211-02', title: 'Geometry & Mensuration', completed: false, mastery_score: 52 },
  { id: 3, subject_id: 2, topic_code: 'SCI-212-01', title: 'Matter, Motion & Force', completed: false, mastery_score: 58 }
];

const DEMO_STUDENTS = [
  {
    id: 1,
    enrollmentNo: 'NIOS-2026-1041',
    fullName: 'Kavita Sharma',
    stream: 'Secondary',
    centerCode: 'DL-041',
    admissionSession: 'Oct-2026',
    attendancePct: 92,
    tmaSubmitted: 5,
    tmaTotal: 5,
    examFeePaid: true,
    hallTicketIssued: true,
    examReady: true,
    lastContacted: '2026-12-20',
    notes: 'All TMAs verified; ready for public exam.'
  },
  {
    id: 2,
    enrollmentNo: 'NIOS-2026-1042',
    fullName: 'Arjun Patel',
    stream: 'Sr. Secondary',
    centerCode: 'DL-041',
    admissionSession: 'Oct-2026',
    attendancePct: 68,
    tmaSubmitted: 3,
    tmaTotal: 5,
    examFeePaid: true,
    hallTicketIssued: false,
    examReady: false,
    lastContacted: '2026-12-18',
    notes: 'Pending Physics & Chemistry TMA upload.'
  }
];

const DEMO_SESSIONS = [
  {
    id: 1,
    client_uid: 'seed-session-01',
    subject_id: 1,
    session_date: '2026-12-22',
    start_time: '10:00',
    end_time: '11:30',
    mode: 'in_person',
    title: 'PCP Algebra Revision',
    summary: 'Linear and quadratic equation walkthrough with TMA examples.',
    status: 'completed',
    topic_ids: [1]
  },
  {
    id: 2,
    client_uid: 'seed-session-02',
    subject_id: 2,
    session_date: '2026-12-22',
    start_time: '14:00',
    end_time: '15:30',
    mode: 'hybrid',
    title: 'Science Practical & Motion Workshop',
    summary: 'Experiment workbook checklist and laws of motion.',
    status: 'scheduled',
    topic_ids: [3]
  }
];

const DEMO_ATTENDANCE = [
  { session_id: 1, student_id: 1, status_code: 'present', remarks: 'Completed worksheet' },
  { session_id: 1, student_id: 2, status_code: 'late', remarks: 'Joined 15 mins late' },
  { session_id: 2, student_id: 1, status_code: 'present', remarks: 'Lab file verified' },
  { session_id: 2, student_id: 2, status_code: 'absent', remarks: 'Field follow-up pending' }
];

const DEMO_NOTES = [
  {
    id: 1,
    note_id: '1',
    client_uid: 'seed-note-text-01',
    subject_id: 1,
    topic_id: 1,
    resource_type_code: 'text',
    title: 'TMA Submission Checklist (Oct 2026)',
    body_text:
      'Write your enrollment number, subject code, and study center code (DL-041) on the top cover of each Tutor Marked Assignment.',
    is_pinned: true,
    is_published: true,
    is_archived: false,
    offline_status: 'ready',
    targets: [{ target_scope: 'all_institute' }],
    updated_at: '2026-12-20T09:00:00Z'
  },
  {
    id: 2,
    note_id: '2',
    client_uid: 'seed-note-file-02',
    subject_id: 2,
    topic_id: 3,
    resource_type_code: 'link',
    title: 'NIOS Science Practical Guidelines',
    body_text: 'Review Experiments 1–4 before your upcoming PCP lab check-in.',
    resource_url: 'https://nios.ac.in/media/documents/secscicour/practical_guide.pdf',
    file_name: 'practical_guide.pdf',
    is_pinned: false,
    is_published: true,
    is_archived: false,
    offline_status: 'uncached',
    targets: [{ target_scope: 'student', student_id: 1 }],
    updated_at: '2026-12-21T11:30:00Z'
  }
];

const DEMO_AUDIT_LOGS = [
  {
    id: 1,
    table_name: 'nios_enrollment_records',
    record_id: '1',
    action: 'UPDATE',
    actor_role: 'teacher',
    actor_id: 'demo-teacher-1',
    old_data: { tma_submitted: 4, exam_ready: false },
    new_data: { tma_submitted: 5, exam_ready: true },
    created_at: '2026-12-20T10:15:00Z'
  }
];

const DEMO_TOPIC_PROGRESS = [
  { student_id: 1, topic_id: 1, progress_status_code: 'completed', mastery_score: 88 },
  { student_id: 2, topic_id: 2, progress_status_code: 'in_progress', mastery_score: 52 },
  { student_id: 2, topic_id: 3, progress_status_code: 'not_started', mastery_score: 40 }
];

export default function App() {
  const demoMode = isDemoModeEnabled();
  const demoRoles = getAvailableDemoRoles();

  const [session, setSession] = useState(() => getStoredSession());
  const [activeTab, setActiveTab] = useState('dashboard');
  const [students, setStudents] = useState(
    () => readCachedStudents() || (demoMode ? DEMO_STUDENTS : [])
  );
  const [sessions, setSessions] = useState(() => (demoMode ? DEMO_SESSIONS : []));
  const [attendance, setAttendance] = useState(() => (demoMode ? DEMO_ATTENDANCE : []));
  const [notes, setNotes] = useState(() => (demoMode ? DEMO_NOTES : []));
  const [auditLogs, setAuditLogs] = useState(() => (demoMode ? DEMO_AUDIT_LOGS : []));
  const [queue, setQueue] = useState([]);
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [statusMessage, setStatusMessage] = useState('');
  const [swUpdateAvailable, setSwUpdateAvailable] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  // Modals & Drawers
  const [sessionModalState, setSessionModalState] = useState({ open: false, session: null });
  const [attendanceDrawerState, setAttendanceDrawerState] = useState({ open: false, session: null });
  const [noteModalState, setNoteModalState] = useState({ open: false, note: null });
  const [viewerNote, setViewerNote] = useState(null);

  async function refreshQueue() {
    try {
      const items = await listQueuedMutations();
      setQueue(items);
    } catch {
      setQueue([]);
    }
  }

  useEffect(() => {
    refreshQueue();
  }, []);

  useEffect(() => {
    let active = true;
    fetchActiveSession().then(async (verified) => {
      if (!active) return;
      if (verified) {
        setSession(verified);
      } else if (demoMode) {
        const demoSession = await signInWithRole('monitoring_center');
        if (active) setSession(demoSession);
      }
    });
    return () => {
      active = false;
    };
  }, [demoMode]);

  useEffect(() => {
    if (!session) return;
    let active = true;
    fetchStudents()
      .then((res) => {
        if (active && res.ok && res.data && Array.isArray(res.data.students) && res.data.students.length > 0) {
          setStudents(res.data.students);
          writeCachedStudents(res.data.students);
        }
      })
      .catch(() => {
        // Offline: keep cached/demo data
      });
    return () => {
      active = false;
    };
  }, [session]);

  useEffect(() => {
    function handleOnline() {
      setIsOnline(true);
      flushMutationQueue().then(async (res) => {
        await refreshQueue();
        if (res.syncedCount > 0) {
          setStatusMessage(`Synced ${res.syncedCount} offline mutation(s).`);
        }
      });
    }

    function handleOffline() {
      setIsOnline(false);
    }

    function handleSwUpdate() {
      setSwUpdateAvailable(true);
    }

    function handleOfflineReady() {
      setStatusMessage('App shell cached for offline use.');
    }

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    window.addEventListener('nios:sw-update', handleSwUpdate);
    window.addEventListener('nios:offline-ready', handleOfflineReady);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('nios:sw-update', handleSwUpdate);
      window.removeEventListener('nios:offline-ready', handleOfflineReady);
    };
  }, []);

  async function queueOrNotify(type, payload, okMsg) {
    await enqueueMutation(type, payload);
    await refreshQueue();
    if (isOnline) {
      const res = await flushMutationQueue();
      await refreshQueue();
      if (res.ok && res.syncedCount > 0) {
        setStatusMessage(okMsg);
        return;
      }
    }
    setStatusMessage(`${okMsg} (queued for offline sync)`);
  }

  async function handleRoleChange(nextRole) {
    if (!demoMode) return;
    const nextSession = await signInWithRole(nextRole);
    setSession(nextSession);
    setStatusMessage(`Switched active role to ${nextSession.user.role}.`);
  }

  async function handleLoginSubmit(e) {
    e.preventDefault();
    const res = await signInWithCredentials(email, password);
    if (!res.ok) {
      setStatusMessage(res.error);
      return;
    }
    setPassword('');
    setSession(res.session);
    setStatusMessage('Signed in successfully.');
  }

  async function handleLogout() {
    await signOut();
    setSession(null);
    setStudents(demoMode ? DEMO_STUDENTS : []);
    setStatusMessage('Signed out.');
  }

  async function handleUpdateStudent(id, patch) {
    const prevStudent = students.find((s) => s.id === id) || null;
    const nextStudents = students.map((s) =>
      s.id === id ? { ...s, ...patch, lastContacted: new Date().toISOString().slice(0, 10) } : s
    );
    setStudents(nextStudents);
    writeCachedStudents(nextStudents);

    if (prevStudent) {
      setAuditLogs((prev) => [
        {
          id: Date.now(),
          table_name: 'nios_enrollment_records',
          record_id: String(id),
          action: 'UPDATE',
          actor_role: currentUser.role,
          actor_id: currentUser.id,
          old_data: { tmaSubmitted: prevStudent.tmaSubmitted, examReady: prevStudent.examReady, attendancePct: prevStudent.attendancePct },
          new_data: { ...{ tmaSubmitted: prevStudent.tmaSubmitted, examReady: prevStudent.examReady, attendancePct: prevStudent.attendancePct }, ...patch },
          created_at: new Date().toISOString()
        },
        ...prev
      ]);
    }

    if (!isOnline) {
      await queueOrNotify('student.update', { id, ...patch }, 'Learner updated');
      return;
    }

    try {
      const res = await postStudentUpdate({ id, ...patch });
      if (!res.ok) {
        await queueOrNotify('student.update', { id, ...patch }, 'Learner updated');
      }
    } catch {
      await queueOrNotify('student.update', { id, ...patch }, 'Learner updated');
    }
  }

  async function handleAddStudent(newLearner) {
    const created = {
      id: Date.now(),
      enrollmentNo: newLearner.enrollmentNo,
      fullName: newLearner.fullName,
      stream: newLearner.stream,
      centerCode: currentUser.centerCode || 'DL-041',
      admissionSession: 'Oct-2026',
      attendancePct: 100,
      tmaSubmitted: 0,
      tmaTotal: 5,
      examFeePaid: true,
      hallTicketIssued: false,
      examReady: false,
      lastContacted: new Date().toISOString().slice(0, 10),
      notes: 'Newly enrolled.'
    };
    const nextStudents = [created, ...students];
    setStudents(nextStudents);
    writeCachedStudents(nextStudents);

    if (!isOnline) {
      await queueOrNotify('student.create', created, 'Learner added');
      return;
    }

    try {
      const res = await postStudentUpdate(created);
      if (!res.ok) {
        await queueOrNotify('student.create', created, 'Learner added');
      }
    } catch {
      await queueOrNotify('student.create', created, 'Learner added');
    }
  }

  async function handleSaveSession(sessionPayload) {
    const saved = {
      ...sessionPayload,
      id: sessionPayload.id || Date.now()
    };
    setSessions((prev) => {
      const exists = prev.some((s) => String(s.id) === String(saved.id));
      return exists ? prev.map((s) => (String(s.id) === String(saved.id) ? saved : s)) : [saved, ...prev];
    });
    await queueOrNotify(
      'teaching_session.upsert',
      {
        title: saved.title,
        subjectId: saved.subject_id,
        sessionDate: saved.session_date,
        startTime: saved.start_time,
        endTime: saved.end_time,
        mode: saved.mode,
        status: saved.status,
        summary: saved.summary,
        topicIds: saved.topic_ids,
        clientUid: saved.client_uid
      },
      `Saved session "${saved.title}"`
    );
  }

  async function handleSaveAttendance(sessionId, records) {
    setAttendance((prev) => {
      const remaining = prev.filter((r) => String(r.session_id) !== String(sessionId));
      const next = records.map((r) => ({ ...r, session_id: sessionId }));
      return [...remaining, ...next];
    });
    await queueOrNotify(
      'attendance.mark',
      { sessionId, records },
      `Saved attendance (${records.length} learner(s))`
    );
  }

  async function handleSaveNote(notePayload) {
    const saved = {
      ...notePayload,
      id: notePayload.id || Date.now(),
      note_id: String(notePayload.note_id || notePayload.id || Date.now())
    };
    setNotes((prev) => {
      const exists = prev.some((n) => String(n.note_id || n.id) === String(saved.note_id));
      return exists
        ? prev.map((n) => (String(n.note_id || n.id) === String(saved.note_id) ? saved : n))
        : [saved, ...prev];
    });
    await queueOrNotify(
      'study_note.upsert',
      {
        resourceTypeCode: saved.resource_type_code,
        title: saved.title,
        bodyText: saved.body_text,
        resourceUrl: saved.resource_url,
        fileName: saved.file_name,
        mimeType: saved.mime_type,
        subjectId: saved.subject_id,
        topicId: saved.topic_id,
        isPinned: saved.is_pinned,
        isPublished: saved.is_published,
        clientUid: saved.client_uid,
        targets: saved.targets
      },
      `Published note "${saved.title}"`
    );
  }

  async function handleSyncNow() {
    const res = await flushMutationQueue();
    await refreshQueue();
    if (res.ok) {
      setStatusMessage(
        res.syncedCount > 0
          ? `Synced ${res.syncedCount} queued mutation(s).`
          : 'Offline queue is up to date.'
      );
    } else if (res.offline) {
      setStatusMessage('Currently offline. Mutations stay queued safely in IndexedDB.');
    } else {
      setStatusMessage('Sync completed with pending retries. Will retry when connected.');
    }
  }

  const currentUser = session?.user || {
    id: 'demo-center-1',
    name: 'Asha Verma',
    role: 'monitoring_center',
    centerCode: 'MC-DEL-01'
  };

  if (!session && !demoMode) {
    return (
      <div className="app-shell auth-shell">
        <main className="panel auth-card">
          <div className="brand" style={{ marginBottom: '1rem' }}>
            <img src="/icon-192.png" alt="NIOS PWA" className="brand-icon" />
            <div>
              <h1>NIOS Progress PWA</h1>
              <span className="muted">Secure role-scoped sign in</span>
            </div>
          </div>
          {statusMessage && <div className="toast">{statusMessage}</div>}
          <form className="stack" onSubmit={handleLoginSubmit}>
            <label className="field">
              <span>Email</span>
              <input
                type="email"
                placeholder="name@nios-center.org"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </label>
            <label className="field">
              <span>Password</span>
              <input
                type="password"
                placeholder="Enter password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </label>
            <button type="submit" className="btn btn-primary">
              Sign In
            </button>
          </form>
        </main>
      </div>
    );
  }

  const canEditNotes = currentUser.role !== 'student' && currentUser.role !== 'monitoring_center';

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand">
          <img src="/icon-192.png" alt="NIOS PWA" className="brand-icon" />
          <div>
            <h1>NIOS Progress PWA</h1>
            <span className="muted small">
              {currentUser.name} · {currentUser.centerCode}
              {demoMode ? ' · DEMO' : ''}
            </span>
          </div>
        </div>

        <div className="topbar-controls">
          <span
            className={isOnline ? 'status-pill online' : 'status-pill offline'}
            aria-label={isOnline ? 'Network status: online' : 'Network status: offline'}
          >
            {isOnline ? 'Online' : '[!] Offline'}
          </span>
          <button
            type="button"
            className={queue.length > 0 ? 'queue-pill has-pending' : 'queue-pill'}
            onClick={handleSyncNow}
            aria-label={`Pending offline mutations: ${queue.length}`}
            title="Click to sync pending offline mutations"
          >
            {queue.length > 0 ? `[!] ${queue.length} queued` : '0 queued'}
          </button>
          {demoMode && demoRoles.length > 0 ? (
            <select
              aria-label="Active demo role"
              value={currentUser.role}
              onChange={(e) => handleRoleChange(e.target.value)}
            >
              {demoRoles.map((item) => (
                <option key={item.role} value={item.role}>
                  {item.label}
                </option>
              ))}
            </select>
          ) : (
            <button type="button" className="btn btn-sm" onClick={handleLogout}>
              Sign Out
            </button>
          )}
        </div>
      </header>

      <nav className="nav-tabs" aria-label="Primary">
        <button
          type="button"
          className={activeTab === 'dashboard' ? 'tab active' : 'tab'}
          onClick={() => setActiveTab('dashboard')}
        >
          Dashboard
        </button>
        <button
          type="button"
          className={activeTab === 'notes' ? 'tab active' : 'tab'}
          onClick={() => setActiveTab('notes')}
        >
          Notes Library
        </button>
        {currentUser.role !== 'student' && (
          <button
            type="button"
            className={activeTab === 'features' ? 'tab active' : 'tab'}
            onClick={() => setActiveTab('features')}
          >
            Learners &amp; Sync
          </button>
        )}
        <button
          type="button"
          className={activeTab === 'reports' ? 'tab active' : 'tab'}
          onClick={() => setActiveTab('reports')}
        >
          Reports
        </button>
      </nav>

      {swUpdateAvailable && (
        <div className="toast" role="alert">
          <span>[!] New app version available.</span>
          <div className="row-actions">
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => {
                if (typeof window.__niosApplySwUpdate === 'function') {
                  window.__niosApplySwUpdate();
                } else {
                  window.location.reload();
                }
              }}
            >
              Reload
            </button>
            <button
              type="button"
              className="btn-link"
              onClick={() => setSwUpdateAvailable(false)}
            >
              Later
            </button>
          </div>
        </div>
      )}

      {statusMessage && (
        <div className="toast" role="status">
          <span>{statusMessage}</span>
          <button type="button" className="btn-link" onClick={() => setStatusMessage('')}>
            Dismiss
          </button>
        </div>
      )}

      <main className="main-content">
        {activeTab === 'dashboard' && (
          <RoleDashboard
            role={currentUser.role}
            user={currentUser}
            students={students}
            topics={DEMO_TOPICS}
            topicProgress={DEMO_TOPIC_PROGRESS}
            sessions={sessions}
            attendance={attendance}
            notes={notes}
            subjects={DEMO_SUBJECTS}
            auditLogs={auditLogs}
            queueCount={queue.length}
            onSyncNow={handleSyncNow}
            onOpenTab={setActiveTab}
            onNewSession={() => setSessionModalState({ open: true, session: null })}
            onEditSession={(sess) => setSessionModalState({ open: true, session: sess })}
            onOpenAttendance={(sess) => setAttendanceDrawerState({ open: true, session: sess })}
            onComposeNote={() => setNoteModalState({ open: true, note: null })}
            onEditNote={(note) => setNoteModalState({ open: true, note })}
            onOpenNote={(note) => setViewerNote(note)}
          />
        )}

        {activeTab === 'notes' && (
          <NotesLibrary
            notes={notes}
            subjects={DEMO_SUBJECTS}
            canEdit={canEditNotes}
            onComposeNote={() => setNoteModalState({ open: true, note: null })}
            onEditNote={(note) => setNoteModalState({ open: true, note })}
            onOpenNote={(note) => setViewerNote(note)}
          />
        )}

        {activeTab === 'features' && currentUser.role !== 'student' && (
          <LearnerFeatures
            students={students}
            queue={queue}
            isOnline={isOnline}
            onUpdateStudent={handleUpdateStudent}
            onAddStudent={handleAddStudent}
            onSyncNow={handleSyncNow}
          />
        )}

        {activeTab === 'reports' && (
          <Reports
            students={students}
            topics={DEMO_TOPICS}
            topicProgress={DEMO_TOPIC_PROGRESS}
            notes={notes}
            attendance={attendance}
            auditLogs={auditLogs}
            queueCount={queue.length}
          />
        )}
      </main>

      <SessionEditorModal
        isOpen={sessionModalState.open}
        initialSession={sessionModalState.session}
        subjects={DEMO_SUBJECTS}
        topics={DEMO_TOPICS}
        onSave={handleSaveSession}
        onClose={() => setSessionModalState({ open: false, session: null })}
      />

      <AttendanceDrawer
        isOpen={attendanceDrawerState.open}
        session={attendanceDrawerState.session}
        sessions={sessions}
        students={students}
        attendance={attendance}
        onSelectSession={(sess) => setAttendanceDrawerState({ open: true, session: sess })}
        onSaveAttendance={handleSaveAttendance}
        onClose={() => setAttendanceDrawerState({ open: false, session: null })}
      />

      <NoteComposerModal
        isOpen={noteModalState.open}
        initialNote={noteModalState.note}
        subjects={DEMO_SUBJECTS}
        topics={DEMO_TOPICS}
        students={students}
        onSave={handleSaveNote}
        onClose={() => setNoteModalState({ open: false, note: null })}
      />

      <OfflineNoteViewer
        noteId={viewerNote ? viewerNote.note_id || viewerNote.id : ''}
        fallbackNote={viewerNote}
        onClose={() => setViewerNote(null)}
      />
    </div>
  );
}
