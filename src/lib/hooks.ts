import { useEffect, useState, useCallback, useMemo } from 'react';
import {
  collection, getDocs, query, where, doc, addDoc, updateDoc, deleteDoc,
  setDoc, onSnapshot, writeBatch,
} from 'firebase/firestore';
import { db } from './firebase';
import type { Student, AttendanceRecord, DisciplineRecord, PeriodGrade, PeriodClosure, SchoolSettings } from '@/types';

export function useStudents(includeInactive = false): {
  students: Student[];
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
} {
  const [students, setStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const q = includeInactive
      ? query(collection(db, 'students'))
      : query(collection(db, 'students'), where('status', '==', 'active'));
    const unsub = onSnapshot(q, (snap) => {
      const list: Student[] = [];
      snap.forEach((d) => { list.push({ id: d.id, ...(d.data() as Omit<Student, 'id'>) }); });
      list.sort((a, b) => (a.full_name ?? '').localeCompare(b.full_name ?? ''));
      setStudents(list);
      setLoading(false);
      setError(null);
    }, (err) => {
      setError(err instanceof Error ? err.message : 'Error al cargar alumnos');
      setStudents([]);
      setLoading(false);
    });
    return () => unsub();
  }, [includeInactive]);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const q = includeInactive
        ? query(collection(db, 'students'))
        : query(collection(db, 'students'), where('status', '==', 'active'));
      const snap = await getDocs(q);
      const list: Student[] = [];
      snap.forEach((d) => { list.push({ id: d.id, ...(d.data() as Omit<Student, 'id'>) }); });
      list.sort((a, b) => (a.full_name ?? '').localeCompare(b.full_name ?? ''));
      setStudents(list);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error al cargar alumnos');
    } finally {
      setLoading(false);
    }
  }, [includeInactive]);

  return { students, loading, error, refresh };
}

export async function insertStudents(rows: { full_name: string; grade: number; section: string; guardian_phone: string | null; status: string }[]): Promise<void> {
  for (const row of rows) {
    await addDoc(collection(db, 'students'), row);
  }
}

export async function updateStudent(id: string, data: Partial<Student>): Promise<void> {
  const update: Record<string, string | number | boolean> = {};
  for (const [k, v] of Object.entries(data)) {
    update[k] = v === null || v === undefined ? '' : v;
  }
  await updateDoc(doc(db, 'students', id), update);
}

export function useAttendanceByDate(date: string, studentIds: string[]): {
  records: Record<string, AttendanceRecord>;
  loading: boolean;
  upsert: (studentId: string, status: AttendanceRecord['status'], justificationReason?: string | null) => Promise<void>;
  markAllPresent: () => Promise<void>;
} {
  const [records, setRecords] = useState<Record<string, AttendanceRecord>>({});
  const [loading, setLoading] = useState(true);

  const studentIdsKey = studentIds.join(',');

  useEffect(() => {
    if (!date || studentIds.length === 0) {
      setRecords({});
      setLoading(false);
      return;
    }
    setLoading(true);
    const q = query(collection(db, 'attendance_records'), where('date', '==', date));
    const unsub = onSnapshot(q, (snap) => {
      const map: Record<string, AttendanceRecord> = {};
      snap.forEach((d) => {
        const data = d.data() as Omit<AttendanceRecord, 'id'>;
        if (studentIds.includes(data.student_id)) {
          map[data.student_id] = { id: d.id, ...data };
        }
      });
      setRecords(map);
      setLoading(false);
    }, () => { setRecords({}); setLoading(false); });
    return () => unsub();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [date, studentIdsKey]);

  const upsert = useCallback(async (studentId: string, status: AttendanceRecord['status'], justificationReason?: string | null) => {
    const existing = records[studentId];
    const justification = status === 'J' ? (justificationReason ?? null) : null;
    if (existing) {
      await updateDoc(doc(db, 'attendance_records', existing.id), { status, justification_reason: justification, updated_at: new Date().toISOString() });
      setRecords((prev) => ({ ...prev, [studentId]: { ...prev[studentId], status, justification_reason: justification } }));
    } else {
      const ref = await addDoc(collection(db, 'attendance_records'), {
        student_id: studentId, date, status, justification_reason: justification, created_at: new Date().toISOString(), updated_at: new Date().toISOString(),
      });
      setRecords((prev) => ({ ...prev, [studentId]: { id: ref.id, student_id: studentId, date, status, justification_reason: justification, created_at: new Date().toISOString(), updated_at: new Date().toISOString() } }));
    }
  }, [date, records]);

  const markAllPresent = useCallback(async () => {
    const toInsert = studentIds.filter((id) => !records[id]);
    const toUpdate = studentIds.filter((id) => records[id] && records[id].status !== 'P');

    for (const id of toInsert) {
      const ref = await addDoc(collection(db, 'attendance_records'), {
        student_id: id, date, status: 'P', created_at: new Date().toISOString(), updated_at: new Date().toISOString(),
      });
      setRecords((prev) => ({ ...prev, [id]: { id: ref.id, student_id: id, date, status: 'P', created_at: new Date().toISOString(), updated_at: new Date().toISOString() } }));
    }
    for (const id of toUpdate) {
      await updateDoc(doc(db, 'attendance_records', records[id].id), { status: 'P', updated_at: new Date().toISOString() });
      setRecords((prev) => ({ ...prev, [id]: { ...prev[id], status: 'P' } }));
    }
  }, [date, studentIds, records]);

  return { records, loading, upsert, markAllPresent };
}

export function useDisciplineByDate(date: string, studentIds: string[]): {
  records: Record<string, DisciplineRecord[]>;
  loading: boolean;
  refresh: () => Promise<void>;
  addRecord: (studentId: string, record: Omit<DisciplineRecord, 'id' | 'student_id' | 'created_at'>) => Promise<void>;
  deleteRecord: (id: string, studentId: string) => Promise<void>;
} {
  const [records, setRecords] = useState<Record<string, DisciplineRecord[]>>({});
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!date || studentIds.length === 0) {
      setRecords({});
      setLoading(false);
      return;
    }
    setLoading(true);
    const q = query(collection(db, 'discipline_records'), where('date', '==', date));
    try {
      const snap = await getDocs(q);
      const map: Record<string, DisciplineRecord[]> = {};
      snap.forEach((d) => {
        const data = d.data() as Omit<DisciplineRecord, 'id'>;
        if (studentIds.includes(data.student_id)) {
          if (!map[data.student_id]) map[data.student_id] = [];
          map[data.student_id].push({ id: d.id, ...data });
        }
      });
      setRecords(map);
    } catch {
      setRecords({});
    }
    setLoading(false);
  }, [date, studentIds]);

  useEffect(() => { void load(); }, [load]);

  const addRecord = useCallback(async (studentId: string, record: Omit<DisciplineRecord, 'id' | 'student_id' | 'created_at'>) => {
    const tempId = `tmp_${Date.now()}_${Math.random().toString(36).slice(2)}`;
    const created = new Date().toISOString();
    const newEntry: DisciplineRecord = { id: tempId, student_id: studentId, ...record, created_at: created };
    // Optimistic update FIRST so UI reflects immediately
    setRecords((prev) => ({
      ...prev,
      [studentId]: [...(prev[studentId] ?? []), newEntry],
    }));
    try {
      const ref = await addDoc(collection(db, 'discipline_records'), {
        ...record, student_id: studentId, created_at: created,
      });
      // Replace temp id with real Firestore id
      setRecords((prev) => ({
        ...prev,
        [studentId]: (prev[studentId] ?? []).map((r) => r.id === tempId ? { ...r, id: ref.id } : r),
      }));
    } catch {
      // Rollback on failure
      setRecords((prev) => ({
        ...prev,
        [studentId]: (prev[studentId] ?? []).filter((r) => r.id !== tempId),
      }));
    }
  }, []);

  const deleteRecord = useCallback(async (id: string, studentId: string) => {
    // Optimistic removal FIRST
    const removed: DisciplineRecord | undefined = (records[studentId] ?? []).find((r) => r.id === id);
    setRecords((prev) => ({
      ...prev,
      [studentId]: (prev[studentId] ?? []).filter((r) => r.id !== id),
    }));
    try {
      await deleteDoc(doc(db, 'discipline_records', id));
    } catch {
      // Restore on failure
      if (removed) {
        setRecords((prev) => ({
          ...prev,
          [studentId]: [...(prev[studentId] ?? []), removed],
        }));
      }
    }
  }, [records]);

  return { records, loading, refresh: load, addRecord, deleteRecord };
}

export function useAllDiscipline(studentIds: string[]): {
  byStudent: Record<string, DisciplineRecord[]>;
  loading: boolean;
} {
  const [byStudent, setByStudent] = useState<Record<string, DisciplineRecord[]>>({});
  const [loading, setLoading] = useState(true);
  const studentIdsKey = studentIds.join(',');

  useEffect(() => {
    if (studentIds.length === 0) {
      setByStudent({});
      setLoading(false);
      return;
    }
    setLoading(true);
    const unsub = onSnapshot(collection(db, 'discipline_records'), (snap) => {
      const map: Record<string, DisciplineRecord[]> = {};
      snap.forEach((d) => {
        const data = d.data() as Omit<DisciplineRecord, 'id'>;
        if (studentIds.includes(data.student_id)) {
          if (!map[data.student_id]) map[data.student_id] = [];
          map[data.student_id].push({ id: d.id, ...data });
        }
      });
      setByStudent(map);
      setLoading(false);
    }, () => { setByStudent({}); setLoading(false); });
    return () => unsub();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [studentIdsKey]);

  return { byStudent, loading };
}

/**
 * Single source of truth for discipline records within the active period.
 * Returns ALL records for the given students since `periodStart` (inclusive),
 * plus the current date's records derived from the same dataset.
 * Optimistic add/delete keeps both the cumulative and daily views in sync.
 */
export function useDisciplineByPeriod(
  studentIds: string[],
  currentDate: string,
  periodStart: string,
): {
  allByStudent: Record<string, DisciplineRecord[]>;
  todayByStudent: Record<string, DisciplineRecord[]>;
  loading: boolean;
  addRecord: (studentId: string, record: Omit<DisciplineRecord, 'id' | 'student_id' | 'created_at'>) => Promise<void>;
  deleteRecord: (id: string, studentId: string) => Promise<void>;
} {
  const [allByStudent, setAllByStudent] = useState<Record<string, DisciplineRecord[]>>({});
  const [loading, setLoading] = useState(true);

  const studentIdsKey = studentIds.join(',');

  useEffect(() => {
    if (studentIds.length === 0) {
      setAllByStudent({});
      setLoading(false);
      return;
    }
    setLoading(true);
    const q = query(
      collection(db, 'discipline_records'),
      where('date', '>=', periodStart),
    );
    const unsub = onSnapshot(q, (snap) => {
      const map: Record<string, DisciplineRecord[]> = {};
      snap.forEach((d) => {
        const data = d.data() as Omit<DisciplineRecord, 'id'>;
        if (studentIds.includes(data.student_id)) {
          if (!map[data.student_id]) map[data.student_id] = [];
          map[data.student_id].push({ id: d.id, ...data });
        }
      });
      setAllByStudent(map);
      setLoading(false);
    }, () => { setAllByStudent({}); setLoading(false); });
    return () => unsub();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [studentIdsKey, periodStart]);

  const addRecord = useCallback(async (studentId: string, record: Omit<DisciplineRecord, 'id' | 'student_id' | 'created_at'>) => {
    const tempId = `tmp_${Date.now()}_${Math.random().toString(36).slice(2)}`;
    const created = new Date().toISOString();
    const newEntry: DisciplineRecord = { id: tempId, student_id: studentId, ...record, created_at: created };
    setAllByStudent((prev) => ({
      ...prev,
      [studentId]: [...(prev[studentId] ?? []), newEntry],
    }));
    try {
      const ref = await addDoc(collection(db, 'discipline_records'), {
        ...record, student_id: studentId, created_at: created,
      });
      setAllByStudent((prev) => ({
        ...prev,
        [studentId]: (prev[studentId] ?? []).map((r) => r.id === tempId ? { ...r, id: ref.id } : r),
      }));
    } catch {
      setAllByStudent((prev) => ({
        ...prev,
        [studentId]: (prev[studentId] ?? []).filter((r) => r.id !== tempId),
      }));
    }
  }, []);

  const deleteRecord = useCallback(async (id: string, studentId: string) => {
    const removed: DisciplineRecord | undefined = (allByStudent[studentId] ?? []).find((r) => r.id === id);
    setAllByStudent((prev) => ({
      ...prev,
      [studentId]: (prev[studentId] ?? []).filter((r) => r.id !== id),
    }));
    try {
      await deleteDoc(doc(db, 'discipline_records', id));
    } catch {
      if (removed) {
        setAllByStudent((prev) => ({
          ...prev,
          [studentId]: [...(prev[studentId] ?? []), removed],
        }));
      }
    }
  }, [allByStudent]);

  const todayByStudent = useMemo(() => {
    const map: Record<string, DisciplineRecord[]> = {};
    for (const [sid, records] of Object.entries(allByStudent)) {
      const todays = (records ?? []).filter((r) => r.date === currentDate);
      if (todays.length > 0) map[sid] = todays;
    }
    return map;
  }, [allByStudent, currentDate]);

  return { allByStudent, todayByStudent, loading, addRecord, deleteRecord };
}

export function useAllAttendance(studentIds: string[]): {
  byStudent: Record<string, AttendanceRecord[]>;
  loading: boolean;
} {
  const [byStudent, setByStudent] = useState<Record<string, AttendanceRecord[]>>({});
  const [loading, setLoading] = useState(true);
  const studentIdsKey = studentIds.join(',');

  useEffect(() => {
    if (studentIds.length === 0) {
      setByStudent({});
      setLoading(false);
      return;
    }
    setLoading(true);
    const unsub = onSnapshot(collection(db, 'attendance_records'), (snap) => {
      const map: Record<string, AttendanceRecord[]> = {};
      snap.forEach((d) => {
        const data = d.data() as Omit<AttendanceRecord, 'id'>;
        if (studentIds.includes(data.student_id)) {
          if (!map[data.student_id]) map[data.student_id] = [];
          map[data.student_id].push({ id: d.id, ...data });
        }
      });
      setByStudent(map);
      setLoading(false);
    }, () => { setByStudent({}); setLoading(false); });
    return () => unsub();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [studentIdsKey]);

  return { byStudent, loading };
}

export function usePeriodGrades(studentIds: string[], schoolYear: string): {
  byStudent: Record<string, PeriodGrade[]>;
  loading: boolean;
} {
  const [byStudent, setByStudent] = useState<Record<string, PeriodGrade[]>>({});
  const [loading, setLoading] = useState(true);
  const studentIdsKey = studentIds.join(',');

  useEffect(() => {
    if (studentIds.length === 0 || !schoolYear) {
      setByStudent({});
      setLoading(false);
      return;
    }
    setLoading(true);
    const q = query(collection(db, 'period_grades'), where('school_year', '==', schoolYear));
    const unsub = onSnapshot(q, (snap) => {
      const map: Record<string, PeriodGrade[]> = {};
      snap.forEach((d) => {
        const data = d.data() as Omit<PeriodGrade, 'id'>;
        if (studentIds.includes(data.student_id)) {
          if (!map[data.student_id]) map[data.student_id] = [];
          map[data.student_id].push({ id: d.id, ...data });
        }
      });
      setByStudent(map);
      setLoading(false);
    }, () => { setByStudent({}); setLoading(false); });
    return () => unsub();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [studentIdsKey, schoolYear]);

  return { byStudent, loading };
}

export function usePeriodClosures(schoolYear: string): {
  closures: PeriodClosure[];
  loading: boolean;
  refresh: () => Promise<void>;
} {
  const [closures, setClosures] = useState<PeriodClosure[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!schoolYear) { setClosures([]); setLoading(false); return; }
    setLoading(true);
    const q = query(collection(db, 'period_closures'), where('school_year', '==', schoolYear));
    const unsub = onSnapshot(q, (snap) => {
      const list: PeriodClosure[] = [];
      snap.forEach((d) => { list.push({ id: d.id, ...(d.data() as Omit<PeriodClosure, 'id'>) }); });
      list.sort((a, b) => a.period - b.period);
      setClosures(list);
      setLoading(false);
    }, () => { setClosures([]); setLoading(false); });
    return () => unsub();
  }, [schoolYear]);

  const refresh = useCallback(async () => {
    if (!schoolYear) { setClosures([]); setLoading(false); return; }
    setLoading(true);
    const q = query(collection(db, 'period_closures'), where('school_year', '==', schoolYear));
    try {
      const snap = await getDocs(q);
      const list: PeriodClosure[] = [];
      snap.forEach((d) => { list.push({ id: d.id, ...(d.data() as Omit<PeriodClosure, 'id'>) }); });
      list.sort((a, b) => a.period - b.period);
      setClosures(list);
    } catch {
      setClosures([]);
    }
    setLoading(false);
  }, [schoolYear]);

  return { closures, loading, refresh };
}

export function useSchoolSettings(): {
  settings: SchoolSettings;
  loading: boolean;
  updateSetting: (key: string, value: string) => Promise<void>;
} {
  const [settings, setSettings] = useState<SchoolSettings>({
    current_year: new Date().getFullYear().toString(),
    active_period: '1',
    year_start_date: new Date().toISOString().slice(0, 10),
    year_status: 'active',
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const keys = ['current_year', 'active_period', 'year_start_date', 'year_status'];
    const unsubs: (() => void)[] = [];
    let pending = keys.length;
    const map: Record<string, string> = {};

    keys.forEach((key) => {
      const unsub = onSnapshot(doc(db, 'school_settings', key), (d) => {
        if (d.exists()) {
          map[key] = (d.data() as { value: string }).value;
        } else if (!(key in map)) {
          const defaults: Record<string, string> = {
            current_year: new Date().getFullYear().toString(),
            active_period: '1',
            year_start_date: new Date().toISOString().slice(0, 10),
            year_status: 'active',
          };
          map[key] = defaults[key];
          void setDoc(doc(db, 'school_settings', key), { key, value: defaults[key], updated_at: new Date().toISOString() });
        }
        setSettings((prev) => ({
          current_year: map['current_year'] ?? prev.current_year,
          active_period: map['active_period'] ?? prev.active_period,
          year_start_date: map['year_start_date'] ?? prev.year_start_date,
          year_status: map['year_status'] ?? prev.year_status,
        }));
        if (--pending === 0) setLoading(false);
      }, () => {
        if (--pending === 0) setLoading(false);
      });
      unsubs.push(unsub);
    });

    return () => unsubs.forEach((u) => u());
  }, []);

  const updateSetting = useCallback(async (key: string, value: string) => {
    await setDoc(doc(db, 'school_settings', key), { key, value, updated_at: new Date().toISOString() });
    setSettings((prev) => ({ ...prev, [key]: value }));
  }, []);

  return { settings, loading, updateSetting };
}

export async function savePeriodGrades(rows: { student_id: string; period: number; school_year: string; grade: number }[]): Promise<void> {
  const batch = writeBatch(db);
  for (const row of rows) {
    const ref = doc(db, 'period_grades', `${row.student_id}_${row.period}_${row.school_year}`);
    batch.set(ref, { ...row, closed_at: new Date().toISOString() }, { merge: true });
  }
  await batch.commit();
}

export async function savePeriodClosure(period: number, schoolYear: string): Promise<void> {
  await setDoc(doc(db, 'period_closures', `${period}_${schoolYear}`), {
    period, school_year: schoolYear, closed_at: new Date().toISOString(),
  }, { merge: true });
}
