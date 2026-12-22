-- ============================================================================
-- NIOS PWA — Complete A -> B -> C -> D PostgreSQL Schema (Neon Compatible)
-- Hierarchy:
--   A: monitoring_centers
--   B: institutes (belongs to monitoring_center)
--   C: teachers   (belongs to institute)
--   D: students   (belongs to institute, optionally assigned primary teacher)
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Dynamic Lookups & Reference Tables
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS dynamic_lookups (
  id BIGSERIAL PRIMARY KEY,
  lookup_group TEXT NOT NULL,
  code TEXT NOT NULL,
  label TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (lookup_group, code)
);

CREATE TABLE IF NOT EXISTS nios_streams (
  id BIGSERIAL PRIMARY KEY,
  code TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  level_order INTEGER NOT NULL DEFAULT 1,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS nios_subjects (
  id BIGSERIAL PRIMARY KEY,
  stream_id BIGINT NOT NULL REFERENCES nios_streams(id) ON DELETE RESTRICT,
  code TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  is_vocational BOOLEAN NOT NULL DEFAULT FALSE,
  has_practical BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS note_resource_types (
  code TEXT PRIMARY KEY,
  label TEXT NOT NULL,
  allows_text BOOLEAN NOT NULL DEFAULT TRUE,
  allows_url BOOLEAN NOT NULL DEFAULT FALSE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Seed baseline static/dynamic lookup values idempotently
INSERT INTO dynamic_lookups (lookup_group, code, label, sort_order) VALUES
  ('attendance_status', 'present', 'Present', 1),
  ('attendance_status', 'absent', 'Absent', 2),
  ('attendance_status', 'late', 'Late', 3),
  ('attendance_status', 'excused', 'Excused', 4),
  ('enrollment_status', 'active', 'Active', 1),
  ('enrollment_status', 'pending_docs', 'Pending Documents', 2),
  ('enrollment_status', 'exam_ready', 'Exam Ready', 3),
  ('enrollment_status', 'completed', 'Completed', 4),
  ('enrollment_status', 'dropped', 'Dropped', 5),
  ('topic_progress_status', 'not_started', 'Not Started', 1),
  ('topic_progress_status', 'in_progress', 'In Progress', 2),
  ('topic_progress_status', 'completed', 'Completed', 3),
  ('topic_progress_status', 'revised', 'Revised', 4),
  ('support_issue_type', 'academic', 'Academic Support', 1),
  ('support_issue_type', 'attendance', 'Attendance Follow-up', 2),
  ('support_issue_type', 'tma_submission', 'TMA Submission Help', 3),
  ('support_issue_type', 'documentation', 'Enrollment / Docs', 4),
  ('support_issue_type', 'connectivity', 'Device / Connectivity', 5)
ON CONFLICT (lookup_group, code) DO NOTHING;

INSERT INTO note_resource_types (code, label, allows_text, allows_url, sort_order) VALUES
  ('text', 'Text Note', TRUE, FALSE, 1),
  ('link', 'External Link', TRUE, TRUE, 2),
  ('file', 'Document / File', TRUE, TRUE, 3),
  ('video', 'Video Lesson', TRUE, TRUE, 4)
ON CONFLICT (code) DO NOTHING;

-- ----------------------------------------------------------------------------
-- 2. A -> B -> C -> D Hierarchy Tables
-- ----------------------------------------------------------------------------

-- Role A: Monitoring Center
CREATE TABLE IF NOT EXISTS monitoring_centers (
  id BIGSERIAL PRIMARY KEY,
  center_code TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  region TEXT NOT NULL DEFAULT '',
  state TEXT NOT NULL DEFAULT '',
  coordinator_name TEXT NOT NULL DEFAULT '',
  contact_email TEXT NOT NULL DEFAULT '',
  contact_phone TEXT NOT NULL DEFAULT '',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Role B: Institute / Accredited Study Center
CREATE TABLE IF NOT EXISTS institutes (
  id BIGSERIAL PRIMARY KEY,
  monitoring_center_id BIGINT NOT NULL REFERENCES monitoring_centers(id) ON DELETE RESTRICT,
  institute_code TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  district TEXT NOT NULL DEFAULT '',
  address TEXT NOT NULL DEFAULT '',
  principal_name TEXT NOT NULL DEFAULT '',
  contact_phone TEXT NOT NULL DEFAULT '',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Role C: Teacher / Mentor
CREATE TABLE IF NOT EXISTS teachers (
  id BIGSERIAL PRIMARY KEY,
  institute_id BIGINT NOT NULL REFERENCES institutes(id) ON DELETE RESTRICT,
  teacher_code TEXT UNIQUE NOT NULL,
  full_name TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  phone TEXT NOT NULL DEFAULT '',
  specialization TEXT NOT NULL DEFAULT '',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Role D: Student / Learner
CREATE TABLE IF NOT EXISTS students (
  id BIGSERIAL PRIMARY KEY,
  institute_id BIGINT NOT NULL REFERENCES institutes(id) ON DELETE RESTRICT,
  primary_teacher_id BIGINT REFERENCES teachers(id) ON DELETE SET NULL,
  student_code TEXT UNIQUE NOT NULL,
  full_name TEXT NOT NULL,
  guardian_name TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  date_of_birth DATE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 3. Enrollment, Syllabus, Sessions, Progress, Attendance, Support & Audit
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS nios_enrollment_records (
  id BIGSERIAL PRIMARY KEY,
  student_id BIGINT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  stream_id BIGINT NOT NULL REFERENCES nios_streams(id) ON DELETE RESTRICT,
  enrollment_no TEXT UNIQUE NOT NULL,
  admission_session TEXT NOT NULL DEFAULT 'Oct-2026',
  enrollment_status_code TEXT NOT NULL DEFAULT 'active',
  tma_submitted INTEGER NOT NULL DEFAULT 0 CHECK (tma_submitted >= 0),
  tma_total INTEGER NOT NULL DEFAULT 5 CHECK (tma_total >= 0),
  exam_fee_paid BOOLEAN NOT NULL DEFAULT FALSE,
  hall_ticket_issued BOOLEAN NOT NULL DEFAULT FALSE,
  exam_ready BOOLEAN NOT NULL DEFAULT FALSE,
  verified_at TIMESTAMPTZ,
  notes TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (student_id, admission_session)
);

CREATE TABLE IF NOT EXISTS syllabus_topics (
  id BIGSERIAL PRIMARY KEY,
  subject_id BIGINT NOT NULL REFERENCES nios_subjects(id) ON DELETE CASCADE,
  institute_id BIGINT REFERENCES institutes(id) ON DELETE CASCADE,
  topic_code TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 1,
  estimated_hours NUMERIC(5,2) NOT NULL DEFAULT 2.00,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (subject_id, topic_code)
);

CREATE TABLE IF NOT EXISTS teaching_sessions (
  id BIGSERIAL PRIMARY KEY,
  institute_id BIGINT NOT NULL REFERENCES institutes(id) ON DELETE CASCADE,
  teacher_id BIGINT NOT NULL REFERENCES teachers(id) ON DELETE RESTRICT,
  subject_id BIGINT NOT NULL REFERENCES nios_subjects(id) ON DELETE RESTRICT,
  client_uid TEXT UNIQUE,
  session_date DATE NOT NULL,
  start_time TIME,
  end_time TIME,
  mode TEXT NOT NULL DEFAULT 'in_person' CHECK (mode IN ('in_person', 'online', 'hybrid', 'field_visit')),
  title TEXT NOT NULL,
  summary TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'completed', 'cancelled')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS session_topics (
  session_id BIGINT NOT NULL REFERENCES teaching_sessions(id) ON DELETE CASCADE,
  topic_id BIGINT NOT NULL REFERENCES syllabus_topics(id) ON DELETE CASCADE,
  covered_pct INTEGER NOT NULL DEFAULT 100 CHECK (covered_pct BETWEEN 0 AND 100),
  remarks TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (session_id, topic_id)
);

CREATE TABLE IF NOT EXISTS student_topic_progress (
  id BIGSERIAL PRIMARY KEY,
  student_id BIGINT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  topic_id BIGINT NOT NULL REFERENCES syllabus_topics(id) ON DELETE CASCADE,
  last_session_id BIGINT REFERENCES teaching_sessions(id) ON DELETE SET NULL,
  progress_status_code TEXT NOT NULL DEFAULT 'not_started',
  mastery_score INTEGER NOT NULL DEFAULT 0 CHECK (mastery_score BETWEEN 0 AND 100),
  teacher_remarks TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (student_id, topic_id)
);

CREATE TABLE IF NOT EXISTS study_attendance (
  id BIGSERIAL PRIMARY KEY,
  session_id BIGINT NOT NULL REFERENCES teaching_sessions(id) ON DELETE CASCADE,
  student_id BIGINT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  marked_by_teacher_id BIGINT REFERENCES teachers(id) ON DELETE SET NULL,
  status_code TEXT NOT NULL DEFAULT 'present',
  remarks TEXT NOT NULL DEFAULT '',
  marked_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (session_id, student_id)
);

CREATE TABLE IF NOT EXISTS teacher_support_logs (
  id BIGSERIAL PRIMARY KEY,
  monitoring_center_id BIGINT NOT NULL REFERENCES monitoring_centers(id) ON DELETE CASCADE,
  institute_id BIGINT NOT NULL REFERENCES institutes(id) ON DELETE CASCADE,
  teacher_id BIGINT REFERENCES teachers(id) ON DELETE SET NULL,
  student_id BIGINT REFERENCES students(id) ON DELETE SET NULL,
  issue_type_code TEXT NOT NULL DEFAULT 'academic',
  priority TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high', 'urgent')),
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_progress', 'resolved', 'closed')),
  summary TEXT NOT NULL,
  resolution_notes TEXT NOT NULL DEFAULT '',
  logged_by TEXT NOT NULL DEFAULT '',
  resolved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id BIGSERIAL PRIMARY KEY,
  table_name TEXT NOT NULL,
  record_id TEXT NOT NULL,
  action TEXT NOT NULL CHECK (action IN ('INSERT', 'UPDATE', 'DELETE')),
  actor_role TEXT NOT NULL DEFAULT 'system',
  actor_id TEXT NOT NULL DEFAULT '',
  old_data JSONB,
  new_data JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 4. Targeted Study Notes (note_resource_types, study_notes, study_note_targets)
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS study_notes (
  id BIGSERIAL PRIMARY KEY,
  institute_id BIGINT NOT NULL REFERENCES institutes(id) ON DELETE CASCADE,
  teacher_id BIGINT NOT NULL REFERENCES teachers(id) ON DELETE RESTRICT,
  subject_id BIGINT REFERENCES nios_subjects(id) ON DELETE SET NULL,
  topic_id BIGINT REFERENCES syllabus_topics(id) ON DELETE SET NULL,
  resource_type_code TEXT NOT NULL REFERENCES note_resource_types(code) ON DELETE RESTRICT,
  client_uid TEXT UNIQUE,
  title TEXT NOT NULL,
  body_text TEXT NOT NULL DEFAULT '',
  resource_url TEXT NOT NULL DEFAULT '',
  file_name TEXT NOT NULL DEFAULT '',
  mime_type TEXT NOT NULL DEFAULT '',
  is_pinned BOOLEAN NOT NULL DEFAULT FALSE,
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS study_note_targets (
  id BIGSERIAL PRIMARY KEY,
  note_id BIGINT NOT NULL REFERENCES study_notes(id) ON DELETE CASCADE,
  target_scope TEXT NOT NULL CHECK (target_scope IN ('all_institute', 'stream', 'student')),
  stream_id BIGINT REFERENCES nios_streams(id) ON DELETE CASCADE,
  student_id BIGINT REFERENCES students(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (note_id, target_scope, stream_id, student_id)
);

-- Helpful Indexes
CREATE INDEX IF NOT EXISTS idx_institutes_center ON institutes(monitoring_center_id);
CREATE INDEX IF NOT EXISTS idx_teachers_institute ON teachers(institute_id);
CREATE INDEX IF NOT EXISTS idx_students_institute ON students(institute_id);
CREATE INDEX IF NOT EXISTS idx_students_teacher ON students(primary_teacher_id);
CREATE INDEX IF NOT EXISTS idx_enrollment_student ON nios_enrollment_records(student_id);
CREATE INDEX IF NOT EXISTS idx_topics_subject_order ON syllabus_topics(subject_id, sort_order);
CREATE INDEX IF NOT EXISTS idx_sessions_institute_date ON teaching_sessions(institute_id, session_date DESC);
CREATE INDEX IF NOT EXISTS idx_attendance_student ON study_attendance(student_id);
CREATE INDEX IF NOT EXISTS idx_progress_student ON student_topic_progress(student_id);
CREATE INDEX IF NOT EXISTS idx_support_institute ON teacher_support_logs(institute_id, status);
CREATE INDEX IF NOT EXISTS idx_study_notes_institute ON study_notes(institute_id, is_published);
CREATE INDEX IF NOT EXISTS idx_note_targets_note ON study_note_targets(note_id);
CREATE INDEX IF NOT EXISTS idx_audit_table_record ON audit_logs(table_name, record_id);

-- ----------------------------------------------------------------------------
-- 5. Triggers (updated_at, validation, audit_logs)
-- ----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION fn_set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at := NOW();
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION fn_validate_study_note_payload()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  v_allows_url BOOLEAN;
BEGIN
  SELECT allows_url INTO v_allows_url
  FROM note_resource_types
  WHERE code = NEW.resource_type_code;

  IF NEW.resource_type_code = 'text' AND COALESCE(BTRIM(NEW.body_text), '') = '' THEN
    RAISE EXCEPTION 'Text study notes require non-empty body_text';
  END IF;

  IF COALESCE(v_allows_url, FALSE) = TRUE AND NEW.resource_type_code <> 'text'
     AND COALESCE(BTRIM(NEW.resource_url), '') = '' THEN
    RAISE EXCEPTION 'Resource type % requires a non-empty resource_url', NEW.resource_type_code;
  END IF;

  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION fn_validate_study_note_target()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.target_scope = 'stream' AND NEW.stream_id IS NULL THEN
    RAISE EXCEPTION 'stream_id is required when target_scope = stream';
  END IF;
  IF NEW.target_scope = 'student' AND NEW.student_id IS NULL THEN
    RAISE EXCEPTION 'student_id is required when target_scope = student';
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION fn_log_audit_event()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_record_id TEXT;
  v_actor_role TEXT;
  v_actor_id TEXT;
BEGIN
  v_actor_role := COALESCE(NULLIF(current_setting('app.actor_role', TRUE), ''), 'system');
  v_actor_id := COALESCE(NULLIF(current_setting('app.actor_id', TRUE), ''), '');

  IF TG_OP = 'DELETE' THEN
    v_record_id := COALESCE((to_jsonb(OLD) ->> 'id'), '');
    INSERT INTO audit_logs (table_name, record_id, action, actor_role, actor_id, old_data, new_data)
    VALUES (TG_TABLE_NAME, v_record_id, TG_OP, v_actor_role, v_actor_id, to_jsonb(OLD), NULL);
    RETURN OLD;
  ELSIF TG_OP = 'UPDATE' THEN
    v_record_id := COALESCE((to_jsonb(NEW) ->> 'id'), '');
    INSERT INTO audit_logs (table_name, record_id, action, actor_role, actor_id, old_data, new_data)
    VALUES (TG_TABLE_NAME, v_record_id, TG_OP, v_actor_role, v_actor_id, to_jsonb(OLD), to_jsonb(NEW));
    RETURN NEW;
  ELSE
    v_record_id := COALESCE((to_jsonb(NEW) ->> 'id'), '');
    INSERT INTO audit_logs (table_name, record_id, action, actor_role, actor_id, old_data, new_data)
    VALUES (TG_TABLE_NAME, v_record_id, TG_OP, v_actor_role, v_actor_id, NULL, to_jsonb(NEW));
    RETURN NEW;
  END IF;
END;
$$;

-- Attach updated_at triggers
DROP TRIGGER IF EXISTS trg_dynamic_lookups_updated_at ON dynamic_lookups;
CREATE TRIGGER trg_dynamic_lookups_updated_at BEFORE UPDATE ON dynamic_lookups FOR EACH ROW EXECUTE FUNCTION fn_set_updated_at();

DROP TRIGGER IF EXISTS trg_nios_streams_updated_at ON nios_streams;
CREATE TRIGGER trg_nios_streams_updated_at BEFORE UPDATE ON nios_streams FOR EACH ROW EXECUTE FUNCTION fn_set_updated_at();

DROP TRIGGER IF EXISTS trg_nios_subjects_updated_at ON nios_subjects;
CREATE TRIGGER trg_nios_subjects_updated_at BEFORE UPDATE ON nios_subjects FOR EACH ROW EXECUTE FUNCTION fn_set_updated_at();

DROP TRIGGER IF EXISTS trg_note_resource_types_updated_at ON note_resource_types;
CREATE TRIGGER trg_note_resource_types_updated_at BEFORE UPDATE ON note_resource_types FOR EACH ROW EXECUTE FUNCTION fn_set_updated_at();

DROP TRIGGER IF EXISTS trg_monitoring_centers_updated_at ON monitoring_centers;
CREATE TRIGGER trg_monitoring_centers_updated_at BEFORE UPDATE ON monitoring_centers FOR EACH ROW EXECUTE FUNCTION fn_set_updated_at();

DROP TRIGGER IF EXISTS trg_institutes_updated_at ON institutes;
CREATE TRIGGER trg_institutes_updated_at BEFORE UPDATE ON institutes FOR EACH ROW EXECUTE FUNCTION fn_set_updated_at();

DROP TRIGGER IF EXISTS trg_teachers_updated_at ON teachers;
CREATE TRIGGER trg_teachers_updated_at BEFORE UPDATE ON teachers FOR EACH ROW EXECUTE FUNCTION fn_set_updated_at();

DROP TRIGGER IF EXISTS trg_students_updated_at ON students;
CREATE TRIGGER trg_students_updated_at BEFORE UPDATE ON students FOR EACH ROW EXECUTE FUNCTION fn_set_updated_at();

DROP TRIGGER IF EXISTS trg_enrollment_updated_at ON nios_enrollment_records;
CREATE TRIGGER trg_enrollment_updated_at BEFORE UPDATE ON nios_enrollment_records FOR EACH ROW EXECUTE FUNCTION fn_set_updated_at();

DROP TRIGGER IF EXISTS trg_syllabus_topics_updated_at ON syllabus_topics;
CREATE TRIGGER trg_syllabus_topics_updated_at BEFORE UPDATE ON syllabus_topics FOR EACH ROW EXECUTE FUNCTION fn_set_updated_at();

DROP TRIGGER IF EXISTS trg_teaching_sessions_updated_at ON teaching_sessions;
CREATE TRIGGER trg_teaching_sessions_updated_at BEFORE UPDATE ON teaching_sessions FOR EACH ROW EXECUTE FUNCTION fn_set_updated_at();

DROP TRIGGER IF EXISTS trg_student_topic_progress_updated_at ON student_topic_progress;
CREATE TRIGGER trg_student_topic_progress_updated_at BEFORE UPDATE ON student_topic_progress FOR EACH ROW EXECUTE FUNCTION fn_set_updated_at();

DROP TRIGGER IF EXISTS trg_study_attendance_updated_at ON study_attendance;
CREATE TRIGGER trg_study_attendance_updated_at BEFORE UPDATE ON study_attendance FOR EACH ROW EXECUTE FUNCTION fn_set_updated_at();

DROP TRIGGER IF EXISTS trg_teacher_support_logs_updated_at ON teacher_support_logs;
CREATE TRIGGER trg_teacher_support_logs_updated_at BEFORE UPDATE ON teacher_support_logs FOR EACH ROW EXECUTE FUNCTION fn_set_updated_at();

DROP TRIGGER IF EXISTS trg_study_notes_updated_at ON study_notes;
CREATE TRIGGER trg_study_notes_updated_at BEFORE UPDATE ON study_notes FOR EACH ROW EXECUTE FUNCTION fn_set_updated_at();

-- Attach validation triggers
DROP TRIGGER IF EXISTS trg_study_notes_validate ON study_notes;
CREATE TRIGGER trg_study_notes_validate
  BEFORE INSERT OR UPDATE ON study_notes
  FOR EACH ROW EXECUTE FUNCTION fn_validate_study_note_payload();

DROP TRIGGER IF EXISTS trg_study_note_targets_validate ON study_note_targets;
CREATE TRIGGER trg_study_note_targets_validate
  BEFORE INSERT OR UPDATE ON study_note_targets
  FOR EACH ROW EXECUTE FUNCTION fn_validate_study_note_target();

-- Attach audit triggers
DROP TRIGGER IF EXISTS trg_audit_students ON students;
CREATE TRIGGER trg_audit_students AFTER INSERT OR UPDATE OR DELETE ON students FOR EACH ROW EXECUTE FUNCTION fn_log_audit_event();

DROP TRIGGER IF EXISTS trg_audit_enrollment ON nios_enrollment_records;
CREATE TRIGGER trg_audit_enrollment AFTER INSERT OR UPDATE OR DELETE ON nios_enrollment_records FOR EACH ROW EXECUTE FUNCTION fn_log_audit_event();

DROP TRIGGER IF EXISTS trg_audit_teaching_sessions ON teaching_sessions;
CREATE TRIGGER trg_audit_teaching_sessions AFTER INSERT OR UPDATE OR DELETE ON teaching_sessions FOR EACH ROW EXECUTE FUNCTION fn_log_audit_event();

DROP TRIGGER IF EXISTS trg_audit_study_attendance ON study_attendance;
CREATE TRIGGER trg_audit_study_attendance AFTER INSERT OR UPDATE OR DELETE ON study_attendance FOR EACH ROW EXECUTE FUNCTION fn_log_audit_event();

DROP TRIGGER IF EXISTS trg_audit_support_logs ON teacher_support_logs;
CREATE TRIGGER trg_audit_support_logs AFTER INSERT OR UPDATE OR DELETE ON teacher_support_logs FOR EACH ROW EXECUTE FUNCTION fn_log_audit_event();

DROP TRIGGER IF EXISTS trg_audit_study_notes ON study_notes;
CREATE TRIGGER trg_audit_study_notes AFTER INSERT OR UPDATE OR DELETE ON study_notes FOR EACH ROW EXECUTE FUNCTION fn_log_audit_event();

-- ----------------------------------------------------------------------------
-- 6. Stored Procedures / Functions
-- ----------------------------------------------------------------------------

-- Procedure 1: Reorder syllabus topics cleanly for a given subject
CREATE OR REPLACE FUNCTION reorder_syllabus_topics(
  p_subject_id BIGINT,
  p_topic_ids BIGINT[]
)
RETURNS INTEGER
LANGUAGE plpgsql
AS $$
DECLARE
  v_idx INTEGER;
  v_updated INTEGER := 0;
  v_topic_id BIGINT;
BEGIN
  IF p_topic_ids IS NULL OR array_length(p_topic_ids, 1) IS NULL THEN
    RETURN 0;
  END IF;

  FOR v_idx IN 1 .. array_length(p_topic_ids, 1) LOOP
    v_topic_id := p_topic_ids[v_idx];
    UPDATE syllabus_topics
    SET sort_order = v_idx
    WHERE id = v_topic_id AND subject_id = p_subject_id;
    IF FOUND THEN
      v_updated := v_updated + 1;
    END IF;
  END LOOP;

  RETURN v_updated;
END;
$$;

-- Procedure 2: Upsert teaching session and synchronize covered syllabus topics
CREATE OR REPLACE FUNCTION upsert_teaching_session(
  p_institute_id BIGINT,
  p_teacher_id BIGINT,
  p_subject_id BIGINT,
  p_session_date DATE,
  p_title TEXT,
  p_mode TEXT DEFAULT 'in_person',
  p_summary TEXT DEFAULT '',
  p_status TEXT DEFAULT 'scheduled',
  p_start_time TIME DEFAULT NULL,
  p_end_time TIME DEFAULT NULL,
  p_client_uid TEXT DEFAULT NULL,
  p_topic_ids BIGINT[] DEFAULT '{}'
)
RETURNS BIGINT
LANGUAGE plpgsql
AS $$
DECLARE
  v_session_id BIGINT;
  v_topic_id BIGINT;
BEGIN
  IF p_client_uid IS NOT NULL AND BTRIM(p_client_uid) <> '' THEN
    INSERT INTO teaching_sessions (
      institute_id, teacher_id, subject_id, client_uid, session_date,
      start_time, end_time, mode, title, summary, status
    )
    VALUES (
      p_institute_id, p_teacher_id, p_subject_id, p_client_uid, p_session_date,
      p_start_time, p_end_time, p_mode, p_title, p_summary, p_status
    )
    ON CONFLICT (client_uid) DO UPDATE SET
      teacher_id = EXCLUDED.teacher_id,
      subject_id = EXCLUDED.subject_id,
      session_date = EXCLUDED.session_date,
      start_time = EXCLUDED.start_time,
      end_time = EXCLUDED.end_time,
      mode = EXCLUDED.mode,
      title = EXCLUDED.title,
      summary = EXCLUDED.summary,
      status = EXCLUDED.status
    RETURNING id INTO v_session_id;
  ELSE
    INSERT INTO teaching_sessions (
      institute_id, teacher_id, subject_id, session_date,
      start_time, end_time, mode, title, summary, status
    )
    VALUES (
      p_institute_id, p_teacher_id, p_subject_id, p_session_date,
      p_start_time, p_end_time, p_mode, p_title, p_summary, p_status
    )
    RETURNING id INTO v_session_id;
  END IF;

  IF p_topic_ids IS NOT NULL THEN
    DELETE FROM session_topics WHERE session_id = v_session_id;
    FOREACH v_topic_id IN ARRAY p_topic_ids LOOP
      INSERT INTO session_topics (session_id, topic_id)
      VALUES (v_session_id, v_topic_id)
      ON CONFLICT (session_id, topic_id) DO NOTHING;
    END LOOP;
  END IF;

  RETURN v_session_id;
END;
$$;

-- Procedure 3: Batch mark session attendance and update student topic progress
CREATE OR REPLACE FUNCTION mark_session_attendance(
  p_session_id BIGINT,
  p_teacher_id BIGINT,
  p_records JSONB
)
RETURNS INTEGER
LANGUAGE plpgsql
AS $$
DECLARE
  v_item JSONB;
  v_student_id BIGINT;
  v_status TEXT;
  v_remarks TEXT;
  v_count INTEGER := 0;
BEGIN
  IF p_records IS NULL OR jsonb_typeof(p_records) <> 'array' THEN
    RAISE EXCEPTION 'p_records must be a JSON array of {student_id, status_code, remarks}';
  END IF;

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_records) LOOP
    v_student_id := (v_item ->> 'student_id')::BIGINT;
    v_status := COALESCE(NULLIF(v_item ->> 'status_code', ''), 'present');
    v_remarks := COALESCE(v_item ->> 'remarks', '');

    INSERT INTO study_attendance (
      session_id, student_id, marked_by_teacher_id, status_code, remarks, marked_at
    )
    VALUES (
      p_session_id, v_student_id, p_teacher_id, v_status, v_remarks, NOW()
    )
    ON CONFLICT (session_id, student_id) DO UPDATE SET
      marked_by_teacher_id = EXCLUDED.marked_by_teacher_id,
      status_code = EXCLUDED.status_code,
      remarks = EXCLUDED.remarks,
      marked_at = NOW();

    IF v_status IN ('present', 'late') THEN
      INSERT INTO student_topic_progress (
        student_id, topic_id, last_session_id, progress_status_code, mastery_score
      )
      SELECT v_student_id, st.topic_id, p_session_id, 'in_progress', 50
      FROM session_topics st
      WHERE st.session_id = p_session_id
      ON CONFLICT (student_id, topic_id) DO UPDATE SET
        last_session_id = EXCLUDED.last_session_id,
        progress_status_code = CASE
          WHEN student_topic_progress.progress_status_code = 'not_started' THEN 'in_progress'
          ELSE student_topic_progress.progress_status_code
        END;
    END IF;

    v_count := v_count + 1;
  END LOOP;

  RETURN v_count;
END;
$$;

-- Procedure 4: Upsert targeted study note and synchronize targets
CREATE OR REPLACE FUNCTION upsert_study_note(
  p_institute_id BIGINT,
  p_teacher_id BIGINT,
  p_resource_type_code TEXT,
  p_title TEXT,
  p_body_text TEXT DEFAULT '',
  p_resource_url TEXT DEFAULT '',
  p_file_name TEXT DEFAULT '',
  p_mime_type TEXT DEFAULT '',
  p_subject_id BIGINT DEFAULT NULL,
  p_topic_id BIGINT DEFAULT NULL,
  p_is_pinned BOOLEAN DEFAULT FALSE,
  p_is_published BOOLEAN DEFAULT TRUE,
  p_client_uid TEXT DEFAULT NULL,
  p_targets JSONB DEFAULT '[{"target_scope":"all_institute"}]'::jsonb
)
RETURNS BIGINT
LANGUAGE plpgsql
AS $$
DECLARE
  v_note_id BIGINT;
  v_target JSONB;
BEGIN
  IF p_client_uid IS NOT NULL AND BTRIM(p_client_uid) <> '' THEN
    INSERT INTO study_notes (
      institute_id, teacher_id, subject_id, topic_id, resource_type_code,
      client_uid, title, body_text, resource_url, file_name, mime_type,
      is_pinned, is_published
    )
    VALUES (
      p_institute_id, p_teacher_id, p_subject_id, p_topic_id, p_resource_type_code,
      p_client_uid, p_title, COALESCE(p_body_text, ''), COALESCE(p_resource_url, ''),
      COALESCE(p_file_name, ''), COALESCE(p_mime_type, ''),
      COALESCE(p_is_pinned, FALSE), COALESCE(p_is_published, TRUE)
    )
    ON CONFLICT (client_uid) DO UPDATE SET
      subject_id = EXCLUDED.subject_id,
      topic_id = EXCLUDED.topic_id,
      resource_type_code = EXCLUDED.resource_type_code,
      title = EXCLUDED.title,
      body_text = EXCLUDED.body_text,
      resource_url = EXCLUDED.resource_url,
      file_name = EXCLUDED.file_name,
      mime_type = EXCLUDED.mime_type,
      is_pinned = EXCLUDED.is_pinned,
      is_published = EXCLUDED.is_published
    RETURNING id INTO v_note_id;
  ELSE
    INSERT INTO study_notes (
      institute_id, teacher_id, subject_id, topic_id, resource_type_code,
      title, body_text, resource_url, file_name, mime_type, is_pinned, is_published
    )
    VALUES (
      p_institute_id, p_teacher_id, p_subject_id, p_topic_id, p_resource_type_code,
      p_title, COALESCE(p_body_text, ''), COALESCE(p_resource_url, ''),
      COALESCE(p_file_name, ''), COALESCE(p_mime_type, ''),
      COALESCE(p_is_pinned, FALSE), COALESCE(p_is_published, TRUE)
    )
    RETURNING id INTO v_note_id;
  END IF;

  IF p_targets IS NOT NULL AND jsonb_typeof(p_targets) = 'array' THEN
    DELETE FROM study_note_targets WHERE note_id = v_note_id;
    FOR v_target IN SELECT * FROM jsonb_array_elements(p_targets) LOOP
      INSERT INTO study_note_targets (note_id, target_scope, stream_id, student_id)
      VALUES (
        v_note_id,
        COALESCE(NULLIF(v_target ->> 'target_scope', ''), 'all_institute'),
        NULLIF(v_target ->> 'stream_id', '')::BIGINT,
        NULLIF(v_target ->> 'student_id', '')::BIGINT
      )
      ON CONFLICT DO NOTHING;
    END LOOP;
  END IF;

  RETURN v_note_id;
END;
$$;

-- ----------------------------------------------------------------------------
-- 7. Row-Level Security (RLS) Helpers & Policies (A -> B -> C -> D)
-- ----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION app_current_role()
RETURNS TEXT
LANGUAGE sql
STABLE
AS $$
  SELECT COALESCE(NULLIF(current_setting('app.actor_role', TRUE), ''), 'service');
$$;

CREATE OR REPLACE FUNCTION app_current_center_id()
RETURNS BIGINT
LANGUAGE sql
STABLE
AS $$
  SELECT NULLIF(current_setting('app.monitoring_center_id', TRUE), '')::BIGINT;
$$;

CREATE OR REPLACE FUNCTION app_current_institute_id()
RETURNS BIGINT
LANGUAGE sql
STABLE
AS $$
  SELECT NULLIF(current_setting('app.institute_id', TRUE), '')::BIGINT;
$$;

CREATE OR REPLACE FUNCTION app_current_teacher_id()
RETURNS BIGINT
LANGUAGE sql
STABLE
AS $$
  SELECT NULLIF(current_setting('app.teacher_id', TRUE), '')::BIGINT;
$$;

CREATE OR REPLACE FUNCTION app_current_student_id()
RETURNS BIGINT
LANGUAGE sql
STABLE
AS $$
  SELECT NULLIF(current_setting('app.student_id', TRUE), '')::BIGINT;
$$;

-- Enable RLS on A -> B -> C -> D and operational tables
ALTER TABLE monitoring_centers ENABLE ROW LEVEL SECURITY;
ALTER TABLE institutes ENABLE ROW LEVEL SECURITY;
ALTER TABLE teachers ENABLE ROW LEVEL SECURITY;
ALTER TABLE students ENABLE ROW LEVEL SECURITY;
ALTER TABLE nios_enrollment_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE syllabus_topics ENABLE ROW LEVEL SECURITY;
ALTER TABLE teaching_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE session_topics ENABLE ROW LEVEL SECURITY;
ALTER TABLE student_topic_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE study_attendance ENABLE ROW LEVEL SECURITY;
ALTER TABLE teacher_support_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE study_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE study_note_targets ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;

-- Monitoring Centers (A)
DROP POLICY IF EXISTS p_monitoring_centers_access ON monitoring_centers;
CREATE POLICY p_monitoring_centers_access ON monitoring_centers
  USING (
    app_current_role() IN ('service', 'admin')
    OR (app_current_role() = 'monitoring_center' AND id = app_current_center_id())
    OR id IN (SELECT monitoring_center_id FROM institutes WHERE id = app_current_institute_id())
  );

-- Institutes (B)
DROP POLICY IF EXISTS p_institutes_access ON institutes;
CREATE POLICY p_institutes_access ON institutes
  USING (
    app_current_role() IN ('service', 'admin')
    OR (app_current_role() = 'monitoring_center' AND monitoring_center_id = app_current_center_id())
    OR id = app_current_institute_id()
  );

-- Teachers (C)
DROP POLICY IF EXISTS p_teachers_access ON teachers;
CREATE POLICY p_teachers_access ON teachers
  USING (
    app_current_role() IN ('service', 'admin')
    OR (app_current_role() = 'monitoring_center' AND institute_id IN (
      SELECT id FROM institutes WHERE monitoring_center_id = app_current_center_id()
    ))
    OR institute_id = app_current_institute_id()
    OR id = app_current_teacher_id()
  );

-- Students (D)
DROP POLICY IF EXISTS p_students_access ON students;
CREATE POLICY p_students_access ON students
  USING (
    app_current_role() IN ('service', 'admin')
    OR (app_current_role() = 'monitoring_center' AND institute_id IN (
      SELECT id FROM institutes WHERE monitoring_center_id = app_current_center_id()
    ))
    OR (app_current_role() IN ('institute', 'teacher', 'coordinator', 'mentor', 'field') AND institute_id = app_current_institute_id())
    OR (app_current_role() = 'student' AND id = app_current_student_id())
  );

-- Enrollment Records
DROP POLICY IF EXISTS p_enrollment_access ON nios_enrollment_records;
CREATE POLICY p_enrollment_access ON nios_enrollment_records
  USING (
    app_current_role() IN ('service', 'admin')
    OR student_id IN (SELECT id FROM students)
  );

-- Syllabus Topics (global topics visible to all; institute-specific scoped)
DROP POLICY IF EXISTS p_syllabus_topics_access ON syllabus_topics;
CREATE POLICY p_syllabus_topics_access ON syllabus_topics
  USING (
    app_current_role() IN ('service', 'admin')
    OR institute_id IS NULL
    OR institute_id = app_current_institute_id()
    OR (app_current_role() = 'monitoring_center' AND institute_id IN (
      SELECT id FROM institutes WHERE monitoring_center_id = app_current_center_id()
    ))
  );

-- Teaching Sessions
DROP POLICY IF EXISTS p_teaching_sessions_access ON teaching_sessions;
CREATE POLICY p_teaching_sessions_access ON teaching_sessions
  USING (
    app_current_role() IN ('service', 'admin')
    OR (app_current_role() = 'monitoring_center' AND institute_id IN (
      SELECT id FROM institutes WHERE monitoring_center_id = app_current_center_id()
    ))
    OR institute_id = app_current_institute_id()
    OR teacher_id = app_current_teacher_id()
  );

-- Session Topics
DROP POLICY IF EXISTS p_session_topics_access ON session_topics;
CREATE POLICY p_session_topics_access ON session_topics
  USING (
    app_current_role() IN ('service', 'admin')
    OR session_id IN (SELECT id FROM teaching_sessions)
  );

-- Student Topic Progress
DROP POLICY IF EXISTS p_student_topic_progress_access ON student_topic_progress;
CREATE POLICY p_student_topic_progress_access ON student_topic_progress
  USING (
    app_current_role() IN ('service', 'admin')
    OR student_id IN (SELECT id FROM students)
  );

-- Study Attendance
DROP POLICY IF EXISTS p_study_attendance_access ON study_attendance;
CREATE POLICY p_study_attendance_access ON study_attendance
  USING (
    app_current_role() IN ('service', 'admin')
    OR student_id IN (SELECT id FROM students)
  );

-- Teacher Support Logs
DROP POLICY IF EXISTS p_support_logs_access ON teacher_support_logs;
CREATE POLICY p_support_logs_access ON teacher_support_logs
  USING (
    app_current_role() IN ('service', 'admin')
    OR (app_current_role() = 'monitoring_center' AND monitoring_center_id = app_current_center_id())
    OR institute_id = app_current_institute_id()
    OR teacher_id = app_current_teacher_id()
  );

-- Study Notes (staff see institute notes; students see published targeted notes)
DROP POLICY IF EXISTS p_study_notes_access ON study_notes;
CREATE POLICY p_study_notes_access ON study_notes
  USING (
    app_current_role() IN ('service', 'admin')
    OR (app_current_role() = 'monitoring_center' AND institute_id IN (
      SELECT id FROM institutes WHERE monitoring_center_id = app_current_center_id()
    ))
    OR (app_current_role() IN ('institute', 'teacher', 'coordinator', 'mentor', 'field') AND institute_id = app_current_institute_id())
    OR (
      app_current_role() = 'student'
      AND is_published = TRUE
      AND id IN (
        SELECT snt.note_id
        FROM study_note_targets snt
        JOIN students st ON st.id = app_current_student_id()
        LEFT JOIN nios_enrollment_records er ON er.student_id = st.id
        WHERE (snt.target_scope = 'all_institute' AND study_notes.institute_id = st.institute_id)
           OR (snt.target_scope = 'stream' AND snt.stream_id = er.stream_id AND study_notes.institute_id = st.institute_id)
           OR (snt.target_scope = 'student' AND snt.student_id = st.id)
      )
    )
  );

-- Study Note Targets
DROP POLICY IF EXISTS p_study_note_targets_access ON study_note_targets;
CREATE POLICY p_study_note_targets_access ON study_note_targets
  USING (
    app_current_role() IN ('service', 'admin')
    OR note_id IN (SELECT id FROM study_notes)
  );

-- Audit Logs (read-only for service, admin, and monitoring_center)
DROP POLICY IF EXISTS p_audit_logs_access ON audit_logs;
CREATE POLICY p_audit_logs_access ON audit_logs
  USING (
    app_current_role() IN ('service', 'admin', 'monitoring_center')
  );
