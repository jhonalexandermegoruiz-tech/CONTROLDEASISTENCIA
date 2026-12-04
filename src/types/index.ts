export type AttendanceStatus = 'P' | 'T' | 'F' | 'J';

export type StudentStatus = 'active' | 'inactive';

export interface Student {
  id: string;
  full_name: string;
  grade: number;
  section: string;
  guardian_phone: string | null;
  status: StudentStatus;
  inactive_reason: string | null;
  inactive_date: string | null;
  created_at: string;
}

export interface AttendanceRecord {
  id: string;
  student_id: string;
  date: string;
  status: AttendanceStatus;
  justification_reason?: string | null;
  created_at: string;
  updated_at: string;
}

export type DisciplineType = 'demerit_auto' | 'demerit_manual' | 'merit';

export interface DisciplineRecord {
  id: string;
  student_id: string;
  date: string;
  type: DisciplineType;
  reason: string;
  points: number;
  created_at: string;
}

export interface PeriodGrade {
  id: string;
  student_id: string;
  period: number;
  school_year: string;
  grade: number;
  closed_at: string;
}

export interface PeriodClosure {
  id: string;
  period: number;
  school_year: string;
  closed_at: string;
}

export interface SchoolSetting {
  id: string;
  key: string;
  value: string;
  updated_at: string;
}

export interface SchoolSettings {
  current_year: string;
  active_period: string;
  year_start_date: string;
  year_status: string;
}

export const DEMERIT_VALUE = 1;
export const BASE_SCORE = 20;
export const MAX_PERIODS = 4;
export const GRADES = [1, 2, 3, 4, 5];
export const SECTIONS = ['A', 'B', 'C', 'D', 'E'];

export const DEMERIT_CRITERIA = [
  'Puntualidad y materiales educativos',
  'Presentación personal y uniforme',
  'Respeto y convivencia / disciplina',
  'Aseo personal y cabello',
] as const;

export const MERIT_REASONS = [
  'Apoyo en el portón',
  'Apoyo en actividades',
] as const;

export const ATTENDANCE_LABELS: Record<AttendanceStatus, string> = {
  P: 'Presente',
  T: 'Tardanza',
  F: 'Faltó',
  J: 'Justificada',
};
