-- ============================================================================
-- NIOS PWA — Idempotent Seed Data
-- 1 Monitoring Center (A) -> 1 Institute (B) -> 1 Teacher (C) -> 2 Students (D)
-- + Subjects, Syllabus Topics, 2 Teaching Sessions, Attendance, 2 Study Notes
-- ============================================================================

BEGIN;

-- Ensure service role context for seeding under RLS
SELECT set_config('app.actor_role', 'service', TRUE);
SELECT set_config('app.actor_id', 'seed-script', TRUE);

-- 1. Streams & Subjects
INSERT INTO nios_streams (code, name, level_order) VALUES
  ('SEC', 'Secondary (Class X)', 1),
  ('SR_SEC', 'Sr. Secondary (Class XII)', 2)
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  level_order = EXCLUDED.level_order;

INSERT INTO nios_subjects (stream_id, code, name, is_vocational, has_practical)
SELECT id, '211', 'Mathematics (Secondary)', FALSE, FALSE FROM nios_streams WHERE code = 'SEC'
ON CONFLICT (code) DO UPDATE SET name = EXCLUDED.name;

INSERT INTO nios_subjects (stream_id, code, name, is_vocational, has_practical)
SELECT id, '212', 'Science & Technology (Secondary)', FALSE, TRUE FROM nios_streams WHERE code = 'SEC'
ON CONFLICT (code) DO UPDATE SET name = EXCLUDED.name;

INSERT INTO nios_subjects (stream_id, code, name, is_vocational, has_practical)
SELECT id, '302', 'English (Sr. Secondary)', FALSE, FALSE FROM nios_streams WHERE code = 'SR_SEC'
ON CONFLICT (code) DO UPDATE SET name = EXCLUDED.name;

-- 2. Role A: 1 Monitoring Center
INSERT INTO monitoring_centers (
  center_code, name, region, state, coordinator_name, contact_email, contact_phone
) VALUES (
  'MC-DEL-01',
  'Delhi Regional Monitoring Hub',
  'North Region',
  'Delhi',
  'Asha Verma',
  'coordinator@nios-center.org',
  '+91-9810001100'
)
ON CONFLICT (center_code) DO UPDATE SET
  name = EXCLUDED.name,
  coordinator_name = EXCLUDED.coordinator_name;

-- 3. Role B: 1 Institute
INSERT INTO institutes (
  monitoring_center_id, institute_code, name, district, address, principal_name, contact_phone
)
SELECT
  mc.id,
  'DL-041',
  'Sarvodaya Accredited Study Center',
  'South Delhi',
  'Sector 4, RK Puram, New Delhi',
  'Dr. Arvind Kulkarni',
  '+91-9810002200'
FROM monitoring_centers mc
WHERE mc.center_code = 'MC-DEL-01'
ON CONFLICT (institute_code) DO UPDATE SET
  name = EXCLUDED.name,
  principal_name = EXCLUDED.principal_name;

-- 4. Role C: 1 Teacher
INSERT INTO teachers (
  institute_id, teacher_code, full_name, email, phone, specialization
)
SELECT
  inst.id,
  'TCH-DL041-01',
  'Rohan Nair',
  'mentor@nios-center.org',
  '+91-9810003300',
  'Mathematics & Science'
FROM institutes inst
WHERE inst.institute_code = 'DL-041'
ON CONFLICT (teacher_code) DO UPDATE SET
  full_name = EXCLUDED.full_name,
  specialization = EXCLUDED.specialization;

-- 5. Role D: 2 Students + Enrollment Records
INSERT INTO students (
  institute_id, primary_teacher_id, student_code, full_name, guardian_name, phone, date_of_birth
)
SELECT
  inst.id,
  tch.id,
  'STU-DL041-01',
  'Kavita Sharma',
  'Ramesh Sharma',
  '+91-9810004401',
  DATE '2009-04-12'
FROM institutes inst
JOIN teachers tch ON tch.institute_id = inst.id AND tch.teacher_code = 'TCH-DL041-01'
WHERE inst.institute_code = 'DL-041'
ON CONFLICT (student_code) DO UPDATE SET
  full_name = EXCLUDED.full_name;

INSERT INTO students (
  institute_id, primary_teacher_id, student_code, full_name, guardian_name, phone, date_of_birth
)
SELECT
  inst.id,
  tch.id,
  'STU-DL041-02',
  'Arjun Patel',
  'Suresh Patel',
  '+91-9810004402',
  DATE '2007-09-23'
FROM institutes inst
JOIN teachers tch ON tch.institute_id = inst.id AND tch.teacher_code = 'TCH-DL041-01'
WHERE inst.institute_code = 'DL-041'
ON CONFLICT (student_code) DO UPDATE SET
  full_name = EXCLUDED.full_name;

INSERT INTO nios_enrollment_records (
  student_id, stream_id, enrollment_no, admission_session, enrollment_status_code,
  tma_submitted, tma_total, exam_fee_paid, hall_ticket_issued, exam_ready, notes
)
SELECT
  stu.id,
  str.id,
  'NIOS-2026-1041',
  'Oct-2026',
  'exam_ready',
  5, 5, TRUE, TRUE, TRUE,
  'All TMAs verified; ready for public exam.'
FROM students stu
JOIN nios_streams str ON str.code = 'SEC'
WHERE stu.student_code = 'STU-DL041-01'
ON CONFLICT (enrollment_no) DO UPDATE SET
  tma_submitted = EXCLUDED.tma_submitted,
  exam_ready = EXCLUDED.exam_ready,
  notes = EXCLUDED.notes;

INSERT INTO nios_enrollment_records (
  student_id, stream_id, enrollment_no, admission_session, enrollment_status_code,
  tma_submitted, tma_total, exam_fee_paid, hall_ticket_issued, exam_ready, notes
)
SELECT
  stu.id,
  str.id,
  'NIOS-2026-1042',
  'Oct-2026',
  'active',
  3, 5, TRUE, FALSE, FALSE,
  'Pending Physics & Chemistry TMA upload.'
FROM students stu
JOIN nios_streams str ON str.code = 'SR_SEC'
WHERE stu.student_code = 'STU-DL041-02'
ON CONFLICT (enrollment_no) DO UPDATE SET
  tma_submitted = EXCLUDED.tma_submitted,
  exam_ready = EXCLUDED.exam_ready,
  notes = EXCLUDED.notes;

-- 6. Syllabus Topics
INSERT INTO syllabus_topics (subject_id, topic_code, title, description, sort_order, estimated_hours)
SELECT id, 'MTH-211-01', 'Number Systems & Algebra', 'Linear equations, polynomials, and rational numbers.', 1, 4.00
FROM nios_subjects WHERE code = '211'
ON CONFLICT (subject_id, topic_code) DO UPDATE SET title = EXCLUDED.title, sort_order = EXCLUDED.sort_order;

INSERT INTO syllabus_topics (subject_id, topic_code, title, description, sort_order, estimated_hours)
SELECT id, 'MTH-211-02', 'Geometry & Mensuration', 'Triangles, circles, surface areas, and volumes.', 2, 5.00
FROM nios_subjects WHERE code = '211'
ON CONFLICT (subject_id, topic_code) DO UPDATE SET title = EXCLUDED.title, sort_order = EXCLUDED.sort_order;

INSERT INTO syllabus_topics (subject_id, topic_code, title, description, sort_order, estimated_hours)
SELECT id, 'SCI-212-01', 'Matter, Motion & Force', 'Laws of motion, density, and states of matter.', 1, 4.50
FROM nios_subjects WHERE code = '212'
ON CONFLICT (subject_id, topic_code) DO UPDATE SET title = EXCLUDED.title, sort_order = EXCLUDED.sort_order;

-- 7. Two Teaching Sessions + Attendance + Topic Progress
DO $$
DECLARE
  v_inst_id BIGINT;
  v_teacher_id BIGINT;
  v_subj_math BIGINT;
  v_subj_sci BIGINT;
  v_topic_m1 BIGINT;
  v_topic_s1 BIGINT;
  v_stu_1 BIGINT;
  v_stu_2 BIGINT;
  v_sess_1 BIGINT;
  v_sess_2 BIGINT;
  v_center_id BIGINT;
BEGIN
  SELECT id, monitoring_center_id INTO v_inst_id, v_center_id FROM institutes WHERE institute_code = 'DL-041';
  SELECT id INTO v_teacher_id FROM teachers WHERE teacher_code = 'TCH-DL041-01';
  SELECT id INTO v_subj_math FROM nios_subjects WHERE code = '211';
  SELECT id INTO v_subj_sci FROM nios_subjects WHERE code = '212';
  SELECT id INTO v_topic_m1 FROM syllabus_topics WHERE topic_code = 'MTH-211-01';
  SELECT id INTO v_topic_s1 FROM syllabus_topics WHERE topic_code = 'SCI-212-01';
  SELECT id INTO v_stu_1 FROM students WHERE student_code = 'STU-DL041-01';
  SELECT id INTO v_stu_2 FROM students WHERE student_code = 'STU-DL041-02';

  -- Session 1: In-person Math PCP
  v_sess_1 := upsert_teaching_session(
    v_inst_id, v_teacher_id, v_subj_math,
    DATE '2026-12-18', 'PCP Session: Algebra Revision',
    'in_person', 'Covered quadratic and linear equations with TMA examples.',
    'completed', TIME '10:00', TIME '11:30', 'seed-session-01', ARRAY[v_topic_m1]
  );

  -- Session 2: Hybrid Science Lab Prep
  v_sess_2 := upsert_teaching_session(
    v_inst_id, v_teacher_id, v_subj_sci,
    DATE '2026-12-20', 'Science Practical & Motion Workshop',
    'hybrid', 'Demonstrated practical workbook checklists and Newton laws.',
    'completed', TIME '14:00', TIME '15:30', 'seed-session-02', ARRAY[v_topic_s1]
  );

  -- Attendance rows for both sessions
  PERFORM mark_session_attendance(
    v_sess_1, v_teacher_id,
    jsonb_build_array(
      jsonb_build_object('student_id', v_stu_1, 'status_code', 'present', 'remarks', 'Solved all practice sheets'),
      jsonb_build_object('student_id', v_stu_2, 'status_code', 'late', 'remarks', 'Joined 15 mins late')
    )
  );

  PERFORM mark_session_attendance(
    v_sess_2, v_teacher_id,
    jsonb_build_array(
      jsonb_build_object('student_id', v_stu_1, 'status_code', 'present', 'remarks', 'Practical file approved'),
      jsonb_build_object('student_id', v_stu_2, 'status_code', 'absent', 'remarks', 'Follow-up scheduled by field staff')
    )
  );

  -- Support log sample
  IF NOT EXISTS (
    SELECT 1 FROM teacher_support_logs
    WHERE institute_id = v_inst_id AND student_id = v_stu_2 AND summary = 'Home visit scheduled for Science practical workbook.'
  ) THEN
    INSERT INTO teacher_support_logs (
      monitoring_center_id, institute_id, teacher_id, student_id,
      issue_type_code, priority, status, summary, logged_by
    ) VALUES (
      v_center_id, v_inst_id, v_teacher_id, v_stu_2,
      'attendance', 'medium', 'open',
      'Home visit scheduled for Science practical workbook.',
      'mentor@nios-center.org'
    );
  END IF;

  -- 8. Two Targeted Study Notes (1 text note, 1 file/link note)
  PERFORM upsert_study_note(
    v_inst_id, v_teacher_id, 'text',
    'TMA Submission Checklist (Oct 2026)',
    'Write your enrollment number, subject code, and study center code (DL-041) on the top cover of each Tutor Marked Assignment.',
    '', '', '', v_subj_math, v_topic_m1, TRUE, TRUE, 'seed-note-text-01',
    jsonb_build_array(jsonb_build_object('target_scope', 'all_institute'))
  );

  PERFORM upsert_study_note(
    v_inst_id, v_teacher_id, 'file',
    'Science & Tech Practical Workbook PDF',
    'Download and complete Experiments 1-4 before the next PCP check-in.',
    'https://nios.ac.in/media/documents/secscicour/practical_guide.pdf',
    'practical_guide.pdf', 'application/pdf', v_subj_sci, v_topic_s1, FALSE, TRUE, 'seed-note-file-02',
    jsonb_build_array(jsonb_build_object('target_scope', 'student', 'student_id', v_stu_1))
  );
END;
$$;

COMMIT;
