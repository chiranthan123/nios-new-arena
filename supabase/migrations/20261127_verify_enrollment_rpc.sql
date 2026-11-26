-- ==============================================================================
-- LITERATRACK: INSTITUTIONAL ENROLLMENT VERIFICATION RPC
-- Allows first-time account activation by matching Unique ID + Registered Email/Phone
-- ==============================================================================

CREATE OR REPLACE FUNCTION public.verify_enrollment(p_code TEXT, p_contact TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_code TEXT := UPPER(TRIM(p_code));
    v_contact TEXT := LOWER(TRIM(p_contact));
    v_phone_digits TEXT := REGEXP_REPLACE(TRIM(p_contact), '[^0-9]', '', 'g');
    v_student RECORD;
    v_teacher RECORD;
BEGIN
    IF v_code = '' OR v_contact = '' THEN
        RETURN jsonb_build_object('matched', false);
    END IF;

    -- 1. Check Students table
    SELECT id, student_id, full_name, email, phone, profile_id
    INTO v_student
    FROM public.students
    WHERE UPPER(TRIM(student_id)) = v_code
      AND (
          LOWER(TRIM(email)) = v_contact
          OR (
              v_phone_digits <> ''
              AND LENGTH(v_phone_digits) >= 7
              AND REGEXP_REPLACE(COALESCE(phone, ''), '[^0-9]', '', 'g') LIKE '%' || v_phone_digits
          )
      )
    LIMIT 1;

    IF FOUND THEN
        RETURN jsonb_build_object(
            'matched', true,
            'role', 'student',
            'record_id', v_student.id,
            'code', v_student.student_id,
            'full_name', v_student.full_name,
            'email', v_student.email,
            'already_activated', (v_student.profile_id IS NOT NULL)
        );
    END IF;

    -- 2. Check Teachers table
    SELECT id, teacher_id, full_name, email, phone, profile_id
    INTO v_teacher
    FROM public.teachers
    WHERE UPPER(TRIM(teacher_id)) = v_code
      AND (
          LOWER(TRIM(email)) = v_contact
          OR (
              v_phone_digits <> ''
              AND LENGTH(v_phone_digits) >= 7
              AND REGEXP_REPLACE(COALESCE(phone, ''), '[^0-9]', '', 'g') LIKE '%' || v_phone_digits
          )
      )
    LIMIT 1;

    IF FOUND THEN
        RETURN jsonb_build_object(
            'matched', true,
            'role', 'teacher',
            'record_id', v_teacher.id,
            'code', v_teacher.teacher_id,
            'full_name', v_teacher.full_name,
            'email', v_teacher.email,
            'already_activated', (v_teacher.profile_id IS NOT NULL)
        );
    END IF;

    RETURN jsonb_build_object('matched', false);
END;
$$;

GRANT EXECUTE ON FUNCTION public.verify_enrollment(TEXT, TEXT) TO anon, authenticated;
