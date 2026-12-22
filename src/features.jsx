import { useEffect, useMemo, useState } from 'react';
import {
  downloadAndVerifyNote,
  evictNoteBlob,
  getOfflineStorageStats,
  readOfflineNote,
  syncNotesMetadata
} from './lib/notesCache.js';

function formatBytes(bytes) {
  const num = Number(bytes || 0);
  if (num < 1024) return `${num} B`;
  if (num < 1024 * 1024) return `${(num / 1024).toFixed(1)} KB`;
  return `${(num / (1024 * 1024)).toFixed(2)} MB`;
}

// ----------------------------------------------------------------------------
// 1. SessionEditorModal — create/edit shared teaching_sessions + linked topics
// ----------------------------------------------------------------------------

export function SessionEditorModal({
  isOpen,
  initialSession = null,
  subjects = [],
  topics = [],
  onSave,
  onClose
}) {
  const [title, setTitle] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [sessionDate, setSessionDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [startTime, setStartTime] = useState('10:00');
  const [endTime, setEndTime] = useState('11:30');
  const [mode, setMode] = useState('in_person');
  const [status, setStatus] = useState('scheduled');
  const [summary, setSummary] = useState('');
  const [topicIds, setTopicIds] = useState([]);

  useEffect(() => {
    if (!isOpen) return;
    if (initialSession) {
      setTitle(initialSession.title || '');
      setSubjectId(String(initialSession.subject_id ?? subjects[0]?.id ?? ''));
      setSessionDate(String(initialSession.session_date || new Date().toISOString().slice(0, 10)).slice(0, 10));
      setStartTime(String(initialSession.start_time || '10:00').slice(0, 5));
      setEndTime(String(initialSession.end_time || '11:30').slice(0, 5));
      setMode(initialSession.mode || 'in_person');
      setStatus(initialSession.status || 'scheduled');
      setSummary(initialSession.summary || '');
      setTopicIds(
        Array.isArray(initialSession.topic_ids)
          ? initialSession.topic_ids.map((id) => Number(id))
          : []
      );
    } else {
      setTitle('');
      setSubjectId(String(subjects[0]?.id ?? ''));
      setSessionDate(new Date().toISOString().slice(0, 10));
      setStartTime('10:00');
      setEndTime('11:30');
      setMode('in_person');
      setStatus('scheduled');
      setSummary('');
      setTopicIds([]);
    }
  }, [isOpen, initialSession, subjects]);

  const subjectTopics = useMemo(() => {
    if (!subjectId) return topics;
    return topics.filter((t) => String(t.subject_id) === String(subjectId));
  }, [topics, subjectId]);

  if (!isOpen) return null;

  function toggleTopic(id) {
    const numeric = Number(id);
    setTopicIds((prev) =>
      prev.includes(numeric) ? prev.filter((item) => item !== numeric) : [...prev, numeric]
    );
  }

  function handleSubmit(e) {
    e.preventDefault();
    if (!title.trim() || !sessionDate) return;
    onSave({
      id: initialSession ? initialSession.id : undefined,
      client_uid:
        (initialSession && initialSession.client_uid) || `sess-${Date.now()}`,
      title: title.trim(),
      subject_id: subjectId ? Number(subjectId) : null,
      session_date: sessionDate,
      start_time: startTime || null,
      end_time: endTime || null,
      mode,
      status,
      summary: summary.trim(),
      topic_ids: topicIds
    });
    onClose();
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Session Editor">
      <div className="modal-card">
        <div className="modal-header">
          <h3>{initialSession ? 'Edit Teaching Session' : 'New Teaching Session'}</h3>
          <button type="button" className="btn-link" onClick={onClose}>
            Close
          </button>
        </div>

        <form className="stack" onSubmit={handleSubmit}>
          <label className="field">
            <span>Session Title</span>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. PCP Algebra Revision"
              required
            />
          </label>

          <div className="form-grid">
            <label className="field">
              <span>Subject</span>
              <select value={subjectId} onChange={(e) => setSubjectId(e.target.value)}>
                {subjects.map((subj) => (
                  <option key={subj.id} value={subj.id}>
                    {subj.code} · {subj.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="field">
              <span>Date</span>
              <input
                type="date"
                value={sessionDate}
                onChange={(e) => setSessionDate(e.target.value)}
                required
              />
            </label>

            <label className="field">
              <span>Start Time</span>
              <input
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
              />
            </label>

            <label className="field">
              <span>End Time</span>
              <input
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
              />
            </label>

            <label className="field">
              <span>Mode</span>
              <select value={mode} onChange={(e) => setMode(e.target.value)}>
                <option value="in_person">In Person</option>
                <option value="online">Online</option>
                <option value="hybrid">Hybrid</option>
                <option value="field_visit">Field Visit</option>
              </select>
            </label>

            <label className="field">
              <span>Status</span>
              <select value={status} onChange={(e) => setStatus(e.target.value)}>
                <option value="scheduled">Scheduled</option>
                <option value="completed">Completed</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </label>
          </div>

          <div className="field">
            <span>Linked Syllabus Topics</span>
            <div className="checkbox-grid">
              {subjectTopics.length === 0 ? (
                <span className="muted small">No topics linked to this subject yet.</span>
              ) : (
                subjectTopics.map((topic) => (
                  <label key={topic.id} className="checkbox-pill">
                    <input
                      type="checkbox"
                      checked={topicIds.includes(Number(topic.id))}
                      onChange={() => toggleTopic(topic.id)}
                    />
                    <span>
                      {topic.topic_code}: {topic.title}
                    </span>
                  </label>
                ))
              )}
            </div>
          </div>

          <label className="field">
            <span>Summary / Outcomes</span>
            <textarea
              rows="3"
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="Key examples covered, homework, or learner doubts..."
            />
          </label>

          <div className="modal-actions">
            <button type="button" className="btn" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary">
              Save Session
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ----------------------------------------------------------------------------
// 2. AttendanceDrawer — per-session attendance matrix (multiple sessions/day)
// ----------------------------------------------------------------------------

const ATTENDANCE_STATUSES = ['present', 'late', 'absent', 'excused'];

export function AttendanceDrawer({
  isOpen,
  session = null,
  sessions = [],
  students = [],
  attendance = [],
  onSelectSession,
  onSaveAttendance,
  onClose
}) {
  const activeSession = session || sessions[0] || null;
  const [selectedDate, setSelectedDate] = useState('');
  const [draftRows, setDraftRows] = useState({});

  const availableDates = useMemo(() => {
    return Array.from(
      new Set(sessions.map((s) => String(s.session_date || '').slice(0, 10)).filter(Boolean))
    ).sort();
  }, [sessions]);

  useEffect(() => {
    if (!isOpen || !activeSession) return;
    setSelectedDate(String(activeSession.session_date || '').slice(0, 10));
    const initial = {};
    for (const student of students) {
      const existing = attendance.find(
        (r) =>
          String(r.session_id) === String(activeSession.id) &&
          String(r.student_id) === String(student.id)
      );
      initial[student.id] = {
        student_id: Number(student.id),
        status_code: existing ? existing.status_code : 'present',
        remarks: existing ? existing.remarks || '' : ''
      };
    }
    setDraftRows(initial);
  }, [isOpen, activeSession, students, attendance]);

  if (!isOpen || !activeSession) return null;

  const daySessions = selectedDate
    ? sessions.filter((s) => String(s.session_date || '').slice(0, 10) === selectedDate)
    : sessions;

  function updateRow(studentId, patch) {
    setDraftRows((prev) => ({
      ...prev,
      [studentId]: {
        ...(prev[studentId] || { student_id: Number(studentId), status_code: 'present', remarks: '' }),
        ...patch
      }
    }));
  }

  function markAllPresent() {
    const next = {};
    for (const student of students) {
      next[student.id] = {
        ...(draftRows[student.id] || {}),
        student_id: Number(student.id),
        status_code: 'present'
      };
    }
    setDraftRows(next);
  }

  function handleSave() {
    const records = students.map((student) => {
      const row = draftRows[student.id];
      return row || { student_id: Number(student.id), status_code: 'present', remarks: '' };
    });
    onSaveAttendance(activeSession.id, records);
    onClose();
  }

  return (
    <div className="drawer-backdrop" role="dialog" aria-modal="true" aria-label="Attendance Drawer">
      <div className="drawer-panel">
        <div className="modal-header">
          <div>
            <h3>Attendance Matrix</h3>
            <p className="muted small">
              Multi-session day switcher · {activeSession.title}
            </p>
          </div>
          <button type="button" className="btn-link" onClick={onClose}>
            Close
          </button>
        </div>

        <div className="drawer-controls">
          <select
            aria-label="Filter sessions by date"
            value={selectedDate}
            onChange={(e) => {
              const dateVal = e.target.value;
              setSelectedDate(dateVal);
              const firstForDate = sessions.find(
                (s) => String(s.session_date || '').slice(0, 10) === dateVal
              );
              if (firstForDate && typeof onSelectSession === 'function') {
                onSelectSession(firstForDate);
              }
            }}
          >
            {availableDates.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
          <button type="button" className="btn btn-sm" onClick={markAllPresent}>
            Mark All Present
          </button>
        </div>

        <div className="session-pill-row">
          {daySessions.map((s) => (
            <button
              key={s.id}
              type="button"
              className={
                String(s.id) === String(activeSession.id)
                  ? 'session-pill active'
                  : 'session-pill'
              }
              onClick={() => onSelectSession && onSelectSession(s)}
            >
              <span>{String(s.start_time || '').slice(0, 5) || 'Slot'}</span>
              <strong>{s.title}</strong>
            </button>
          ))}
        </div>

        <div className="table-wrap drawer-body">
          <table className="data-table">
            <thead>
              <tr>
                <th>Learner</th>
                <th>Status</th>
                <th>Remarks</th>
              </tr>
            </thead>
            <tbody>
              {students.map((student) => {
                const entry = draftRows[student.id] || {
                  status_code: 'present',
                  remarks: ''
                };
                return (
                  <tr key={student.id}>
                    <td>
                      <div>{student.fullName}</div>
                      <span className="muted small">{student.enrollmentNo}</span>
                    </td>
                    <td>
                      <div className="status-toggle-group">
                        {ATTENDANCE_STATUSES.map((code) => (
                          <button
                            key={code}
                            type="button"
                            className={
                              entry.status_code === code
                                ? `status-btn active status-${code}`
                                : 'status-btn'
                            }
                            onClick={() => updateRow(student.id, { status_code: code })}
                          >
                            {code}
                          </button>
                        ))}
                      </div>
                    </td>
                    <td>
                      <input
                        type="text"
                        value={entry.remarks}
                        onChange={(e) => updateRow(student.id, { remarks: e.target.value })}
                        placeholder="Optional note..."
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="modal-actions">
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="btn btn-primary" onClick={handleSave}>
            Save Attendance
          </button>
        </div>
      </div>
    </div>
  );
}

// ----------------------------------------------------------------------------
// 3. NoteComposerModal — publish/edit study_notes with course/subject/student targets
// ----------------------------------------------------------------------------

export function NoteComposerModal({
  isOpen,
  initialNote = null,
  subjects = [],
  topics = [],
  streams = [
    { id: 1, code: 'SEC', name: 'Secondary (Class X)' },
    { id: 2, code: 'SR_SEC', name: 'Sr. Secondary (Class XII)' }
  ],
  students = [],
  onSave,
  onClose
}) {
  const [title, setTitle] = useState('');
  const [resourceTypeCode, setResourceTypeCode] = useState('text');
  const [subjectId, setSubjectId] = useState('');
  const [topicId, setTopicId] = useState('');
  const [bodyText, setBodyText] = useState('');
  const [resourceUrl, setResourceUrl] = useState('');
  const [fileName, setFileName] = useState('');
  const [sha256Checksum, setSha256Checksum] = useState('');
  const [targetScope, setTargetScope] = useState('all_institute');
  const [targetStreamId, setTargetStreamId] = useState('');
  const [targetStudentIds, setTargetStudentIds] = useState([]);
  const [isPinned, setIsPinned] = useState(false);
  const [isPublished, setIsPublished] = useState(true);

  useEffect(() => {
    if (!isOpen) return;
    if (initialNote) {
      setTitle(initialNote.title || '');
      setResourceTypeCode(initialNote.resource_type_code || 'text');
      setSubjectId(initialNote.subject_id ? String(initialNote.subject_id) : '');
      setTopicId(initialNote.topic_id ? String(initialNote.topic_id) : '');
      setBodyText(initialNote.body_text || '');
      setResourceUrl(initialNote.resource_url || '');
      setFileName(initialNote.file_name || '');
      setSha256Checksum(initialNote.sha256_checksum || '');
      setIsPinned(Boolean(initialNote.is_pinned));
      setIsPublished(initialNote.is_published !== false);

      const firstTarget = Array.isArray(initialNote.targets) ? initialNote.targets[0] : null;
      if (firstTarget && firstTarget.target_scope === 'stream') {
        setTargetScope('stream');
        setTargetStreamId(String(firstTarget.stream_id || streams[0]?.id || ''));
        setTargetStudentIds([]);
      } else if (firstTarget && firstTarget.target_scope === 'student') {
        setTargetScope('student');
        setTargetStudentIds(
          initialNote.targets
            .filter((t) => t.target_scope === 'student' && t.student_id)
            .map((t) => Number(t.student_id))
        );
      } else {
        setTargetScope('all_institute');
        setTargetStreamId(String(streams[0]?.id || ''));
        setTargetStudentIds([]);
      }
    } else {
      setTitle('');
      setResourceTypeCode('text');
      setSubjectId(subjects[0] ? String(subjects[0].id) : '');
      setTopicId('');
      setBodyText('');
      setResourceUrl('');
      setFileName('');
      setSha256Checksum('');
      setTargetScope('all_institute');
      setTargetStreamId(streams[0] ? String(streams[0].id) : '');
      setTargetStudentIds([]);
      setIsPinned(false);
      setIsPublished(true);
    }
  }, [isOpen, initialNote, subjects, streams]);

  const filteredTopics = useMemo(() => {
    if (!subjectId) return topics;
    return topics.filter((t) => String(t.subject_id) === String(subjectId));
  }, [topics, subjectId]);

  if (!isOpen) return null;

  function toggleStudent(id) {
    const num = Number(id);
    setTargetStudentIds((prev) =>
      prev.includes(num) ? prev.filter((item) => item !== num) : [...prev, num]
    );
  }

  function handleSubmit(e) {
    e.preventDefault();
    if (!title.trim()) return;

    let targets = [{ target_scope: 'all_institute' }];
    if (targetScope === 'stream' && targetStreamId) {
      targets = [{ target_scope: 'stream', stream_id: Number(targetStreamId) }];
    } else if (targetScope === 'student' && targetStudentIds.length > 0) {
      targets = targetStudentIds.map((studentId) => ({
        target_scope: 'student',
        student_id: studentId
      }));
    }

    onSave({
      id: initialNote ? initialNote.id : undefined,
      note_id: initialNote ? String(initialNote.note_id || initialNote.id) : `note-${Date.now()}`,
      client_uid: (initialNote && initialNote.client_uid) || `note-${Date.now()}`,
      title: title.trim(),
      resource_type_code: resourceTypeCode,
      subject_id: subjectId ? Number(subjectId) : null,
      topic_id: topicId ? Number(topicId) : null,
      body_text: bodyText,
      resource_url: resourceUrl.trim(),
      file_name: fileName.trim(),
      mime_type: resourceTypeCode === 'file' ? 'application/pdf' : '',
      sha256_checksum: sha256Checksum.trim().toLowerCase(),
      is_pinned: isPinned,
      is_published: isPublished,
      is_archived: !isPublished,
      targets,
      updated_at: new Date().toISOString()
    });
    onClose();
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Note Composer">
      <div className="modal-card">
        <div className="modal-header">
          <h3>{initialNote ? 'Edit Study Note' : 'Compose Study Note'}</h3>
          <button type="button" className="btn-link" onClick={onClose}>
            Close
          </button>
        </div>

        <form className="stack" onSubmit={handleSubmit}>
          <label className="field">
            <span>Title</span>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. TMA Submission Checklist"
              required
            />
          </label>

          <div className="form-grid">
            <label className="field">
              <span>Resource Type</span>
              <select
                value={resourceTypeCode}
                onChange={(e) => setResourceTypeCode(e.target.value)}
              >
                <option value="text">Text Note</option>
                <option value="link">External Link</option>
                <option value="file">Document / File</option>
                <option value="video">Video Lesson</option>
              </select>
            </label>

            <label className="field">
              <span>Subject</span>
              <select value={subjectId} onChange={(e) => setSubjectId(e.target.value)}>
                <option value="">General</option>
                {subjects.map((subj) => (
                  <option key={subj.id} value={subj.id}>
                    {subj.code} · {subj.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="field">
              <span>Syllabus Topic</span>
              <select value={topicId} onChange={(e) => setTopicId(e.target.value)}>
                <option value="">All Topics</option>
                {filteredTopics.map((topic) => (
                  <option key={topic.id} value={topic.id}>
                    {topic.topic_code} · {topic.title}
                  </option>
                ))}
              </select>
            </label>

            <label className="field">
              <span>Target Audience</span>
              <select value={targetScope} onChange={(e) => setTargetScope(e.target.value)}>
                <option value="all_institute">All Institute Learners</option>
                <option value="stream">Specific Course / Stream</option>
                <option value="student">Selected Students</option>
              </select>
            </label>
          </div>

          {targetScope === 'stream' && (
            <label className="field">
              <span>Course / Stream Target</span>
              <select
                value={targetStreamId}
                onChange={(e) => setTargetStreamId(e.target.value)}
              >
                {streams.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.name}
                  </option>
                ))}
              </select>
            </label>
          )}

          {targetScope === 'student' && (
            <div className="field">
              <span>Target Students</span>
              <div className="checkbox-grid">
                {students.map((st) => (
                  <label key={st.id} className="checkbox-pill">
                    <input
                      type="checkbox"
                      checked={targetStudentIds.includes(Number(st.id))}
                      onChange={() => toggleStudent(st.id)}
                    />
                    <span>
                      {st.fullName} ({st.enrollmentNo})
                    </span>
                  </label>
                ))}
              </div>
            </div>
          )}

          {resourceTypeCode !== 'text' && (
            <div className="form-grid">
              <label className="field">
                <span>Resource URL</span>
                <input
                  type="url"
                  value={resourceUrl}
                  onChange={(e) => setResourceUrl(e.target.value)}
                  placeholder="https://..."
                  required
                />
              </label>
              <label className="field">
                <span>File Name (optional)</span>
                <input
                  type="text"
                  value={fileName}
                  onChange={(e) => setFileName(e.target.value)}
                  placeholder="guide.pdf"
                />
              </label>
              <label className="field">
                <span>SHA-256 Checksum (optional)</span>
                <input
                  type="text"
                  value={sha256Checksum}
                  onChange={(e) => setSha256Checksum(e.target.value)}
                  placeholder="64-char lowercase hex"
                />
              </label>
            </div>
          )}

          <label className="field">
            <span>Note Text Body</span>
            <textarea
              rows="4"
              value={bodyText}
              onChange={(e) => setBodyText(e.target.value)}
              placeholder="Write instructions, summary, or study reminders..."
              required={resourceTypeCode === 'text'}
            />
          </label>

          <div className="row-actions">
            <label className="checkbox-pill">
              <input
                type="checkbox"
                checked={isPinned}
                onChange={(e) => setIsPinned(e.target.checked)}
              />
              <span>Pin note</span>
            </label>
            <label className="checkbox-pill">
              <input
                type="checkbox"
                checked={isPublished}
                onChange={(e) => setIsPublished(e.target.checked)}
              />
              <span>Published</span>
            </label>
          </div>

          <div className="modal-actions">
            <button type="button" className="btn" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary">
              Publish Note
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ----------------------------------------------------------------------------
// 4. NotesLibrary — search/filter, offline_status badges, storage stats, download/evict
// ----------------------------------------------------------------------------

export function NotesLibrary({
  notes = [],
  subjects = [],
  canEdit = false,
  onOpenNote,
  onEditNote,
  onComposeNote
}) {
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [statusMap, setStatusMap] = useState({});
  const [storageStats, setStorageStats] = useState(null);
  const [busyId, setBusyId] = useState('');
  const [feedback, setFeedback] = useState('');

  async function refreshCacheState() {
    try {
      const stats = await getOfflineStorageStats();
      setStorageStats(stats);
    } catch {
      setStorageStats(null);
    }
  }

  useEffect(() => {
    let active = true;
    syncNotesMetadata(notes)
      .then(() => {
        if (!active) return;
        const nextMap = {};
        for (const n of notes) {
          const id = String(n.note_id ?? n.id);
          nextMap[id] =
            n.is_archived || n.is_published === false
              ? 'stale'
              : n.resource_type_code === 'text'
                ? 'ready'
                : n.offline_status || 'uncached';
        }
        setStatusMap((prev) => ({ ...nextMap, ...prev }));
        return refreshCacheState();
      })
      .catch(() => {
        // IndexedDB may be unavailable in restricted contexts
      });
    return () => {
      active = false;
    };
  }, [notes]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return notes.filter((n) => {
      const id = String(n.note_id ?? n.id);
      const offlineStatus = statusMap[id] || n.offline_status || 'uncached';
      const matchesQuery =
        !q ||
        String(n.title || '').toLowerCase().includes(q) ||
        String(n.body_text || '').toLowerCase().includes(q) ||
        String(n.file_name || '').toLowerCase().includes(q);
      const matchesType =
        typeFilter === 'all' || String(n.resource_type_code || 'text') === typeFilter;
      const matchesStatus = statusFilter === 'all' || offlineStatus === statusFilter;
      return matchesQuery && matchesType && matchesStatus;
    });
  }, [notes, query, typeFilter, statusFilter, statusMap]);

  async function handleDownload(note) {
    const id = String(note.note_id ?? note.id);
    setBusyId(id);
    setFeedback('');
    try {
      const res = await downloadAndVerifyNote(note, note.signed_url || note.resource_url);
      setStatusMap((prev) => ({ ...prev, [id]: res.offline_status || 'ready' }));
      setFeedback(`Cached "${note.title}" (${formatBytes(res.size)})`);
      await refreshCacheState();
    } catch (err) {
      setStatusMap((prev) => ({ ...prev, [id]: 'error' }));
      setFeedback(err && err.message ? err.message : 'Download failed');
    } finally {
      setBusyId('');
    }
  }

  async function handleEvict(note) {
    const id = String(note.note_id ?? note.id);
    setBusyId(id);
    setFeedback('');
    try {
      await evictNoteBlob(id);
      setStatusMap((prev) => ({
        ...prev,
        [id]: note.resource_type_code === 'text' ? 'ready' : 'uncached'
      }));
      setFeedback(`Evicted offline blob for "${note.title}".`);
      await refreshCacheState();
    } catch {
      setFeedback('Could not evict cached blob.');
    } finally {
      setBusyId('');
    }
  }

  const subjectLookup = useMemo(() => {
    const map = {};
    for (const s of subjects) {
      map[String(s.id)] = `${s.code} · ${s.name}`;
    }
    return map;
  }, [subjects]);

  const usagePct =
    storageStats && storageStats.quota && storageStats.quota.quota
      ? Math.min(100, Math.round(((storageStats.quota.usage || 0) / storageStats.quota.quota) * 100))
      : 0;

  return (
    <section className="panel">
      <div className="panel-header">
        <div>
          <h2>Study Notes Library</h2>
          <p className="muted">
            Targeted text notes, PDFs, and external links with SHA-256 verified offline caching.
          </p>
        </div>
        <div className="row-actions">
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => syncNotesMetadata(notes).then(refreshCacheState)}
          >
            Sync Metadata
          </button>
          {canEdit && typeof onComposeNote === 'function' && (
            <button type="button" className="btn btn-primary btn-sm" onClick={onComposeNote}>
              New Note
            </button>
          )}
        </div>
      </div>

      {storageStats && (
        <div className="storage-meter">
          <div className="meter-label">
            <span>
              Offline Cache: <strong>{storageStats.readyBlobCount}</strong> blob(s) ·{' '}
              <strong>{formatBytes(storageStats.blobBytes)}</strong> ·{' '}
              <strong>{storageStats.textNoteCount}</strong> text note(s)
              {storageStats.staleNoteCount > 0 ? ` · ${storageStats.staleNoteCount} stale` : ''}
            </span>
            <span>
              {storageStats.quota && storageStats.quota.quota
                ? `${usagePct}% device quota`
                : `${storageStats.cachedKeyCount} cached key(s)`}
            </span>
          </div>
          <div className="progress-track compact">
            <div className="progress-fill info" style={{ width: `${Math.max(storageStats.readyBlobCount > 0 ? 4 : 0, usagePct)}%` }} />
          </div>
        </div>
      )}

      <div className="filter-bar">
        <input
          type="search"
          placeholder="Search notes, titles, files..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
          <option value="all">All Types</option>
          <option value="text">Text</option>
          <option value="file">File</option>
          <option value="link">Link</option>
          <option value="video">Video</option>
        </select>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="all">All Statuses</option>
          <option value="ready">Ready Offline</option>
          <option value="uncached">Uncached</option>
          <option value="stale">Stale / Archived</option>
        </select>
      </div>

      {feedback && <div className="toast compact-toast">{feedback}</div>}

      <div className="cards-grid">
        {filtered.length === 0 ? (
          <p className="muted">No study notes match the current filters.</p>
        ) : (
          filtered.map((note) => {
            const id = String(note.note_id ?? note.id);
            const offlineStatus = statusMap[id] || note.offline_status || 'uncached';
            const isArchived = Boolean(note.is_archived || note.is_published === false);
            const isStale = offlineStatus === 'stale' || isArchived;
            const isBinary = note.resource_type_code !== 'text' && Boolean(note.resource_url);

            return (
              <article key={id} className={isStale ? 'learner-card card-stale' : 'learner-card'}>
                <div className="learner-top">
                  <div>
                    <h3>{note.title}</h3>
                    <span className="muted small">
                      {note.resource_type_code.toUpperCase()}
                      {note.subject_id && subjectLookup[String(note.subject_id)]
                        ? ` · ${subjectLookup[String(note.subject_id)]}`
                        : ''}
                    </span>
                  </div>
                  <span
                    className={
                      offlineStatus === 'ready'
                        ? 'badge badge-ok'
                        : offlineStatus === 'stale'
                          ? 'badge badge-warn'
                          : offlineStatus === 'error'
                            ? 'badge badge-danger'
                            : 'badge badge-neutral'
                    }
                    aria-label={`Offline status: ${offlineStatus}`}
                  >
                    {offlineStatus === 'stale'
                      ? '[!] stale'
                      : offlineStatus === 'error'
                        ? '[x] error'
                        : offlineStatus}
                  </span>
                </div>

                {isStale && (
                  <div className="warning-banner">
                    {isArchived
                      ? 'Archived note — kept for reference; verify latest instructions.'
                      : 'Stale cache — metadata changed or note was removed on server.'}
                  </div>
                )}

                {note.body_text && (
                  <p className="note-snippet">{note.body_text.slice(0, 140)}</p>
                )}

                <div className="card-footer">
                  <button
                    type="button"
                    className="btn btn-sm btn-primary"
                    onClick={() => onOpenNote && onOpenNote(note)}
                  >
                    Open
                  </button>
                  {isBinary && offlineStatus !== 'ready' && (
                    <button
                      type="button"
                      className="btn btn-sm"
                      disabled={busyId === id}
                      onClick={() => handleDownload(note)}
                    >
                      {busyId === id ? 'Caching...' : 'Download'}
                    </button>
                  )}
                  {isBinary && offlineStatus === 'ready' && (
                    <button
                      type="button"
                      className="btn btn-sm"
                      disabled={busyId === id}
                      onClick={() => handleEvict(note)}
                    >
                      Evict
                    </button>
                  )}
                  {canEdit && typeof onEditNote === 'function' && (
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => onEditNote(note)}
                    >
                      Edit
                    </button>
                  )}
                </div>
              </article>
            );
          })
        )}
      </div>
    </section>
  );
}

// ----------------------------------------------------------------------------
// 5. OfflineNoteViewer — renders text_body, revokes ObjectURL on unmount, flags links
// ----------------------------------------------------------------------------

export function OfflineNoteViewer({ noteId, fallbackNote = null, onClose }) {
  const [state, setState] = useState({ loading: true, result: null, blobUrl: '' });

  useEffect(() => {
    if (!noteId) return undefined;
    let active = true;
    let createdObjectUrl = '';

    setState({ loading: true, result: null, blobUrl: '' });

    readOfflineNote(noteId)
      .then((res) => {
        if (!active) return;
        let finalResult = res;
        if (res.kind === 'missing' && fallbackNote) {
          if (fallbackNote.resource_type_code === 'text') {
            finalResult = {
              kind: 'text',
              note_id: String(noteId),
              meta: fallbackNote,
              text: fallbackNote.body_text || ''
            };
          } else if (fallbackNote.resource_type_code === 'link' && fallbackNote.resource_url) {
            finalResult = {
              kind: 'link',
              note_id: String(noteId),
              meta: fallbackNote,
              url: fallbackNote.resource_url
            };
          } else {
            finalResult = { kind: 'uncached', note_id: String(noteId), meta: fallbackNote };
          }
        }

        if (finalResult.kind === 'blob' && finalResult.blob) {
          createdObjectUrl = URL.createObjectURL(finalResult.blob);
        }

        setState({ loading: false, result: finalResult, blobUrl: createdObjectUrl });
      })
      .catch(() => {
        if (active) {
          setState({ loading: false, result: { kind: 'missing', note_id: String(noteId) }, blobUrl: '' });
        }
      });

    return () => {
      active = false;
      if (createdObjectUrl) {
        URL.revokeObjectURL(createdObjectUrl);
      }
    };
  }, [noteId, fallbackNote]);

  if (!noteId) return null;

  const { loading, result, blobUrl } = state;
  const meta = (result && result.meta) || fallbackNote || {};

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Offline Note Viewer">
      <div className="modal-card viewer-card">
        <div className="modal-header">
          <div>
            <h3>{meta.title || `Note #${noteId}`}</h3>
            <span className="muted small">
              {String(meta.resource_type_code || result?.kind || 'note').toUpperCase()}
              {result && result.stale ? ' · [!] STALE' : ''}
            </span>
          </div>
          <button type="button" className="btn-link" onClick={onClose}>
            Close
          </button>
        </div>

        {loading && <p className="muted">Loading note from offline cache...</p>}

        {!loading && result && result.stale && (
          <div className="warning-banner">
            This cached copy is marked stale or archived. Reconnect to fetch the latest revision.
          </div>
        )}

        {!loading && result && result.kind === 'text' && (
          <div className="viewer-text-body">
            {result.text || result.body_text || meta.body_text || 'Empty note body.'}
          </div>
        )}

        {!loading && result && result.kind === 'blob' && blobUrl && (
          <div className="stack">
            {String(result.contentType || '').startsWith('image/') ? (
              <img src={blobUrl} alt={meta.title || 'Cached note'} className="viewer-image" />
            ) : (
              <iframe
                title={meta.title || 'Cached document'}
                src={blobUrl}
                className="viewer-frame"
              />
            )}
            <a
              href={blobUrl}
              download={meta.file_name || `note-${noteId}`}
              className="btn btn-primary"
            >
              Download Cached File
            </a>
          </div>
        )}

        {!loading && result && result.kind === 'link' && (
          <div className="stack">
            <div className="warning-banner">
              External link — requires an active network connection to open.
            </div>
            <p className="muted">{meta.body_text || 'Open this external study resource online.'}</p>
            <a
              href={result.url}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-primary"
            >
              Open External Link Online
            </a>
          </div>
        )}

        {!loading && result && result.kind === 'uncached' && (
          <div className="stack">
            <div className="warning-banner">
              Not cached offline yet. Connect to the internet and press Download in the library.
            </div>
            {meta.resource_url && (
              <a
                href={meta.resource_url}
                target="_blank"
                rel="noopener noreferrer"
                className="btn"
              >
                Open Online (Requires Network)
              </a>
            )}
          </div>
        )}

        {!loading && result && result.kind === 'missing' && (
          <p className="muted">This note was not found in the local offline cache.</p>
        )}
      </div>
    </div>
  );
}

// ----------------------------------------------------------------------------
// LearnerFeatures — existing learner CRUD + offline queue panel
// ----------------------------------------------------------------------------

export function LearnerFeatures({
  students = [],
  queue = [],
  isOnline,
  onUpdateStudent,
  onAddStudent,
  onSyncNow
}) {
  const [query, setQuery] = useState('');
  const [fullName, setFullName] = useState('');
  const [enrollmentNo, setEnrollmentNo] = useState('');
  const [stream, setStream] = useState('Secondary');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return students;
    return students.filter(
      (s) =>
        String(s.fullName || '').toLowerCase().includes(q) ||
        String(s.enrollmentNo || '').toLowerCase().includes(q)
    );
  }, [students, query]);

  function handleCreate(e) {
    e.preventDefault();
    if (!fullName.trim() || !enrollmentNo.trim()) return;
    onAddStudent({
      fullName: fullName.trim(),
      enrollmentNo: enrollmentNo.trim(),
      stream
    });
    setFullName('');
    setEnrollmentNo('');
  }

  return (
    <div className="stack">
      <section className="panel">
        <div className="panel-header">
          <div>
            <h2>Learner &amp; Field Operations</h2>
            <p className="muted">
              Update attendance, TMA counts, and field notes with idempotent offline queueing.
            </p>
          </div>
          <input
            type="search"
            className="search-input"
            placeholder="Search name or enrollment..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>

        <form className="inline-form" onSubmit={handleCreate}>
          <input
            type="text"
            placeholder="Learner full name"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            required
          />
          <input
            type="text"
            placeholder="Enrollment (e.g. NIOS-2026-1099)"
            value={enrollmentNo}
            onChange={(e) => setEnrollmentNo(e.target.value)}
            required
          />
          <select value={stream} onChange={(e) => setStream(e.target.value)}>
            <option value="Secondary">Secondary</option>
            <option value="Sr. Secondary">Sr. Secondary</option>
          </select>
          <button type="submit" className="btn btn-primary">
            Add Learner
          </button>
        </form>

        <div className="cards-grid">
          {filtered.map((student) => (
            <article key={student.id} className="learner-card">
              <div className="learner-top">
                <div>
                  <h3>{student.fullName}</h3>
                  <span className="muted small">
                    {student.enrollmentNo} · {student.stream}
                  </span>
                </div>
                <button
                  type="button"
                  className={student.examReady ? 'badge badge-ok' : 'badge badge-neutral'}
                  onClick={() =>
                    onUpdateStudent(student.id, { examReady: !student.examReady })
                  }
                >
                  {student.examReady ? 'Exam Ready' : 'Mark Ready'}
                </button>
              </div>

              <div className="control-row">
                <span>
                  Attendance: <strong>{student.attendancePct}%</strong>
                </span>
                <div className="btn-group">
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() =>
                      onUpdateStudent(student.id, {
                        attendancePct: Math.max(0, student.attendancePct - 5)
                      })
                    }
                  >
                    -5%
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() =>
                      onUpdateStudent(student.id, {
                        attendancePct: Math.min(100, student.attendancePct + 5)
                      })
                    }
                  >
                    +5%
                  </button>
                </div>
              </div>

              <div className="control-row">
                <span>
                  TMA: <strong>{student.tmaSubmitted}/{student.tmaTotal}</strong>
                </span>
                <div className="btn-group">
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() =>
                      onUpdateStudent(student.id, {
                        tmaSubmitted: Math.max(0, student.tmaSubmitted - 1)
                      })
                    }
                  >
                    -1
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() =>
                      onUpdateStudent(student.id, {
                        tmaSubmitted: Math.min(student.tmaTotal, student.tmaSubmitted + 1)
                      })
                    }
                  >
                    +1
                  </button>
                </div>
              </div>

              <label className="field">
                <span className="muted small">Field / Mentor Note</span>
                <input
                  type="text"
                  value={student.notes || ''}
                  onChange={(e) =>
                    onUpdateStudent(student.id, { notes: e.target.value })
                  }
                  placeholder="Add visit or TMA note..."
                />
              </label>
            </article>
          ))}
        </div>
      </section>

      <section className="panel">
        <div className="panel-header">
          <div>
            <h2>Offline Mutation Queue ({queue.length})</h2>
            <p className="muted">
              {isOnline
                ? 'Online. Replay queued client_mutation_id events via /api/sync.'
                : 'Offline mode active. Mutations are queued safely in IndexedDB.'}
            </p>
          </div>
          <button
            type="button"
            className="btn btn-primary"
            disabled={!isOnline || queue.length === 0}
            onClick={onSyncNow}
          >
            Sync Now
          </button>
        </div>

        {queue.length === 0 ? (
          <p className="muted">No pending offline mutations.</p>
        ) : (
          <ul className="queue-list">
            {queue.map((item) => (
              <li key={item.client_mutation_id || item.id}>
                <code>{item.type}</code>{' '}
                <span className="muted small">
                  ({String(item.client_mutation_id || item.id).slice(0, 12)})
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
