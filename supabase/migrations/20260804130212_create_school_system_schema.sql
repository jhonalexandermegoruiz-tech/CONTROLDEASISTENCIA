/*
# School Attendance and Discipline System - Initial Schema

## Overview
Creates the complete database structure for a school attendance and discipline
management system. Single-tenant application (no authentication) — all data is
intentionally shared and accessible via the anon key.

## New Tables
1. students - student records with enrollment info
2. attendance_records - daily attendance (P/T/F/J) with unique (student, date)
3. discipline_records - demerits and merits affecting attitude score
4. period_grades - saved attitude scores when periods are closed
5. period_closures - records when each period was closed
6. school_settings - key-value store for school-wide configuration

## Security
- RLS enabled on ALL tables
- Single-tenant: anon + authenticated roles have full CRUD access
- USING (true) is acceptable because all data is intentionally shared (no auth)
*/

-- ============ students ============
CREATE TABLE IF NOT EXISTS students (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name text NOT NULL,
  grade int NOT NULL,
  section text NOT NULL DEFAULT 'A',
  guardian_phone text,
  status text NOT NULL DEFAULT 'active',
  inactive_reason text,
  inactive_date date,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE students ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "anon_select_students" ON students;
CREATE POLICY "anon_select_students" ON students FOR SELECT
  TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "anon_insert_students" ON students;
CREATE POLICY "anon_insert_students" ON students FOR INSERT
  TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "anon_update_students" ON students;
CREATE POLICY "anon_update_students" ON students FOR UPDATE
  TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "anon_delete_students" ON students;
CREATE POLICY "anon_delete_students" ON students FOR DELETE
  TO anon, authenticated USING (true);

CREATE INDEX IF NOT EXISTS idx_students_grade_section ON students (grade, section);
CREATE INDEX IF NOT EXISTS idx_students_status ON students (status);

-- ============ attendance_records ============
CREATE TABLE IF NOT EXISTS attendance_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  date date NOT NULL,
  status text NOT NULL DEFAULT 'P',
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE(student_id, date)
);

ALTER TABLE attendance_records ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "anon_select_attendance" ON attendance_records;
CREATE POLICY "anon_select_attendance" ON attendance_records FOR SELECT
  TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "anon_insert_attendance" ON attendance_records;
CREATE POLICY "anon_insert_attendance" ON attendance_records FOR INSERT
  TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "anon_update_attendance" ON attendance_records;
CREATE POLICY "anon_update_attendance" ON attendance_records FOR UPDATE
  TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "anon_delete_attendance" ON attendance_records;
CREATE POLICY "anon_delete_attendance" ON attendance_records FOR DELETE
  TO anon, authenticated USING (true);

CREATE INDEX IF NOT EXISTS idx_attendance_student_date ON attendance_records (student_id, date);
CREATE INDEX IF NOT EXISTS idx_attendance_date ON attendance_records (date);

-- ============ discipline_records ============
CREATE TABLE IF NOT EXISTS discipline_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  date date NOT NULL,
  type text NOT NULL,
  reason text NOT NULL DEFAULT '',
  points numeric NOT NULL DEFAULT 0,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE discipline_records ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "anon_select_discipline" ON discipline_records;
CREATE POLICY "anon_select_discipline" ON discipline_records FOR SELECT
  TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "anon_insert_discipline" ON discipline_records;
CREATE POLICY "anon_insert_discipline" ON discipline_records FOR INSERT
  TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "anon_update_discipline" ON discipline_records;
CREATE POLICY "anon_update_discipline" ON discipline_records FOR UPDATE
  TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "anon_delete_discipline" ON discipline_records;
CREATE POLICY "anon_delete_discipline" ON discipline_records FOR DELETE
  TO anon, authenticated USING (true);

CREATE INDEX IF NOT EXISTS idx_discipline_student_date ON discipline_records (student_id, date);
CREATE INDEX IF NOT EXISTS idx_discipline_date ON discipline_records (date);

-- ============ period_grades ============
CREATE TABLE IF NOT EXISTS period_grades (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  period int NOT NULL CHECK (period BETWEEN 1 AND 4),
  school_year text NOT NULL,
  grade numeric NOT NULL DEFAULT 0,
  closed_at timestamptz DEFAULT now(),
  UNIQUE(student_id, period, school_year)
);

ALTER TABLE period_grades ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "anon_select_period_grades" ON period_grades;
CREATE POLICY "anon_select_period_grades" ON period_grades FOR SELECT
  TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "anon_insert_period_grades" ON period_grades;
CREATE POLICY "anon_insert_period_grades" ON period_grades FOR INSERT
  TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "anon_update_period_grades" ON period_grades;
CREATE POLICY "anon_update_period_grades" ON period_grades FOR UPDATE
  TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "anon_delete_period_grades" ON period_grades;
CREATE POLICY "anon_delete_period_grades" ON period_grades FOR DELETE
  TO anon, authenticated USING (true);

CREATE INDEX IF NOT EXISTS idx_period_grades_student_year ON period_grades (student_id, school_year);

-- ============ period_closures ============
CREATE TABLE IF NOT EXISTS period_closures (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  period int NOT NULL CHECK (period BETWEEN 1 AND 4),
  school_year text NOT NULL,
  closed_at timestamptz DEFAULT now(),
  UNIQUE(period, school_year)
);

ALTER TABLE period_closures ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "anon_select_period_closures" ON period_closures;
CREATE POLICY "anon_select_period_closures" ON period_closures FOR SELECT
  TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "anon_insert_period_closures" ON period_closures;
CREATE POLICY "anon_insert_period_closures" ON period_closures FOR INSERT
  TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "anon_update_period_closures" ON period_closures;
CREATE POLICY "anon_update_period_closures" ON period_closures FOR UPDATE
  TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "anon_delete_period_closures" ON period_closures;
CREATE POLICY "anon_delete_period_closures" ON period_closures FOR DELETE
  TO anon, authenticated USING (true);

-- ============ school_settings ============
CREATE TABLE IF NOT EXISTS school_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  key text UNIQUE NOT NULL,
  value text NOT NULL,
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE school_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "anon_select_settings" ON school_settings;
CREATE POLICY "anon_select_settings" ON school_settings FOR SELECT
  TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "anon_insert_settings" ON school_settings;
CREATE POLICY "anon_insert_settings" ON school_settings FOR INSERT
  TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "anon_update_settings" ON school_settings;
CREATE POLICY "anon_update_settings" ON school_settings FOR UPDATE
  TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "anon_delete_settings" ON school_settings;
CREATE POLICY "anon_delete_settings" ON school_settings FOR DELETE
  TO anon, authenticated USING (true);

-- ============ Seed initial settings ============
DO $$
BEGIN
  INSERT INTO school_settings (key, value) VALUES
    ('current_year', to_char(now(), 'YYYY')),
    ('active_period', '1'),
    ('year_start_date', to_char(now(), 'YYYY-MM-DD')),
    ('year_status', 'active')
  ON CONFLICT (key) DO NOTHING;
END $$;