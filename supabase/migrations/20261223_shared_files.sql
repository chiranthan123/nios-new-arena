-- ==============================================================================
-- LITERATRACK: TEACHER FILE SHARING & NOTES (ANY FILE TYPE)
-- Creates public.shared_files table and Supabase Storage bucket 'study-notes'
-- ==============================================================================

-- 1. SHARED FILES METADATA TABLE
CREATE TABLE IF NOT EXISTS public.shared_files (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title TEXT NOT NULL,
    description TEXT,
    file_name TEXT NOT NULL,
    file_type TEXT NOT NULL DEFAULT 'application/octet-stream',
    file_size BIGINT NOT NULL DEFAULT 0,
    file_url TEXT NOT NULL,
    storage_path TEXT,
    education_levels TEXT[] NOT NULL DEFAULT '{}',
    subject_ids TEXT[] NOT NULL DEFAULT '{}',
    subject_codes TEXT[] NOT NULL DEFAULT '{}',
    subject_names TEXT[] NOT NULL DEFAULT '{}',
    uploaded_by_teacher_id TEXT,
    uploaded_by_name TEXT NOT NULL DEFAULT 'Faculty',
    is_demo BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_shared_files_created_at ON public.shared_files(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_shared_files_is_demo ON public.shared_files(is_demo);

-- 2. ENABLE ROW LEVEL SECURITY
ALTER TABLE public.shared_files ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Authenticated users can view shared files" ON public.shared_files;
CREATE POLICY "Authenticated users can view shared files"
    ON public.shared_files FOR SELECT
    TO authenticated
    USING (true);

DROP POLICY IF EXISTS "Teachers and admins can insert shared files" ON public.shared_files;
CREATE POLICY "Teachers and admins can insert shared files"
    ON public.shared_files FOR INSERT
    TO authenticated
    WITH CHECK (public.get_current_user_role() IN ('teacher', 'admin'));

DROP POLICY IF EXISTS "Teachers and admins can delete shared files" ON public.shared_files;
CREATE POLICY "Teachers and admins can delete shared files"
    ON public.shared_files FOR DELETE
    TO authenticated
    USING (public.get_current_user_role() IN ('teacher', 'admin'));

-- 3. SUPABASE STORAGE BUCKET (ACCEPTS ANY FILE TYPE)
-- allowed_mime_types = NULL allows uploading ANY file type (PDF, DOCX, PPT, ZIP, MP4, images, etc.)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('study-notes', 'study-notes', true, 52428800, NULL)
ON CONFLICT (id) DO UPDATE SET
    public = true,
    file_size_limit = 52428800,
    allowed_mime_types = NULL;

-- 4. STORAGE OBJECT POLICIES FOR 'study-notes'
DROP POLICY IF EXISTS "Anyone can read study-notes files" ON storage.objects;
CREATE POLICY "Anyone can read study-notes files"
    ON storage.objects FOR SELECT
    USING (bucket_id = 'study-notes');

DROP POLICY IF EXISTS "Authenticated users can upload study-notes files" ON storage.objects;
CREATE POLICY "Authenticated users can upload study-notes files"
    ON storage.objects FOR INSERT
    TO authenticated
    WITH CHECK (bucket_id = 'study-notes');

DROP POLICY IF EXISTS "Authenticated users can update study-notes files" ON storage.objects;
CREATE POLICY "Authenticated users can update study-notes files"
    ON storage.objects FOR UPDATE
    TO authenticated
    USING (bucket_id = 'study-notes')
    WITH CHECK (bucket_id = 'study-notes');

DROP POLICY IF EXISTS "Authenticated users can delete study-notes files" ON storage.objects;
CREATE POLICY "Authenticated users can delete study-notes files"
    ON storage.objects FOR DELETE
    TO authenticated
    USING (bucket_id = 'study-notes');
