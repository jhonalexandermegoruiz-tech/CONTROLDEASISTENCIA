import type { Student, AttendanceRecord, DisciplineRecord, PeriodGrade } from '@/types';
import { BASE_SCORE } from '@/types';

export function todayStr(): string {
  return new Date().toISOString().slice(0, 10);
}

export function formatDate(date: string): string {
  if (!date) return '';
  const d = new Date(date + 'T00:00:00');
  return d.toLocaleDateString('es-PE', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function formatDateTime(date: string): string {
  if (!date) return '';
  const d = new Date(date);
  return d.toLocaleString('es-PE', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

export function classNames(...classes: (string | false | null | undefined)[]): string {
  return classes.filter(Boolean).join(' ');
}

export function roundTo2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export type LetterGrade = 'AD' | 'A' | 'B' | 'C';

export function scoreToLetter(score: number): LetterGrade {
  if (score >= 18) return 'AD';
  if (score >= 14) return 'A';
  if (score >= 10) return 'B';
  return 'C';
}

export function scoreLetterColor(score: number): string {
  const letter = scoreToLetter(score);
  if (letter === 'AD') return 'text-green-600';
  if (letter === 'A') return 'text-blue-600';
  if (letter === 'B') return 'text-yellow-600';
  return 'text-red-600';
}

export function computeAttitudeScore(
  disciplineRecords: DisciplineRecord[] | null | undefined,
): number {
  if (!disciplineRecords || disciplineRecords.length === 0) return BASE_SCORE;
  const sum = disciplineRecords.reduce((acc, r) => acc + (Number(r.points) || 0), 0);
  return roundTo2(Math.max(0, BASE_SCORE + sum));
}

export function countAbsences(
  attendance: AttendanceRecord[] | null | undefined,
): number {
  if (!attendance) return 0;
  return attendance.filter((a) => a.status === 'F').length;
}

export function computeFinalAverage(
  periodGrades: PeriodGrade[] | null | undefined,
): number | null {
  if (!periodGrades || periodGrades.length === 0) return null;
  const sum = periodGrades.reduce((acc, p) => acc + (Number(p.grade) || 0), 0);
  return Math.round(sum / periodGrades.length);
}

export function gradeLabel(grade: number): string {
  const map: Record<number, string> = { 1: '1°', 2: '2°', 3: '3°', 4: '4°', 5: '5°' };
  return map[grade] ?? `${grade}°`;
}

export function studentFullName(s: Student): string {
  return s?.full_name ?? '';
}

export function studentGradeSection(s: Student): string {
  if (!s) return '';
  return `${gradeLabel(s.grade)} "${s.section}"`;
}

export function whatsappUrl(phone: string | null | undefined, message?: string): string {
  if (!phone) return '';
  let cleaned = phone.replace(/[^\d+]/g, '');
  if (cleaned.startsWith('+')) cleaned = cleaned.slice(1);
  if (cleaned.startsWith('00')) cleaned = cleaned.slice(2);
  if (cleaned.length === 9) cleaned = '51' + cleaned;
  const msg = message ? `?text=${encodeURIComponent(message)}` : '';
  return `https://wa.me/${cleaned}${msg}`;
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
