import { useMemo, useState } from 'react';

function buildCsvRows(students) {
  const header = [
    'Enrollment No',
    'Full Name',
    'Stream',
    'Center',
    'Attendance %',
    'TMA Submitted',
    'TMA Total',
    'Exam Ready',
    'Last Contacted',
    'Notes'
  ];

  const escapeCell = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`;

  const lines = students.map((s) =>
    [
      s.enrollmentNo || s.enrollment_no || '',
      s.fullName || s.full_name || '',
      s.stream || s.stream_name || '',
      s.centerCode || s.institute_code || '',
      s.attendancePct ?? s.attendance_pct ?? 0,
      s.tmaSubmitted ?? s.tma_submitted ?? 0,
      s.tmaTotal ?? s.tma_total ?? 5,
      s.examReady || s.exam_ready ? 'Yes' : 'No',
      s.lastContacted || '',
      s.notes || ''
    ]
      .map(escapeCell)
      .join(',')
  );

  return [header.join(','), ...lines].join('\n');
}

function downloadCsv(students) {
  const csv = buildCsvRows(students);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `nios-progress-report-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

function formatDiffValue(val) {
  if (val === undefined) return '—';
  if (val === null) return 'null';
  if (typeof val === 'object') return JSON.stringify(val);
  return String(val);
}

function computeFieldDiffs(oldData, newData) {
  const prev = oldData && typeof oldData === 'object' ? oldData : {};
  const next = newData && typeof newData === 'object' ? newData : {};
  const keys = Array.from(new Set([...Object.keys(prev), ...Object.keys(next)])).sort();
  const diffs = [];

  for (const key of keys) {
    const before = prev[key];
    const after = next[key];
    if (JSON.stringify(before) !== JSON.stringify(after)) {
      diffs.push({
        field: key,
        before,
        after,
        kind:
          before === undefined
            ? 'added'
            : after === undefined
              ? 'removed'
              : 'changed'
      });
    }
  }
  return diffs;
}

export function EnrollmentCard({ enrollment, student, onQuickAction }) {
  const record = enrollment || student || {};
  const name = (student && (student.fullName || student.full_name)) || record.fullName || 'Learner';
  const enrollmentNo = record.enrollmentNo || record.enrollment_no || 'Pending';
  const stream = record.stream || record.stream_name || 'Secondary';
  const centerCode = record.centerCode || record.institute_code || 'DL-041';
  const sessionLabel = record.admissionSession || record.admission_session || 'Oct-2026';
  const tmaSubmitted = Number(record.tmaSubmitted ?? record.tma_submitted ?? 0);
  const tmaTotal = Math.max(1, Number(record.tmaTotal ?? record.tma_total ?? 5));
  const tmaPct = Math.min(100, Math.round((tmaSubmitted / tmaTotal) * 100));
  const attendancePct = Number(record.attendancePct ?? record.attendance_pct ?? 0);
  const examReady = Boolean(record.examReady ?? record.exam_ready);
  const feePaid = record.examFeePaid ?? record.exam_fee_paid ?? true;
  const hallTicket = record.hallTicketIssued ?? record.hall_ticket_issued ?? examReady;

  return (
    <article className="enrollment-card">
      <div className="enrollment-card-head">
        <div>
          <h3>{name}</h3>
          <p className="muted">
            {enrollmentNo} · {stream} · {centerCode}
          </p>
        </div>
        <span
          className={examReady ? 'badge badge-ok' : 'badge badge-warn'}
          aria-label={examReady ? 'Status: exam ready' : 'Status: in progress'}
        >
          {examReady ? 'Exam Ready' : 'In Progress'}
        </span>
      </div>

      <div className="enrollment-meta-row">
        <span className="chip">Session: {sessionLabel}</span>
        <span className={feePaid ? 'chip chip-ok' : 'chip chip-warn'}>
          Fee: {feePaid ? 'Paid' : 'Pending'}
        </span>
        <span className={hallTicket ? 'chip chip-ok' : 'chip'}>
          Hall Ticket: {hallTicket ? 'Issued' : 'Awaiting'}
        </span>
      </div>

      <div className="meter-block">
        <div className="meter-label">
          <span>Attendance</span>
          <strong>{attendancePct}%</strong>
        </div>
        <div className="progress-track">
          <div
            className={attendancePct >= 75 ? 'progress-fill ok' : 'progress-fill warn'}
            style={{ width: `${Math.min(100, Math.max(0, attendancePct))}%` }}
          />
        </div>
      </div>

      <div className="meter-block">
        <div className="meter-label">
          <span>TMA Assignments</span>
          <strong>
            {tmaSubmitted}/{tmaTotal} ({tmaPct}%)
          </strong>
        </div>
        <div className="progress-track">
          <div className="progress-fill info" style={{ width: `${tmaPct}%` }} />
        </div>
      </div>

      {record.notes && <p className="enrollment-notes">{record.notes}</p>}

      {typeof onQuickAction === 'function' && (
        <div className="card-footer">
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => onQuickAction(record)}
          >
            Open Record
          </button>
        </div>
      )}
    </article>
  );
}

export function RollupSummary({
  students = [],
  topics = [],
  topicProgress = [],
  notes = [],
  attendance = [],
  title = 'Performance Rollup'
}) {
  const stats = useMemo(() => {
    let attendancePct = 0;
    if (attendance.length > 0) {
      const presentCount = attendance.filter(
        (r) => r.status_code === 'present' || r.status_code === 'late'
      ).length;
      attendancePct = Math.round((presentCount / attendance.length) * 100);
    } else if (students.length > 0) {
      attendancePct = Math.round(
        students.reduce((sum, s) => sum + Number(s.attendancePct ?? s.attendance_pct ?? 0), 0) /
          students.length
      );
    }

    const totalTopics = topics.length || topicProgress.length;
    const completedTopics = topicProgress.filter(
      (p) => p.progress_status_code === 'completed' || p.progress_status_code === 'revised'
    ).length;
    const fallbackCompleted =
      topicProgress.length === 0
        ? topics.filter((t) => Boolean(t.completed)).length
        : completedTopics;
    const topicCompletionPct = totalTopics
      ? Math.round((fallbackCompleted / totalTopics) * 100)
      : 0;

    const weakTopicCount =
      topicProgress.length > 0
        ? topicProgress.filter(
            (p) => Number(p.mastery_score ?? 0) < 60 || p.progress_status_code === 'not_started'
          ).length
        : topics.filter((t) => Boolean(t.isWeak) || Number(t.mastery_score ?? 100) < 60).length;

    const activeNotes = notes.filter((n) => !n.is_archived && n.is_published !== false);
    const coveredTopicIds = new Set(
      activeNotes.map((n) => n.topic_id ?? n.topicId).filter((v) => v !== null && v !== undefined)
    );
    const noteCoveragePct = topics.length
      ? Math.round((coveredTopicIds.size / topics.length) * 100)
      : activeNotes.length > 0
        ? 100
        : 0;

    return {
      attendancePct,
      topicCompletionPct,
      weakTopicCount,
      noteCoveragePct,
      activeNoteCount: activeNotes.length,
      coveredTopics: coveredTopicIds.size,
      totalTopics: topics.length
    };
  }, [students, topics, topicProgress, notes, attendance]);

  return (
    <section className="panel">
      <div className="panel-header">
        <div>
          <h2>{title}</h2>
          <p className="muted">
            Attendance, syllabus topic mastery, weak-topic risk, and targeted note coverage.
          </p>
        </div>
      </div>

      <div className="stats-grid">
        <div className="stat-card stat-card-wide">
          <span className="stat-label">Attendance %</span>
          <strong className="stat-value">{stats.attendancePct}%</strong>
          <div className="progress-track compact" aria-label={`Attendance ${stats.attendancePct}%`}>
            <div
              className={stats.attendancePct >= 75 ? 'progress-fill ok' : 'progress-fill warn'}
              style={{ width: `${stats.attendancePct}%` }}
            />
          </div>
        </div>

        <div className="stat-card stat-card-wide">
          <span className="stat-label">Topic Completion %</span>
          <strong className="stat-value">{stats.topicCompletionPct}%</strong>
          <div className="progress-track compact" aria-label={`Topic completion ${stats.topicCompletionPct}%`}>
            <div
              className="progress-fill info"
              style={{ width: `${stats.topicCompletionPct}%` }}
            />
          </div>
        </div>

        <div className="stat-card stat-card-narrow">
          <span className="stat-label">Weak Topics</span>
          <strong
            className={stats.weakTopicCount > 0 ? 'stat-value text-emphasis' : 'stat-value'}
            aria-label={`Weak topics count: ${stats.weakTopicCount}`}
          >
            {stats.weakTopicCount}
          </strong>
          <span className="muted small">&lt;60 / pending</span>
        </div>

        <div className="stat-card stat-card-narrow">
          <span className="stat-label">Note Coverage</span>
          <strong className="stat-value">{stats.noteCoveragePct}%</strong>
          <span className="muted small">
            {stats.coveredTopics}/{stats.totalTopics} topics
          </span>
        </div>
      </div>
    </section>
  );
}

export function AuditDiffTable({ logs = [] }) {
  const [tableFilter, setTableFilter] = useState('all');

  const tableNames = useMemo(() => {
    return Array.from(new Set(logs.map((l) => l.table_name).filter(Boolean))).sort();
  }, [logs]);

  const filtered = useMemo(() => {
    if (tableFilter === 'all') return logs;
    return logs.filter((l) => l.table_name === tableFilter);
  }, [logs, tableFilter]);

  return (
    <section className="panel">
      <div className="panel-header">
        <div>
          <h2>Audit Diff Log</h2>
          <p className="muted">
            Immutable change history comparing <code>old_data</code>, <code>new_data</code>, and
            field-level diffs.
          </p>
        </div>
        <select
          aria-label="Filter audit logs by table"
          value={tableFilter}
          onChange={(e) => setTableFilter(e.target.value)}
        >
          <option value="all">All Tables</option>
          {tableNames.map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </select>
      </div>

      {filtered.length === 0 ? (
        <p className="muted">No audit events recorded for the selected filter.</p>
      ) : (
        <div className="table-wrap">
          <table className="data-table audit-table">
            <thead>
              <tr>
                <th>Time &amp; Actor</th>
                <th>Table / Record</th>
                <th>Action</th>
                <th>Field-Level Diff</th>
                <th>Raw Snapshots</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((log, idx) => {
                const diffs = computeFieldDiffs(log.old_data, log.new_data);
                return (
                  <tr key={log.id || `${log.table_name}-${idx}`}>
                    <td>
                      <div>{log.actor_role || 'system'}</div>
                      <span className="muted small">
                        {log.actor_id ? `${log.actor_id} · ` : ''}
                        {log.created_at ? new Date(log.created_at).toLocaleString() : '—'}
                      </span>
                    </td>
                    <td>
                      <code>{log.table_name}</code>
                      <div className="muted small">#{log.record_id || '—'}</div>
                    </td>
                    <td>
                      <span
                        className={
                          log.action === 'DELETE'
                            ? 'badge badge-danger'
                            : log.action === 'INSERT'
                              ? 'badge badge-ok'
                              : 'badge badge-info'
                        }
                      >
                        {log.action}
                      </span>
                    </td>
                    <td>
                      {diffs.length === 0 ? (
                        <span className="muted small">No field changes</span>
                      ) : (
                        <ul className="diff-list">
                          {diffs.map((d) => (
                            <li
                              key={d.field}
                              className={`diff-item diff-${d.kind}`}
                              aria-label={`Field ${d.field} ${d.kind}`}
                            >
                              <span className="secondary-text">
                                {d.kind === 'added' ? '[+] ' : d.kind === 'removed' ? '[-] ' : '[~] '}
                              </span>
                              <code>{d.field}</code>:{' '}
                              <span className="diff-old">{formatDiffValue(d.before)}</span>
                              <span className="diff-arrow"> → </span>
                              <span className="diff-new">{formatDiffValue(d.after)}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </td>
                    <td>
                      <details className="snapshot-details">
                        <summary>old / new</summary>
                        <pre className="code-block">
                          {JSON.stringify({ old_data: log.old_data, new_data: log.new_data }, null, 2)}
                        </pre>
                      </details>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export default function Reports({
  students = [],
  topics = [],
  topicProgress = [],
  notes = [],
  attendance = [],
  auditLogs = [],
  queueCount = 0
}) {
  const [streamFilter, setStreamFilter] = useState('All');

  const filtered = useMemo(() => {
    if (streamFilter === 'All') return students;
    return students.filter((s) => (s.stream || s.stream_name) === streamFilter);
  }, [students, streamFilter]);

  return (
    <div className="stack">
      <div className="panel-toolbar">
        <div className="row-actions">
          <select
            aria-label="Filter by stream"
            value={streamFilter}
            onChange={(e) => setStreamFilter(e.target.value)}
          >
            <option value="All">All Streams</option>
            <option value="Secondary">Secondary (10th)</option>
            <option value="Sr. Secondary">Sr. Secondary (12th)</option>
          </select>
          <span className="chip">Pending offline mutations: {queueCount}</span>
        </div>
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => downloadCsv(filtered)}
        >
          Export CSV
        </button>
      </div>

      <RollupSummary
        students={filtered}
        topics={topics}
        topicProgress={topicProgress}
        notes={notes}
        attendance={attendance}
        title="Progress & Data Rollup"
      />

      <section className="panel">
        <div className="panel-header">
          <div>
            <h2>Enrollment Cards ({filtered.length})</h2>
            <p className="muted">Individual learner admission, TMA, and exam readiness cards.</p>
          </div>
        </div>
        <div className="cards-grid">
          {filtered.map((student) => (
            <EnrollmentCard key={student.id} student={student} />
          ))}
        </div>
      </section>

      <AuditDiffTable logs={auditLogs} />
    </div>
  );
}
