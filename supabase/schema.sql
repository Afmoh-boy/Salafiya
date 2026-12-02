-- ============================================================================
-- SALAFIYA SCHOOL MANAGEMENT SYSTEM — COMPLETE SUPABASE POSTGRESQL MIGRATION
-- Target Project: bbusggxjbvxfmsldcwno
-- Run this script once in the Supabase Dashboard -> SQL Editor.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ----------------------------------------------------------------------------
-- 1. TIMESTAMP TRIGGER FUNCTION
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- ----------------------------------------------------------------------------
-- 2. CORE RELATIONAL TABLES
-- ----------------------------------------------------------------------------

-- Enrolled Schools (Primary 'salafiya' + Partner Schools)
CREATE TABLE IF NOT EXISTS public.schools (
  id TEXT PRIMARY KEY,
  school_code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  location TEXT NOT NULL DEFAULT 'Ghana',
  contact_phone TEXT NOT NULL DEFAULT '',
  headteacher_name TEXT NOT NULL DEFAULT '',
  admin_passcode TEXT NOT NULL,
  logo_url TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved')),
  is_portal_open BOOLEAN NOT NULL DEFAULT false,
  closed_reason TEXT NOT NULL DEFAULT '',
  approved_at TIMESTAMPTZ NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Seed Primary School record (Admin passcode kept server-side in DB, never exposed publicly)
INSERT INTO public.schools (
  id, school_code, name, location, contact_phone, headteacher_name,
  admin_passcode, logo_url, status, is_portal_open, closed_reason, approved_at
) VALUES (
  'salafiya',
  'SALAFIYA',
  'Salafiya Islamic Basic School',
  'New Suame, Kumasi',
  '',
  '',
  'salafiya',
  'https://i.imgur.com/Hv76Tr7.png',
  'approved',
  true,
  '',
  now()
)
ON CONFLICT (id) DO NOTHING;

-- Supabase Auth User Profiles (Links auth.users to school & role)
CREATE TABLE IF NOT EXISTS public.user_profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('super_admin', 'school_admin', 'staff', 'student')),
  school_id TEXT NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  linked_identifier TEXT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_user_profiles_school_role
  ON public.user_profiles (school_id, role);
CREATE INDEX IF NOT EXISTS idx_user_profiles_identifier
  ON public.user_profiles (school_id, linked_identifier);

-- Academic Subjects
CREATE TABLE IF NOT EXISTS public.subjects (
  school_id TEXT NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  id TEXT NOT NULL,
  name TEXT NOT NULL,
  level TEXT NOT NULL DEFAULT 'All' CHECK (level IN ('KG', 'B1-B3', 'B4-B6', 'B7-B9', 'All')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (school_id, id)
);

CREATE INDEX IF NOT EXISTS idx_subjects_school_level
  ON public.subjects (school_id, level);

-- Students
CREATE TABLE IF NOT EXISTS public.students (
  school_id TEXT NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  admission_number TEXT NOT NULL,
  name TEXT NOT NULL,
  gender TEXT NOT NULL CHECK (gender IN ('Male', 'Female')),
  class_name TEXT NOT NULL,
  phone TEXT NULL,
  demotion_reason TEXT NULL,
  demoted_from_class TEXT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (school_id, admission_number)
);

CREATE INDEX IF NOT EXISTS idx_students_school_class
  ON public.students (school_id, class_name);

-- Staff
CREATE TABLE IF NOT EXISTS public.staff (
  school_id TEXT NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  staff_id TEXT NOT NULL,
  name TEXT NOT NULL,
  class_name TEXT NOT NULL DEFAULT '',
  phone TEXT NULL,
  is_b7_to_b9 BOOLEAN NOT NULL DEFAULT false,
  assigned_subjects JSONB NOT NULL DEFAULT '[]'::jsonb,
  assigned_classes JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_main_class_teacher BOOLEAN NOT NULL DEFAULT false,
  main_classes JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (school_id, staff_id)
);

-- Terminal Assessment Scores
CREATE TABLE IF NOT EXISTS public.scores (
  school_id TEXT NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  student_id TEXT NOT NULL,
  subject_id TEXT NOT NULL,
  class_score NUMERIC(6,2) NOT NULL DEFAULT 0,
  exam_score NUMERIC(6,2) NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (school_id, student_id, subject_id)
);

CREATE INDEX IF NOT EXISTS idx_scores_school_student
  ON public.scores (school_id, student_id);

-- Attendance
CREATE TABLE IF NOT EXISTS public.attendance (
  school_id TEXT NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  student_id TEXT NOT NULL,
  days_present INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (school_id, student_id)
);

-- Student Interests
CREATE TABLE IF NOT EXISTS public.interests (
  school_id TEXT NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  student_id TEXT NOT NULL,
  interest TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (school_id, student_id)
);

-- Teacher Comments
CREATE TABLE IF NOT EXISTS public.comments (
  school_id TEXT NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  student_id TEXT NOT NULL,
  comment TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (school_id, student_id)
);

-- Published Class Results & Terminal Report Cards
CREATE TABLE IF NOT EXISTS public.published_results (
  school_id TEXT NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  class_name TEXT NOT NULL,
  report_cards JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_online BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (school_id, class_name)
);

-- JHS Subject Teacher Submissions
CREATE TABLE IF NOT EXISTS public.jhs_submissions (
  school_id TEXT NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  class_name TEXT NOT NULL,
  subject_id TEXT NOT NULL,
  teacher_id TEXT NOT NULL,
  teacher_name TEXT NOT NULL,
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  scores JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (school_id, class_name, subject_id)
);

-- Level Grading Scales (KG, B1-B6, B7-B8)
CREATE TABLE IF NOT EXISTS public.grading_scales (
  school_id TEXT NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  level TEXT NOT NULL CHECK (level IN ('KG', 'B1-B6', 'B7-B8')),
  id TEXT NOT NULL,
  grade TEXT NOT NULL,
  min_score NUMERIC(6,2) NOT NULL,
  max_score NUMERIC(6,2) NOT NULL,
  remark TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (school_id, level, id)
);

-- Per-School Key-Value Settings
CREATE TABLE IF NOT EXISTS public.school_settings (
  school_id TEXT NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  key TEXT NOT NULL,
  value TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (school_id, key)
);

-- Staff Portal Autosave Drafts
CREATE TABLE IF NOT EXISTS public.staff_drafts (
  school_id TEXT NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  staff_id TEXT NOT NULL,
  data JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (school_id, staff_id)
);

-- BECE Mock Analyzer Subject Assignments
CREATE TABLE IF NOT EXISTS public.mock_assignments (
  school_id TEXT NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  subject_id TEXT NOT NULL,
  subject_name TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('core', 'elective')),
  assigned_staff_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  assigned_staff_names JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (school_id, subject_id)
);

-- BECE Mock Submissions
CREATE TABLE IF NOT EXISTS public.mock_submissions (
  school_id TEXT NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  id TEXT NOT NULL,
  mock_exam_id TEXT NOT NULL,
  mock_exam_name TEXT NOT NULL,
  subject_id TEXT NOT NULL,
  subject_name TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('core', 'elective')),
  teacher_id TEXT NOT NULL,
  teacher_name TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'submitted')),
  submitted_at TIMESTAMPTZ NULL,
  scores JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (school_id, id)
);

CREATE INDEX IF NOT EXISTS idx_mock_submissions_exam
  ON public.mock_submissions (school_id, mock_exam_id);

-- BECE Mock Generated Summaries
CREATE TABLE IF NOT EXISTS public.mock_summaries (
  school_id TEXT NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  id TEXT NOT NULL,
  mock_exam_id TEXT NOT NULL,
  mock_exam_name TEXT NOT NULL,
  generated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  generated_by TEXT NOT NULL,
  total_students INTEGER NOT NULL DEFAULT 0,
  submitted_subjects_count INTEGER NOT NULL DEFAULT 0,
  student_summaries JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (school_id, id)
);

-- Portal Sessions (supports both Auth users and Quick ID/Passcode Portal sessions)
CREATE TABLE IF NOT EXISTS public.portal_sessions (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('student', 'staff', 'admin', 'mock_staff')),
  user_id TEXT NOT NULL,
  user_details JSONB NOT NULL DEFAULT '{}'::jsonb,
  auth_user_id UUID NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (now() + interval '7 days')
);

CREATE INDEX IF NOT EXISTS idx_portal_sessions_expires
  ON public.portal_sessions (expires_at);

-- Attach updated_at triggers
DO $$
DECLARE
  t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'schools', 'user_profiles', 'subjects', 'students', 'staff', 'scores',
    'attendance', 'interests', 'comments', 'published_results', 'jhs_submissions',
    'grading_scales', 'school_settings', 'staff_drafts', 'mock_assignments',
    'mock_submissions', 'mock_summaries'
  ]
  LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_%I_updated_at ON public.%I;', t, t);
    EXECUTE format('CREATE TRIGGER trg_%I_updated_at BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();', t, t);
  END LOOP;
END $$;

-- ----------------------------------------------------------------------------
-- 3. RLS AUTHORIZATION HELPER FUNCTIONS
-- ----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role FROM public.user_profiles WHERE id = auth.uid() LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.current_user_school_id()
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT school_id FROM public.user_profiles WHERE id = auth.uid() LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.current_user_identifier()
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT linked_identifier FROM public.user_profiles WHERE id = auth.uid() LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.is_super_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_profiles
    WHERE id = auth.uid() AND role = 'super_admin'
  );
$$;

CREATE OR REPLACE FUNCTION public.is_school_admin(p_school_id TEXT)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_profiles
    WHERE id = auth.uid()
      AND (role = 'super_admin' OR (role = 'school_admin' AND school_id = p_school_id))
  );
$$;

CREATE OR REPLACE FUNCTION public.is_school_staff(p_school_id TEXT)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_profiles
    WHERE id = auth.uid()
      AND school_id = p_school_id
      AND role IN ('super_admin', 'school_admin', 'staff')
  );
$$;

CREATE OR REPLACE FUNCTION public.is_school_student(p_school_id TEXT)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_profiles
    WHERE id = auth.uid()
      AND school_id = p_school_id
      AND role = 'student'
  );
$$;

-- ----------------------------------------------------------------------------
-- 4. ENABLE ROW LEVEL SECURITY & DEFINE POLICIES ON ALL TABLES
-- ----------------------------------------------------------------------------

ALTER TABLE public.schools ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subjects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.students ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.staff ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.scores ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attendance ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.interests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.published_results ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.jhs_submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.grading_scales ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.school_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.staff_drafts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mock_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mock_submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mock_summaries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.portal_sessions ENABLE ROW LEVEL SECURITY;

-- Schools (Direct SELECT restricted to admins so admin_passcode is never exposed to anon/students/staff)
DROP POLICY IF EXISTS schools_select_admin ON public.schools;
CREATE POLICY schools_select_admin ON public.schools
  FOR SELECT TO authenticated
  USING (public.is_super_admin() OR public.is_school_admin(id));

DROP POLICY IF EXISTS schools_write_super_admin ON public.schools;
CREATE POLICY schools_write_super_admin ON public.schools
  FOR ALL TO authenticated
  USING (public.is_super_admin())
  WITH CHECK (public.is_super_admin());

-- User Profiles
DROP POLICY IF EXISTS profiles_select ON public.user_profiles;
CREATE POLICY profiles_select ON public.user_profiles
  FOR SELECT TO authenticated
  USING (id = auth.uid() OR public.is_super_admin() OR public.is_school_admin(school_id));

DROP POLICY IF EXISTS profiles_manage_admin ON public.user_profiles;
CREATE POLICY profiles_manage_admin ON public.user_profiles
  FOR ALL TO authenticated
  USING (public.is_super_admin() OR public.is_school_admin(school_id))
  WITH CHECK (public.is_super_admin() OR public.is_school_admin(school_id));

-- Subjects
DROP POLICY IF EXISTS subjects_select ON public.subjects;
CREATE POLICY subjects_select ON public.subjects
  FOR SELECT TO authenticated
  USING (public.is_school_admin(school_id) OR public.is_school_staff(school_id) OR public.is_school_student(school_id));

DROP POLICY IF EXISTS subjects_write ON public.subjects;
CREATE POLICY subjects_write ON public.subjects
  FOR ALL TO authenticated
  USING (public.is_school_admin(school_id))
  WITH CHECK (public.is_school_admin(school_id));

-- Students (Students can only read their own record)
DROP POLICY IF EXISTS students_select ON public.students;
CREATE POLICY students_select ON public.students
  FOR SELECT TO authenticated
  USING (
    public.is_school_admin(school_id)
    OR public.is_school_staff(school_id)
    OR (public.is_school_student(school_id) AND UPPER(admission_number) = UPPER(COALESCE(public.current_user_identifier(), '')))
  );

DROP POLICY IF EXISTS students_write ON public.students;
CREATE POLICY students_write ON public.students
  FOR ALL TO authenticated
  USING (public.is_school_admin(school_id))
  WITH CHECK (public.is_school_admin(school_id));

-- Staff
DROP POLICY IF EXISTS staff_select ON public.staff;
CREATE POLICY staff_select ON public.staff
  FOR SELECT TO authenticated
  USING (public.is_school_admin(school_id) OR public.is_school_staff(school_id));

DROP POLICY IF EXISTS staff_write ON public.staff;
CREATE POLICY staff_write ON public.staff
  FOR ALL TO authenticated
  USING (public.is_school_admin(school_id))
  WITH CHECK (public.is_school_admin(school_id));

-- Scores
DROP POLICY IF EXISTS scores_select ON public.scores;
CREATE POLICY scores_select ON public.scores
  FOR SELECT TO authenticated
  USING (public.is_school_admin(school_id) OR public.is_school_staff(school_id));

DROP POLICY IF EXISTS scores_write_staff ON public.scores;
CREATE POLICY scores_write_staff ON public.scores
  FOR INSERT TO authenticated
  WITH CHECK (public.is_school_admin(school_id) OR public.is_school_staff(school_id));

DROP POLICY IF EXISTS scores_update_staff ON public.scores;
CREATE POLICY scores_update_staff ON public.scores
  FOR UPDATE TO authenticated
  USING (public.is_school_admin(school_id) OR public.is_school_staff(school_id))
  WITH CHECK (public.is_school_admin(school_id) OR public.is_school_staff(school_id));

DROP POLICY IF EXISTS scores_delete_admin ON public.scores;
CREATE POLICY scores_delete_admin ON public.scores
  FOR DELETE TO authenticated
  USING (public.is_school_admin(school_id));

-- Attendance, Interests, Comments
DROP POLICY IF EXISTS attendance_select ON public.attendance;
CREATE POLICY attendance_select ON public.attendance
  FOR SELECT TO authenticated
  USING (public.is_school_admin(school_id) OR public.is_school_staff(school_id));
DROP POLICY IF EXISTS attendance_write_staff ON public.attendance;
CREATE POLICY attendance_write_staff ON public.attendance
  FOR INSERT TO authenticated
  WITH CHECK (public.is_school_admin(school_id) OR public.is_school_staff(school_id));
DROP POLICY IF EXISTS attendance_update_staff ON public.attendance;
CREATE POLICY attendance_update_staff ON public.attendance
  FOR UPDATE TO authenticated
  USING (public.is_school_admin(school_id) OR public.is_school_staff(school_id))
  WITH CHECK (public.is_school_admin(school_id) OR public.is_school_staff(school_id));
DROP POLICY IF EXISTS attendance_delete_admin ON public.attendance;
CREATE POLICY attendance_delete_admin ON public.attendance
  FOR DELETE TO authenticated
  USING (public.is_school_admin(school_id));

DROP POLICY IF EXISTS interests_select ON public.interests;
CREATE POLICY interests_select ON public.interests
  FOR SELECT TO authenticated
  USING (public.is_school_admin(school_id) OR public.is_school_staff(school_id));
DROP POLICY IF EXISTS interests_write_staff ON public.interests;
CREATE POLICY interests_write_staff ON public.interests
  FOR INSERT TO authenticated
  WITH CHECK (public.is_school_admin(school_id) OR public.is_school_staff(school_id));
DROP POLICY IF EXISTS interests_update_staff ON public.interests;
CREATE POLICY interests_update_staff ON public.interests
  FOR UPDATE TO authenticated
  USING (public.is_school_admin(school_id) OR public.is_school_staff(school_id))
  WITH CHECK (public.is_school_admin(school_id) OR public.is_school_staff(school_id));
DROP POLICY IF EXISTS interests_delete_admin ON public.interests;
CREATE POLICY interests_delete_admin ON public.interests
  FOR DELETE TO authenticated
  USING (public.is_school_admin(school_id));

DROP POLICY IF EXISTS comments_select ON public.comments;
CREATE POLICY comments_select ON public.comments
  FOR SELECT TO authenticated
  USING (public.is_school_admin(school_id) OR public.is_school_staff(school_id));
DROP POLICY IF EXISTS comments_write_staff ON public.comments;
CREATE POLICY comments_write_staff ON public.comments
  FOR INSERT TO authenticated
  WITH CHECK (public.is_school_admin(school_id) OR public.is_school_staff(school_id));
DROP POLICY IF EXISTS comments_update_staff ON public.comments;
CREATE POLICY comments_update_staff ON public.comments
  FOR UPDATE TO authenticated
  USING (public.is_school_admin(school_id) OR public.is_school_staff(school_id))
  WITH CHECK (public.is_school_admin(school_id) OR public.is_school_staff(school_id));
DROP POLICY IF EXISTS comments_delete_admin ON public.comments;
CREATE POLICY comments_delete_admin ON public.comments
  FOR DELETE TO authenticated
  USING (public.is_school_admin(school_id));

-- Published Results
DROP POLICY IF EXISTS published_select ON public.published_results;
CREATE POLICY published_select ON public.published_results
  FOR SELECT TO authenticated
  USING (
    public.is_school_admin(school_id)
    OR public.is_school_staff(school_id)
    OR (public.is_school_student(school_id) AND is_online = true)
  );
DROP POLICY IF EXISTS published_insert ON public.published_results;
CREATE POLICY published_insert ON public.published_results
  FOR INSERT TO authenticated
  WITH CHECK (public.is_school_admin(school_id) OR public.is_school_staff(school_id));
DROP POLICY IF EXISTS published_update ON public.published_results;
CREATE POLICY published_update ON public.published_results
  FOR UPDATE TO authenticated
  USING (public.is_school_admin(school_id) OR public.is_school_staff(school_id))
  WITH CHECK (public.is_school_admin(school_id) OR public.is_school_staff(school_id));
DROP POLICY IF EXISTS published_delete ON public.published_results;
CREATE POLICY published_delete ON public.published_results
  FOR DELETE TO authenticated
  USING (public.is_school_admin(school_id));

-- JHS Submissions
DROP POLICY IF EXISTS jhs_select ON public.jhs_submissions;
CREATE POLICY jhs_select ON public.jhs_submissions
  FOR SELECT TO authenticated
  USING (public.is_school_admin(school_id) OR public.is_school_staff(school_id));
DROP POLICY IF EXISTS jhs_insert ON public.jhs_submissions;
CREATE POLICY jhs_insert ON public.jhs_submissions
  FOR INSERT TO authenticated
  WITH CHECK (public.is_school_admin(school_id) OR public.is_school_staff(school_id));
DROP POLICY IF EXISTS jhs_update ON public.jhs_submissions;
CREATE POLICY jhs_update ON public.jhs_submissions
  FOR UPDATE TO authenticated
  USING (public.is_school_admin(school_id) OR public.is_school_staff(school_id))
  WITH CHECK (public.is_school_admin(school_id) OR public.is_school_staff(school_id));
DROP POLICY IF EXISTS jhs_delete ON public.jhs_submissions;
CREATE POLICY jhs_delete ON public.jhs_submissions
  FOR DELETE TO authenticated
  USING (public.is_school_admin(school_id));

-- Grading Scales
DROP POLICY IF EXISTS grading_select ON public.grading_scales;
CREATE POLICY grading_select ON public.grading_scales
  FOR SELECT TO authenticated
  USING (public.is_school_admin(school_id) OR public.is_school_staff(school_id) OR public.is_school_student(school_id));
DROP POLICY IF EXISTS grading_write ON public.grading_scales;
CREATE POLICY grading_write ON public.grading_scales
  FOR ALL TO authenticated
  USING (public.is_school_admin(school_id))
  WITH CHECK (public.is_school_admin(school_id));

-- School Settings
DROP POLICY IF EXISTS settings_select ON public.school_settings;
CREATE POLICY settings_select ON public.school_settings
  FOR SELECT TO authenticated
  USING (public.is_school_admin(school_id) OR public.is_school_staff(school_id) OR public.is_school_student(school_id));
DROP POLICY IF EXISTS settings_write_admin ON public.school_settings;
CREATE POLICY settings_write_admin ON public.school_settings
  FOR ALL TO authenticated
  USING (public.is_school_admin(school_id))
  WITH CHECK (public.is_school_admin(school_id));
DROP POLICY IF EXISTS settings_write_staff_progress ON public.school_settings;
CREATE POLICY settings_write_staff_progress ON public.school_settings
  FOR INSERT TO authenticated
  WITH CHECK (
    public.is_school_staff(school_id)
    AND (key LIKE 'completed\_%' OR key LIKE 'workflowStep\_%')
  );
DROP POLICY IF EXISTS settings_update_staff_progress ON public.school_settings;
CREATE POLICY settings_update_staff_progress ON public.school_settings
  FOR UPDATE TO authenticated
  USING (
    public.is_school_staff(school_id)
    AND (key LIKE 'completed\_%' OR key LIKE 'workflowStep\_%')
  )
  WITH CHECK (
    public.is_school_staff(school_id)
    AND (key LIKE 'completed\_%' OR key LIKE 'workflowStep\_%')
  );

-- Staff Drafts
DROP POLICY IF EXISTS staff_drafts_rw ON public.staff_drafts;
CREATE POLICY staff_drafts_rw ON public.staff_drafts
  FOR ALL TO authenticated
  USING (
    public.is_school_admin(school_id)
    OR (public.is_school_staff(school_id) AND UPPER(staff_id) = UPPER(COALESCE(public.current_user_identifier(), '')))
  )
  WITH CHECK (
    public.is_school_admin(school_id)
    OR (public.is_school_staff(school_id) AND UPPER(staff_id) = UPPER(COALESCE(public.current_user_identifier(), '')))
  );

-- Mock Assignments
DROP POLICY IF EXISTS mock_assign_select ON public.mock_assignments;
CREATE POLICY mock_assign_select ON public.mock_assignments
  FOR SELECT TO authenticated
  USING (public.is_school_admin(school_id) OR public.is_school_staff(school_id));
DROP POLICY IF EXISTS mock_assign_write ON public.mock_assignments;
CREATE POLICY mock_assign_write ON public.mock_assignments
  FOR ALL TO authenticated
  USING (public.is_school_admin(school_id))
  WITH CHECK (public.is_school_admin(school_id));

-- Mock Submissions
DROP POLICY IF EXISTS mock_sub_select ON public.mock_submissions;
CREATE POLICY mock_sub_select ON public.mock_submissions
  FOR SELECT TO authenticated
  USING (public.is_school_admin(school_id) OR public.is_school_staff(school_id));
DROP POLICY IF EXISTS mock_sub_insert ON public.mock_submissions;
CREATE POLICY mock_sub_insert ON public.mock_submissions
  FOR INSERT TO authenticated
  WITH CHECK (public.is_school_admin(school_id) OR public.is_school_staff(school_id));
DROP POLICY IF EXISTS mock_sub_update ON public.mock_submissions;
CREATE POLICY mock_sub_update ON public.mock_submissions
  FOR UPDATE TO authenticated
  USING (public.is_school_admin(school_id) OR public.is_school_staff(school_id))
  WITH CHECK (public.is_school_admin(school_id) OR public.is_school_staff(school_id));
DROP POLICY IF EXISTS mock_sub_delete ON public.mock_submissions;
CREATE POLICY mock_sub_delete ON public.mock_submissions
  FOR DELETE TO authenticated
  USING (public.is_school_admin(school_id));

-- Mock Summaries
DROP POLICY IF EXISTS mock_sum_select ON public.mock_summaries;
CREATE POLICY mock_sum_select ON public.mock_summaries
  FOR SELECT TO authenticated
  USING (public.is_school_admin(school_id) OR public.is_school_staff(school_id));
DROP POLICY IF EXISTS mock_sum_write ON public.mock_summaries;
CREATE POLICY mock_sum_write ON public.mock_summaries
  FOR ALL TO authenticated
  USING (public.is_school_admin(school_id))
  WITH CHECK (public.is_school_admin(school_id));

-- Portal Sessions
DROP POLICY IF EXISTS portal_sessions_own ON public.portal_sessions;
CREATE POLICY portal_sessions_own ON public.portal_sessions
  FOR ALL TO authenticated
  USING (auth_user_id = auth.uid() OR public.is_super_admin())
  WITH CHECK (auth_user_id = auth.uid() OR public.is_super_admin());

-- ----------------------------------------------------------------------------
-- 5. STORAGE BUCKET & STORAGE RLS POLICIES (School Crest Uploads)
-- ----------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'school-assets',
  'school-assets',
  true,
  2097152,
  ARRAY['image/png', 'image/jpeg', 'image/webp']
)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS school_assets_public_read ON storage.objects;
CREATE POLICY school_assets_public_read ON storage.objects
  FOR SELECT TO public
  USING (bucket_id = 'school-assets');

DROP POLICY IF EXISTS school_assets_admin_insert ON storage.objects;
CREATE POLICY school_assets_admin_insert ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'school-assets'
    AND EXISTS (
      SELECT 1 FROM public.user_profiles
      WHERE id = auth.uid() AND role IN ('super_admin', 'school_admin')
    )
  );

DROP POLICY IF EXISTS school_assets_admin_update ON storage.objects;
CREATE POLICY school_assets_admin_update ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    bucket_id = 'school-assets'
    AND EXISTS (
      SELECT 1 FROM public.user_profiles
      WHERE id = auth.uid() AND role IN ('super_admin', 'school_admin')
    )
  );

DROP POLICY IF EXISTS school_assets_admin_delete ON storage.objects;
CREATE POLICY school_assets_admin_delete ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'school-assets'
    AND EXISTS (
      SELECT 1 FROM public.user_profiles
      WHERE id = auth.uid() AND role IN ('super_admin', 'school_admin')
    )
  );

-- ----------------------------------------------------------------------------
-- 6. SERVER-SIDE PORTAL & AUTH RPCs (SECURITY DEFINER WITH AUTHORIZATION CHECKS)
-- ----------------------------------------------------------------------------

-- Public safe school directory (excludes admin_passcode)
CREATE OR REPLACE FUNCTION public.rpc_get_public_schools()
RETURNS TABLE (
  id TEXT,
  school_code TEXT,
  name TEXT,
  location TEXT,
  contact_phone TEXT,
  headteacher_name TEXT,
  logo_url TEXT,
  status TEXT,
  is_portal_open BOOLEAN,
  closed_reason TEXT,
  approved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    s.id, s.school_code, s.name, s.location, s.contact_phone,
    s.headteacher_name, s.logo_url, s.status, s.is_portal_open,
    s.closed_reason, s.approved_at, s.created_at, s.updated_at
  FROM public.schools s
  WHERE s.id <> 'salafiya'
  ORDER BY s.name ASC;
$$;

-- Safe homepage check for "Results Live" badge
CREATE OR REPLACE FUNCTION public.rpc_has_published_results(p_school_id TEXT)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.published_results
    WHERE school_id = p_school_id AND is_online = true
  );
$$;

-- Verify admin passcode server-side
CREATE OR REPLACE FUNCTION public.rpc_verify_admin_passcode(
  p_school_id TEXT,
  p_passcode TEXT
)
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_pass TEXT;
  v_input TEXT := TRIM(COALESCE(p_passcode, ''));
BEGIN
  IF v_input = '' THEN RETURN false; END IF;
  SELECT admin_passcode INTO v_pass FROM public.schools WHERE id = p_school_id;
  IF v_pass IS NULL THEN RETURN false; END IF;
  IF p_school_id = 'salafiya' THEN
    RETURN LOWER(v_input) = LOWER(v_pass);
  END IF;
  RETURN v_input = v_pass;
END;
$$;

-- Register / link Supabase Auth user profile securely
CREATE OR REPLACE FUNCTION public.rpc_register_user_profile(
  p_school_id TEXT,
  p_role TEXT,
  p_full_name TEXT,
  p_identifier TEXT DEFAULT NULL,
  p_passcode TEXT DEFAULT NULL
)
RETURNS public.user_profiles
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_email TEXT;
  v_school public.schools%ROWTYPE;
  v_final_role TEXT;
  v_clean_ident TEXT := UPPER(TRIM(COALESCE(p_identifier, '')));
  v_profile public.user_profiles%ROWTYPE;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT email INTO v_email FROM auth.users WHERE id = v_uid;
  SELECT * INTO v_school FROM public.schools WHERE id = p_school_id;
  IF v_school.id IS NULL THEN
    RAISE EXCEPTION 'School not found';
  END IF;

  IF p_school_id <> 'salafiya' AND (v_school.status <> 'approved' OR v_school.is_portal_open = false) THEN
    RAISE EXCEPTION 'This school portal is currently closed or pending approval';
  END IF;

  IF p_role = 'admin' THEN
    IF NOT public.rpc_verify_admin_passcode(p_school_id, p_passcode) THEN
      RAISE EXCEPTION 'Invalid school administrator passcode';
    END IF;
    v_final_role := CASE WHEN p_school_id = 'salafiya' THEN 'super_admin' ELSE 'school_admin' END;
    v_clean_ident := 'ADMIN';
  ELSIF p_role = 'staff' THEN
    IF v_clean_ident = '' OR NOT EXISTS (
      SELECT 1 FROM public.staff WHERE school_id = p_school_id AND UPPER(staff_id) = v_clean_ident
    ) THEN
      RAISE EXCEPTION 'Staff ID "%" is not registered for this school', v_clean_ident;
    END IF;
    v_final_role := 'staff';
  ELSIF p_role = 'student' THEN
    IF v_clean_ident = '' OR NOT EXISTS (
      SELECT 1 FROM public.students WHERE school_id = p_school_id AND UPPER(admission_number) = v_clean_ident
    ) THEN
      RAISE EXCEPTION 'Admission Number "%" is not registered for this school', v_clean_ident;
    END IF;
    v_final_role := 'student';
  ELSE
    RAISE EXCEPTION 'Invalid role';
  END IF;

  INSERT INTO public.user_profiles (id, email, full_name, role, school_id, linked_identifier)
  VALUES (v_uid, COALESCE(v_email, ''), COALESCE(NULLIF(TRIM(p_full_name), ''), v_clean_ident), v_final_role, p_school_id, v_clean_ident)
  ON CONFLICT (id) DO UPDATE SET
    email = EXCLUDED.email,
    full_name = EXCLUDED.full_name,
    role = EXCLUDED.role,
    school_id = EXCLUDED.school_id,
    linked_identifier = EXCLUDED.linked_identifier,
    updated_at = now()
  RETURNING * INTO v_profile;

  RETURN v_profile;
END;
$$;

-- Quick ID / Passcode Portal Login (verifies school gate & records portal_sessions)
CREATE OR REPLACE FUNCTION public.rpc_portal_login(
  p_school_id TEXT,
  p_role TEXT,
  p_identifier TEXT DEFAULT NULL,
  p_passcode TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_school public.schools%ROWTYPE;
  v_student public.students%ROWTYPE;
  v_staff public.staff%ROWTYPE;
  v_session_id TEXT;
  v_user_id TEXT;
  v_user_details JSONB;
  v_clean_ident TEXT := UPPER(TRIM(COALESCE(p_identifier, '')));
BEGIN
  SELECT * INTO v_school FROM public.schools WHERE id = p_school_id;
  IF v_school.id IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'School not found');
  END IF;

  IF p_school_id <> 'salafiya' AND (v_school.status <> 'approved' OR v_school.is_portal_open = false) THEN
    RETURN jsonb_build_object('ok', false, 'error', 'This school portal is currently closed or pending approval.');
  END IF;

  IF p_role = 'admin' THEN
    IF NOT public.rpc_verify_admin_passcode(p_school_id, p_passcode) THEN
      RETURN jsonb_build_object('ok', false, 'error', CASE WHEN p_school_id = 'salafiya' THEN 'Incorrect password.' ELSE 'Incorrect school administrator passcode.' END);
    END IF;
    v_user_id := 'admin';
    v_user_details := jsonb_build_object('username', 'admin', 'schoolId', p_school_id);
  ELSIF p_role IN ('staff', 'mock_staff') THEN
    SELECT * INTO v_staff FROM public.staff
    WHERE school_id = p_school_id AND UPPER(staff_id) = v_clean_ident LIMIT 1;
    IF v_staff.staff_id IS NULL THEN
      RETURN jsonb_build_object('ok', false, 'error', format('Staff ID "%s" is not registered for %s.', v_clean_ident, v_school.name));
    END IF;
    v_user_id := v_staff.staff_id;
    v_user_details := jsonb_build_object(
      'staffId', v_staff.staff_id,
      'name', v_staff.name,
      'className', v_staff.class_name,
      'phone', v_staff.phone,
      'isB7ToB9', v_staff.is_b7_to_b9,
      'assignedSubjects', v_staff.assigned_subjects,
      'assignedClasses', v_staff.assigned_classes,
      'isMainClassTeacher', v_staff.is_main_class_teacher,
      'mainClasses', v_staff.main_classes
    );
  ELSIF p_role = 'student' THEN
    SELECT * INTO v_student FROM public.students
    WHERE school_id = p_school_id AND UPPER(admission_number) = v_clean_ident LIMIT 1;
    IF v_student.admission_number IS NULL THEN
      RETURN jsonb_build_object('ok', false, 'error', format('Admission Number "%s" not found for %s.', v_clean_ident, v_school.name));
    END IF;
    v_user_id := v_student.admission_number;
    v_user_details := jsonb_build_object(
      'admissionNumber', v_student.admission_number,
      'name', v_student.name,
      'gender', v_student.gender,
      'className', v_student.class_name,
      'phone', v_student.phone,
      'demotionReason', v_student.demotion_reason,
      'demotedFromClass', v_student.demoted_from_class
    );
  ELSE
    RETURN jsonb_build_object('ok', false, 'error', 'Invalid portal role');
  END IF;

  v_session_id := 'sess_' || replace(gen_random_uuid()::text, '-', '');
  INSERT INTO public.portal_sessions (id, school_id, role, user_id, user_details, auth_user_id)
  VALUES (v_session_id, p_school_id, p_role, v_user_id, v_user_details, auth.uid());

  RETURN jsonb_build_object(
    'ok', true,
    'session_id', v_session_id,
    'role', p_role,
    'school_id', p_school_id,
    'user_details', v_user_details
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.rpc_get_portal_session(p_session_id TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_sess public.portal_sessions%ROWTYPE;
BEGIN
  IF p_session_id IS NULL OR TRIM(p_session_id) = '' THEN
    RETURN NULL;
  END IF;
  SELECT * INTO v_sess FROM public.portal_sessions
  WHERE id = p_session_id AND expires_at > now() LIMIT 1;
  IF v_sess.id IS NULL THEN
    RETURN NULL;
  END IF;
  RETURN jsonb_build_object(
    'id', v_sess.id,
    'role', v_sess.role,
    'schoolId', v_sess.school_id,
    'userId', v_sess.user_id,
    'userDetails', v_sess.user_details
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.rpc_delete_portal_session(p_session_id TEXT)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  DELETE FROM public.portal_sessions WHERE id = p_session_id;
END;
$$;

-- Internal authorization resolver (checks either auth.uid() profile OR active portal_session)
CREATE OR REPLACE FUNCTION public._resolve_caller_access(
  p_school_id TEXT,
  p_session_id TEXT DEFAULT NULL
)
RETURNS TABLE (authorized BOOLEAN, role TEXT, identifier TEXT)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_prof public.user_profiles%ROWTYPE;
  v_sess public.portal_sessions%ROWTYPE;
BEGIN
  IF auth.uid() IS NOT NULL THEN
    SELECT * INTO v_prof FROM public.user_profiles WHERE id = auth.uid() LIMIT 1;
    IF v_prof.id IS NOT NULL THEN
      IF v_prof.role = 'super_admin' THEN
        RETURN QUERY SELECT true, 'admin'::text, 'ADMIN'::text;
        RETURN;
      ELSIF v_prof.school_id = p_school_id THEN
        RETURN QUERY SELECT
          true,
          CASE WHEN v_prof.role = 'school_admin' THEN 'admin' ELSE v_prof.role END,
          COALESCE(v_prof.linked_identifier, '');
        RETURN;
      END IF;
    END IF;
  END IF;

  IF p_session_id IS NOT NULL AND TRIM(p_session_id) <> '' THEN
    SELECT * INTO v_sess FROM public.portal_sessions
    WHERE id = p_session_id AND expires_at > now() LIMIT 1;
    IF v_sess.id IS NOT NULL THEN
      IF v_sess.role = 'admin' AND v_sess.school_id = 'salafiya' THEN
        RETURN QUERY SELECT true, 'admin'::text, 'ADMIN'::text;
        RETURN;
      ELSIF v_sess.school_id = p_school_id THEN
        RETURN QUERY SELECT true, v_sess.role, v_sess.user_id;
        RETURN;
      END IF;
    END IF;
  END IF;

  RETURN QUERY SELECT false, NULL::text, NULL::text;
END;
$$;

-- Load scoped school dataset for active portal session
CREATE OR REPLACE FUNCTION public.rpc_load_school_bundle(
  p_school_id TEXT,
  p_session_id TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_auth RECORD;
  v_is_staff_or_admin BOOLEAN := false;
BEGIN
  SELECT * INTO v_auth FROM public._resolve_caller_access(p_school_id, p_session_id);
  IF NOT COALESCE(v_auth.authorized, false) THEN
    -- Unauthenticated homepage only gets safe settings & published flag
    RETURN jsonb_build_object(
      'authorized', false,
      'has_published_results', public.rpc_has_published_results(p_school_id)
    );
  END IF;

  v_is_staff_or_admin := v_auth.role IN ('admin', 'staff', 'mock_staff');

  RETURN jsonb_build_object(
    'authorized', true,
    'role', v_auth.role,
    'subjects', COALESCE((
      SELECT jsonb_agg(jsonb_build_object('id', id, 'name', name, 'level', level))
      FROM public.subjects WHERE school_id = p_school_id
    ), '[]'::jsonb),
    'students', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'admissionNumber', admission_number,
        'name', name,
        'gender', gender,
        'className', class_name,
        'phone', phone,
        'demotionReason', demotion_reason,
        'demotedFromClass', demoted_from_class
      ))
      FROM public.students
      WHERE school_id = p_school_id
        AND (v_is_staff_or_admin OR UPPER(admission_number) = UPPER(COALESCE(v_auth.identifier, '')))
    ), '[]'::jsonb),
    'staff', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'staffId', staff_id,
        'name', name,
        'className', class_name,
        'phone', CASE WHEN v_is_staff_or_admin THEN phone ELSE NULL END,
        'isB7ToB9', is_b7_to_b9,
        'assignedSubjects', assigned_subjects,
        'assignedClasses', assigned_classes,
        'isMainClassTeacher', is_main_class_teacher,
        'mainClasses', main_classes
      ))
      FROM public.staff WHERE school_id = p_school_id
    ), '[]'::jsonb),
    'scores', CASE WHEN v_is_staff_or_admin THEN COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'studentId', student_id,
        'subjectId', subject_id,
        'classScore', class_score,
        'examScore', exam_score
      ))
      FROM public.scores WHERE school_id = p_school_id
    ), '[]'::jsonb) ELSE '[]'::jsonb END,
    'attendance', CASE WHEN v_is_staff_or_admin THEN COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'studentId', student_id,
        'daysPresent', days_present
      ))
      FROM public.attendance WHERE school_id = p_school_id
    ), '[]'::jsonb) ELSE '[]'::jsonb END,
    'interests', CASE WHEN v_is_staff_or_admin THEN COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'studentId', student_id,
        'interest', interest
      ))
      FROM public.interests WHERE school_id = p_school_id
    ), '[]'::jsonb) ELSE '[]'::jsonb END,
    'comments', CASE WHEN v_is_staff_or_admin THEN COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'studentId', student_id,
        'comment', comment
      ))
      FROM public.comments WHERE school_id = p_school_id
    ), '[]'::jsonb) ELSE '[]'::jsonb END,
    'published_results', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'className', class_name,
        'reportCards', CASE
          WHEN v_is_staff_or_admin THEN report_cards
          ELSE COALESCE((
            SELECT jsonb_agg(rc)
            FROM jsonb_array_elements(report_cards) rc
            WHERE UPPER(rc->>'admissionNumber') = UPPER(COALESCE(v_auth.identifier, ''))
          ), '[]'::jsonb)
        END,
        'isOnline', is_online
      ))
      FROM public.published_results
      WHERE school_id = p_school_id
        AND (v_is_staff_or_admin OR is_online = true)
    ), '[]'::jsonb),
    'jhs_submissions', CASE WHEN v_is_staff_or_admin THEN COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'className', class_name,
        'subjectId', subject_id,
        'teacherId', teacher_id,
        'teacherName', teacher_name,
        'submittedAt', submitted_at,
        'scores', scores
      ))
      FROM public.jhs_submissions WHERE school_id = p_school_id
    ), '[]'::jsonb) ELSE '[]'::jsonb END,
    'grading_scales', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'level', level,
        'id', id,
        'grade', grade,
        'minScore', min_score,
        'maxScore', max_score,
        'remark', remark
      ))
      FROM public.grading_scales WHERE school_id = p_school_id
    ), '[]'::jsonb),
    'settings', COALESCE((
      SELECT jsonb_object_agg(key, value)
      FROM public.school_settings WHERE school_id = p_school_id
    ), '{}'::jsonb),
    'mock_assignments', CASE WHEN v_is_staff_or_admin THEN COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'subjectId', subject_id,
        'subjectName', subject_name,
        'category', category,
        'assignedStaffIds', assigned_staff_ids,
        'assignedStaffNames', assigned_staff_names,
        'updatedAt', updated_at
      ))
      FROM public.mock_assignments WHERE school_id = p_school_id
    ), '[]'::jsonb) ELSE '[]'::jsonb END,
    'mock_submissions', CASE WHEN v_is_staff_or_admin THEN COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'id', id,
        'mockExamId', mock_exam_id,
        'mockExamName', mock_exam_name,
        'subjectId', subject_id,
        'subjectName', subject_name,
        'category', category,
        'teacherId', teacher_id,
        'teacherName', teacher_name,
        'status', status,
        'updatedAt', updated_at,
        'submittedAt', submitted_at,
        'scores', scores
      ))
      FROM public.mock_submissions WHERE school_id = p_school_id
    ), '[]'::jsonb) ELSE '[]'::jsonb END,
    'mock_summaries', CASE WHEN v_is_staff_or_admin THEN COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'id', id,
        'mockExamId', mock_exam_id,
        'mockExamName', mock_exam_name,
        'generatedAt', generated_at,
        'generatedBy', generated_by,
        'totalStudents', total_students,
        'submittedSubjectsCount', submitted_subjects_count,
        'studentSummaries', student_summaries
      ))
      FROM public.mock_summaries WHERE school_id = p_school_id
    ), '[]'::jsonb) ELSE '[]'::jsonb END
  );
END;
$$;

-- Staff Draft Get/Save
CREATE OR REPLACE FUNCTION public.rpc_get_staff_draft(
  p_school_id TEXT,
  p_staff_id TEXT,
  p_session_id TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_auth RECORD;
  v_data JSONB;
BEGIN
  SELECT * INTO v_auth FROM public._resolve_caller_access(p_school_id, p_session_id);
  IF NOT COALESCE(v_auth.authorized, false) OR v_auth.role NOT IN ('admin', 'staff', 'mock_staff') THEN
    RETURN '{}'::jsonb;
  END IF;
  SELECT data INTO v_data FROM public.staff_drafts
  WHERE school_id = p_school_id AND UPPER(staff_id) = UPPER(p_staff_id) LIMIT 1;
  RETURN COALESCE(v_data, '{}'::jsonb);
END;
$$;

CREATE OR REPLACE FUNCTION public.rpc_save_staff_draft(
  p_school_id TEXT,
  p_staff_id TEXT,
  p_data JSONB,
  p_session_id TEXT DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_auth RECORD;
BEGIN
  SELECT * INTO v_auth FROM public._resolve_caller_access(p_school_id, p_session_id);
  IF NOT COALESCE(v_auth.authorized, false) OR v_auth.role NOT IN ('admin', 'staff', 'mock_staff') THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  INSERT INTO public.staff_drafts (school_id, staff_id, data)
  VALUES (p_school_id, UPPER(TRIM(p_staff_id)), COALESCE(p_data, '{}'::jsonb))
  ON CONFLICT (school_id, staff_id) DO UPDATE SET
    data = public.staff_drafts.data || COALESCE(p_data, '{}'::jsonb),
    updated_at = now();
END;
$$;

-- Super-admin list of enrolled schools (including passcodes for SchoolEnrollmentAdmin)
CREATE OR REPLACE FUNCTION public.rpc_list_schools_admin(p_session_id TEXT DEFAULT NULL)
RETURNS SETOF public.schools
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_auth RECORD;
BEGIN
  SELECT * INTO v_auth FROM public._resolve_caller_access('salafiya', p_session_id);
  IF NOT COALESCE(v_auth.authorized, false) OR v_auth.role <> 'admin' THEN
    RAISE EXCEPTION 'Super administrator access required';
  END IF;
  RETURN QUERY SELECT * FROM public.schools WHERE id <> 'salafiya' ORDER BY name ASC;
END;
$$;

-- Authorized Upsert RPC (strictly typed per table, zero dynamic SQL)
CREATE OR REPLACE FUNCTION public.rpc_upsert_school_data(
  p_school_id TEXT,
  p_table TEXT,
  p_rows JSONB,
  p_session_id TEXT DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_auth RECORD;
  v_item JSONB;
BEGIN
  IF p_table = 'schools' THEN
    SELECT * INTO v_auth FROM public._resolve_caller_access('salafiya', p_session_id);
    IF NOT COALESCE(v_auth.authorized, false) OR v_auth.role <> 'admin' THEN
      RAISE EXCEPTION 'Super administrator access required to manage schools';
    END IF;
    FOR v_item IN SELECT * FROM jsonb_array_elements(COALESCE(p_rows, '[]'::jsonb)) LOOP
      INSERT INTO public.schools (
        id, school_code, name, location, contact_phone, headteacher_name,
        admin_passcode, logo_url, status, is_portal_open, closed_reason, approved_at
      ) VALUES (
        v_item->>'id',
        v_item->>'schoolCode',
        v_item->>'name',
        COALESCE(v_item->>'location', 'Ghana'),
        COALESCE(v_item->>'contactPhone', ''),
        COALESCE(v_item->>'headteacherName', ''),
        v_item->>'adminPasscode',
        COALESCE(v_item->>'logoUrl', ''),
        COALESCE(v_item->>'status', 'pending'),
        COALESCE((v_item->>'isPortalOpen')::boolean, false),
        COALESCE(v_item->>'closedReason', ''),
        NULLIF(v_item->>'approvedAt', '')::timestamptz
      )
      ON CONFLICT (id) DO UPDATE SET
        school_code = EXCLUDED.school_code,
        name = EXCLUDED.name,
        location = EXCLUDED.location,
        contact_phone = EXCLUDED.contact_phone,
        headteacher_name = EXCLUDED.headteacher_name,
        admin_passcode = EXCLUDED.admin_passcode,
        logo_url = EXCLUDED.logo_url,
        status = EXCLUDED.status,
        is_portal_open = EXCLUDED.is_portal_open,
        closed_reason = EXCLUDED.closed_reason,
        approved_at = EXCLUDED.approved_at,
        updated_at = now();
    END LOOP;
    RETURN;
  END IF;

  SELECT * INTO v_auth FROM public._resolve_caller_access(p_school_id, p_session_id);
  IF NOT COALESCE(v_auth.authorized, false) THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  -- Admin-only tables
  IF p_table IN ('subjects', 'students', 'staff', 'grading_scales', 'mock_assignments', 'mock_summaries') THEN
    IF v_auth.role <> 'admin' THEN
      RAISE EXCEPTION 'Administrator authorization required for %', p_table;
    END IF;
  ELSIF p_table IN ('scores', 'attendance', 'interests', 'comments', 'published_results', 'jhs_submissions', 'mock_submissions', 'school_settings') THEN
    IF v_auth.role NOT IN ('admin', 'staff', 'mock_staff') THEN
      RAISE EXCEPTION 'Staff or Administrator authorization required for %', p_table;
    END IF;
  ELSE
    RAISE EXCEPTION 'Unsupported table: %', p_table;
  END IF;

  IF p_table = 'subjects' THEN
    FOR v_item IN SELECT * FROM jsonb_array_elements(p_rows) LOOP
      INSERT INTO public.subjects (school_id, id, name, level)
      VALUES (p_school_id, v_item->>'id', v_item->>'name', COALESCE(v_item->>'level', 'All'))
      ON CONFLICT (school_id, id) DO UPDATE SET name = EXCLUDED.name, level = EXCLUDED.level, updated_at = now();
    END LOOP;
  ELSIF p_table = 'students' THEN
    FOR v_item IN SELECT * FROM jsonb_array_elements(p_rows) LOOP
      INSERT INTO public.students (school_id, admission_number, name, gender, class_name, phone, demotion_reason, demoted_from_class)
      VALUES (
        p_school_id, v_item->>'admissionNumber', v_item->>'name', v_item->>'gender',
        v_item->>'className', NULLIF(v_item->>'phone', ''),
        NULLIF(v_item->>'demotionReason', ''), NULLIF(v_item->>'demotedFromClass', '')
      )
      ON CONFLICT (school_id, admission_number) DO UPDATE SET
        name = EXCLUDED.name, gender = EXCLUDED.gender, class_name = EXCLUDED.class_name,
        phone = EXCLUDED.phone, demotion_reason = EXCLUDED.demotion_reason,
        demoted_from_class = EXCLUDED.demoted_from_class, updated_at = now();
    END LOOP;
  ELSIF p_table = 'staff' THEN
    FOR v_item IN SELECT * FROM jsonb_array_elements(p_rows) LOOP
      INSERT INTO public.staff (
        school_id, staff_id, name, class_name, phone, is_b7_to_b9,
        assigned_subjects, assigned_classes, is_main_class_teacher, main_classes
      ) VALUES (
        p_school_id, v_item->>'staffId', v_item->>'name', COALESCE(v_item->>'className', ''),
        NULLIF(v_item->>'phone', ''), COALESCE((v_item->>'isB7ToB9')::boolean, false),
        COALESCE(v_item->'assignedSubjects', '[]'::jsonb), COALESCE(v_item->'assignedClasses', '[]'::jsonb),
        COALESCE((v_item->>'isMainClassTeacher')::boolean, false), COALESCE(v_item->'mainClasses', '[]'::jsonb)
      )
      ON CONFLICT (school_id, staff_id) DO UPDATE SET
        name = EXCLUDED.name, class_name = EXCLUDED.class_name, phone = EXCLUDED.phone,
        is_b7_to_b9 = EXCLUDED.is_b7_to_b9, assigned_subjects = EXCLUDED.assigned_subjects,
        assigned_classes = EXCLUDED.assigned_classes, is_main_class_teacher = EXCLUDED.is_main_class_teacher,
        main_classes = EXCLUDED.main_classes, updated_at = now();
    END LOOP;
  ELSIF p_table = 'scores' THEN
    FOR v_item IN SELECT * FROM jsonb_array_elements(p_rows) LOOP
      INSERT INTO public.scores (school_id, student_id, subject_id, class_score, exam_score)
      VALUES (
        p_school_id, v_item->>'studentId', v_item->>'subjectId',
        COALESCE((v_item->>'classScore')::numeric, 0), COALESCE((v_item->>'examScore')::numeric, 0)
      )
      ON CONFLICT (school_id, student_id, subject_id) DO UPDATE SET
        class_score = EXCLUDED.class_score, exam_score = EXCLUDED.exam_score, updated_at = now();
    END LOOP;
  ELSIF p_table = 'attendance' THEN
    FOR v_item IN SELECT * FROM jsonb_array_elements(p_rows) LOOP
      INSERT INTO public.attendance (school_id, student_id, days_present)
      VALUES (p_school_id, v_item->>'studentId', COALESCE((v_item->>'daysPresent')::integer, 0))
      ON CONFLICT (school_id, student_id) DO UPDATE SET days_present = EXCLUDED.days_present, updated_at = now();
    END LOOP;
  ELSIF p_table = 'interests' THEN
    FOR v_item IN SELECT * FROM jsonb_array_elements(p_rows) LOOP
      INSERT INTO public.interests (school_id, student_id, interest)
      VALUES (p_school_id, v_item->>'studentId', COALESCE(v_item->>'interest', ''))
      ON CONFLICT (school_id, student_id) DO UPDATE SET interest = EXCLUDED.interest, updated_at = now();
    END LOOP;
  ELSIF p_table = 'comments' THEN
    FOR v_item IN SELECT * FROM jsonb_array_elements(p_rows) LOOP
      INSERT INTO public.comments (school_id, student_id, comment)
      VALUES (p_school_id, v_item->>'studentId', COALESCE(v_item->>'comment', ''))
      ON CONFLICT (school_id, student_id) DO UPDATE SET comment = EXCLUDED.comment, updated_at = now();
    END LOOP;
  ELSIF p_table = 'published_results' THEN
    FOR v_item IN SELECT * FROM jsonb_array_elements(p_rows) LOOP
      INSERT INTO public.published_results (school_id, class_name, report_cards, is_online)
      VALUES (
        p_school_id, v_item->>'className',
        COALESCE(v_item->'reportCards', '[]'::jsonb), COALESCE((v_item->>'isOnline')::boolean, false)
      )
      ON CONFLICT (school_id, class_name) DO UPDATE SET
        report_cards = EXCLUDED.report_cards, is_online = EXCLUDED.is_online, updated_at = now();
    END LOOP;
  ELSIF p_table = 'jhs_submissions' THEN
    FOR v_item IN SELECT * FROM jsonb_array_elements(p_rows) LOOP
      INSERT INTO public.jhs_submissions (school_id, class_name, subject_id, teacher_id, teacher_name, submitted_at, scores)
      VALUES (
        p_school_id, v_item->>'className', v_item->>'subjectId',
        v_item->>'teacherId', v_item->>'teacherName',
        COALESCE(NULLIF(v_item->>'submittedAt', '')::timestamptz, now()),
        COALESCE(v_item->'scores', '[]'::jsonb)
      )
      ON CONFLICT (school_id, class_name, subject_id) DO UPDATE SET
        teacher_id = EXCLUDED.teacher_id, teacher_name = EXCLUDED.teacher_name,
        submitted_at = EXCLUDED.submitted_at, scores = EXCLUDED.scores, updated_at = now();
    END LOOP;
  ELSIF p_table = 'grading_scales' THEN
    FOR v_item IN SELECT * FROM jsonb_array_elements(p_rows) LOOP
      INSERT INTO public.grading_scales (school_id, level, id, grade, min_score, max_score, remark)
      VALUES (
        p_school_id, v_item->>'level', v_item->>'id', v_item->>'grade',
        (v_item->>'minScore')::numeric, (v_item->>'maxScore')::numeric, COALESCE(v_item->>'remark', '')
      )
      ON CONFLICT (school_id, level, id) DO UPDATE SET
        grade = EXCLUDED.grade, min_score = EXCLUDED.min_score, max_score = EXCLUDED.max_score,
        remark = EXCLUDED.remark, updated_at = now();
    END LOOP;
  ELSIF p_table = 'school_settings' THEN
    FOR v_item IN SELECT * FROM jsonb_array_elements(p_rows) LOOP
      IF v_auth.role <> 'admin' AND NOT (
        (v_item->>'key') LIKE 'completed\_%' OR (v_item->>'key') LIKE 'workflowStep\_%'
      ) THEN
        RAISE EXCEPTION 'Administrator authorization required to update setting %', v_item->>'key';
      END IF;
      INSERT INTO public.school_settings (school_id, key, value)
      VALUES (p_school_id, v_item->>'key', COALESCE(v_item->>'value', ''))
      ON CONFLICT (school_id, key) DO UPDATE SET value = EXCLUDED.value, updated_at = now();
    END LOOP;
  ELSIF p_table = 'mock_assignments' THEN
    FOR v_item IN SELECT * FROM jsonb_array_elements(p_rows) LOOP
      INSERT INTO public.mock_assignments (school_id, subject_id, subject_name, category, assigned_staff_ids, assigned_staff_names)
      VALUES (
        p_school_id, v_item->>'subjectId', v_item->>'subjectName', v_item->>'category',
        COALESCE(v_item->'assignedStaffIds', '[]'::jsonb), COALESCE(v_item->'assignedStaffNames', '[]'::jsonb)
      )
      ON CONFLICT (school_id, subject_id) DO UPDATE SET
        subject_name = EXCLUDED.subject_name, category = EXCLUDED.category,
        assigned_staff_ids = EXCLUDED.assigned_staff_ids, assigned_staff_names = EXCLUDED.assigned_staff_names,
        updated_at = now();
    END LOOP;
  ELSIF p_table = 'mock_submissions' THEN
    FOR v_item IN SELECT * FROM jsonb_array_elements(p_rows) LOOP
      INSERT INTO public.mock_submissions (
        school_id, id, mock_exam_id, mock_exam_name, subject_id, subject_name,
        category, teacher_id, teacher_name, status, submitted_at, scores
      ) VALUES (
        p_school_id, v_item->>'id', v_item->>'mockExamId', v_item->>'mockExamName',
        v_item->>'subjectId', v_item->>'subjectName', v_item->>'category',
        v_item->>'teacherId', v_item->>'teacherName', COALESCE(v_item->>'status', 'draft'),
        NULLIF(v_item->>'submittedAt', '')::timestamptz, COALESCE(v_item->'scores', '[]'::jsonb)
      )
      ON CONFLICT (school_id, id) DO UPDATE SET
        mock_exam_name = EXCLUDED.mock_exam_name, teacher_id = EXCLUDED.teacher_id,
        teacher_name = EXCLUDED.teacher_name, status = EXCLUDED.status,
        submitted_at = EXCLUDED.submitted_at, scores = EXCLUDED.scores, updated_at = now();
    END LOOP;
  ELSIF p_table = 'mock_summaries' THEN
    FOR v_item IN SELECT * FROM jsonb_array_elements(p_rows) LOOP
      INSERT INTO public.mock_summaries (
        school_id, id, mock_exam_id, mock_exam_name, generated_at, generated_by,
        total_students, submitted_subjects_count, student_summaries
      ) VALUES (
        p_school_id, v_item->>'id', v_item->>'mockExamId', v_item->>'mockExamName',
        COALESCE(NULLIF(v_item->>'generatedAt', '')::timestamptz, now()),
        COALESCE(v_item->>'generatedBy', 'Administrator'),
        COALESCE((v_item->>'totalStudents')::integer, 0),
        COALESCE((v_item->>'submittedSubjectsCount')::integer, 0),
        COALESCE(v_item->'studentSummaries', '[]'::jsonb)
      )
      ON CONFLICT (school_id, id) DO UPDATE SET
        mock_exam_name = EXCLUDED.mock_exam_name, generated_at = EXCLUDED.generated_at,
        generated_by = EXCLUDED.generated_by, total_students = EXCLUDED.total_students,
        submitted_subjects_count = EXCLUDED.submitted_subjects_count,
        student_summaries = EXCLUDED.student_summaries, updated_at = now();
    END LOOP;
  END IF;
END;
$$;

-- Atomic Grading Scale Replace per Level (supports add, edit, delete, and BECE reset)
CREATE OR REPLACE FUNCTION public.rpc_replace_grading_scales(
  p_school_id TEXT,
  p_level TEXT,
  p_rows JSONB,
  p_session_id TEXT DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_auth RECORD;
  v_item JSONB;
BEGIN
  IF p_level NOT IN ('KG', 'B1-B6', 'B7-B8') THEN
    RAISE EXCEPTION 'Invalid grading level: %', p_level;
  END IF;

  SELECT * INTO v_auth FROM public._resolve_caller_access(p_school_id, p_session_id);
  IF NOT COALESCE(v_auth.authorized, false) OR v_auth.role <> 'admin' THEN
    RAISE EXCEPTION 'Administrator authorization required for grading_scales';
  END IF;

  DELETE FROM public.grading_scales
  WHERE school_id = p_school_id AND level = p_level;

  FOR v_item IN SELECT * FROM jsonb_array_elements(COALESCE(p_rows, '[]'::jsonb)) LOOP
    INSERT INTO public.grading_scales (school_id, level, id, grade, min_score, max_score, remark)
    VALUES (
      p_school_id,
      p_level,
      v_item->>'id',
      v_item->>'grade',
      (v_item->>'minScore')::numeric,
      (v_item->>'maxScore')::numeric,
      COALESCE(v_item->>'remark', '')
    );
  END LOOP;
END;
$$;

-- Authorized Single-Record Delete RPC
CREATE OR REPLACE FUNCTION public.rpc_delete_school_record(
  p_school_id TEXT,
  p_table TEXT,
  p_key TEXT,
  p_session_id TEXT DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_auth RECORD;
BEGIN
  IF p_table = 'schools' THEN
    SELECT * INTO v_auth FROM public._resolve_caller_access('salafiya', p_session_id);
    IF NOT COALESCE(v_auth.authorized, false) OR v_auth.role <> 'admin' THEN
      RAISE EXCEPTION 'Super administrator access required';
    END IF;
    IF p_key = 'salafiya' THEN
      RAISE EXCEPTION 'Cannot delete primary school';
    END IF;
    DELETE FROM public.schools WHERE id = p_key;
    RETURN;
  END IF;

  SELECT * INTO v_auth FROM public._resolve_caller_access(p_school_id, p_session_id);
  IF NOT COALESCE(v_auth.authorized, false) OR v_auth.role <> 'admin' THEN
    RAISE EXCEPTION 'Administrator authorization required';
  END IF;

  IF p_table = 'students' THEN
    DELETE FROM public.scores WHERE school_id = p_school_id AND student_id = p_key;
    DELETE FROM public.attendance WHERE school_id = p_school_id AND student_id = p_key;
    DELETE FROM public.interests WHERE school_id = p_school_id AND student_id = p_key;
    DELETE FROM public.comments WHERE school_id = p_school_id AND student_id = p_key;
    DELETE FROM public.students WHERE school_id = p_school_id AND admission_number = p_key;
  ELSIF p_table = 'staff' THEN
    DELETE FROM public.staff_drafts WHERE school_id = p_school_id AND UPPER(staff_id) = UPPER(p_key);
    DELETE FROM public.staff WHERE school_id = p_school_id AND staff_id = p_key;
  ELSIF p_table = 'subjects' THEN
    DELETE FROM public.subjects WHERE school_id = p_school_id AND id = p_key;
  ELSE
    RAISE EXCEPTION 'Unsupported delete target: %', p_table;
  END IF;
END;
$$;

-- Authorized Selective / Full School Clear RPC
CREATE OR REPLACE FUNCTION public.rpc_clear_school_data(
  p_school_id TEXT,
  p_options JSONB,
  p_session_id TEXT DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_auth RECORD;
BEGIN
  SELECT * INTO v_auth FROM public._resolve_caller_access(p_school_id, p_session_id);
  IF NOT COALESCE(v_auth.authorized, false) OR v_auth.role <> 'admin' THEN
    RAISE EXCEPTION 'Administrator authorization required';
  END IF;

  IF COALESCE((p_options->>'students')::boolean, false) THEN
    DELETE FROM public.students WHERE school_id = p_school_id;
  END IF;
  IF COALESCE((p_options->>'staff')::boolean, false) THEN
    DELETE FROM public.staff WHERE school_id = p_school_id;
    DELETE FROM public.staff_drafts WHERE school_id = p_school_id;
    DELETE FROM public.mock_assignments WHERE school_id = p_school_id;
  END IF;
  IF COALESCE((p_options->>'subjects')::boolean, false) THEN
    DELETE FROM public.subjects WHERE school_id = p_school_id;
  END IF;
  IF COALESCE((p_options->>'scores')::boolean, false) THEN
    DELETE FROM public.scores WHERE school_id = p_school_id;
    DELETE FROM public.jhs_submissions WHERE school_id = p_school_id;
    DELETE FROM public.published_results WHERE school_id = p_school_id;
    DELETE FROM public.mock_submissions WHERE school_id = p_school_id;
    DELETE FROM public.mock_summaries WHERE school_id = p_school_id;
  END IF;
  IF COALESCE((p_options->>'attendance')::boolean, false) THEN
    DELETE FROM public.attendance WHERE school_id = p_school_id;
    DELETE FROM public.interests WHERE school_id = p_school_id;
    DELETE FROM public.comments WHERE school_id = p_school_id;
  END IF;
  IF COALESCE((p_options->>'grading')::boolean, false) THEN
    DELETE FROM public.grading_scales WHERE school_id = p_school_id;
  END IF;
  IF COALESCE((p_options->>'settings')::boolean, false) THEN
    DELETE FROM public.school_settings WHERE school_id = p_school_id;
  END IF;
END;
$$;

-- ----------------------------------------------------------------------------
-- 7. SUPABASE REALTIME PUBLICATION SETUP
-- ----------------------------------------------------------------------------
DO $$
DECLARE
  t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'schools', 'subjects', 'students', 'staff', 'scores',
    'attendance', 'interests', 'comments', 'published_results', 'jhs_submissions',
    'grading_scales', 'school_settings', 'mock_assignments', 'mock_submissions', 'mock_summaries'
  ]
  LOOP
    BEGIN
      EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I;', t);
    EXCEPTION WHEN duplicate_object THEN
      NULL;
    END;
  END LOOP;
END $$;

-- ----------------------------------------------------------------------------
-- 8. EXPLICIT ROLE PERMISSIONS (RLS STILL ENFORCES ALL ROW-LEVEL ACCESS)
-- ----------------------------------------------------------------------------
GRANT USAGE ON SCHEMA public TO anon, authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON
  public.schools,
  public.user_profiles,
  public.subjects,
  public.students,
  public.staff,
  public.scores,
  public.attendance,
  public.interests,
  public.comments,
  public.published_results,
  public.jhs_submissions,
  public.grading_scales,
  public.school_settings,
  public.staff_drafts,
  public.mock_assignments,
  public.mock_submissions,
  public.mock_summaries,
  public.portal_sessions
TO authenticated;

REVOKE ALL ON FUNCTION public._resolve_caller_access(TEXT, TEXT) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.rpc_get_public_schools() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rpc_has_published_results(TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rpc_verify_admin_passcode(TEXT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rpc_portal_login(TEXT, TEXT, TEXT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rpc_get_portal_session(TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rpc_delete_portal_session(TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rpc_load_school_bundle(TEXT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rpc_get_staff_draft(TEXT, TEXT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rpc_save_staff_draft(TEXT, TEXT, JSONB, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rpc_list_schools_admin(TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rpc_upsert_school_data(TEXT, TEXT, JSONB, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rpc_replace_grading_scales(TEXT, TEXT, JSONB, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rpc_delete_school_record(TEXT, TEXT, TEXT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rpc_clear_school_data(TEXT, JSONB, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rpc_register_user_profile(TEXT, TEXT, TEXT, TEXT, TEXT) TO authenticated;

