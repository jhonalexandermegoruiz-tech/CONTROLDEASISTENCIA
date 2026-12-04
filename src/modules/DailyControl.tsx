import { memo, useCallback, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, CheckCheck, Calendar as CalendarIcon, Trash2, Plus, HelpCircle, X } from 'lucide-react';
import { Card, CardHeader, Button, Badge, Skeleton, EmptyState, Modal } from '@/components/ui';
import { PageHeader } from '@/components/Sidebar';
import { useStudents, useAttendanceByDate, useDisciplineByPeriod, useSchoolSettings, usePeriodClosures } from '@/lib/hooks';
import { todayStr, formatDate, gradeLabel, computeAttitudeScore, scoreToLetter, scoreLetterColor, classNames } from '@/lib/utils';
import { GRADES, SECTIONS, DEMERIT_CRITERIA, MERIT_REASONS, DEMERIT_VALUE, ATTENDANCE_LABELS, type AttendanceStatus, type AttendanceRecord, type Student, type DisciplineType } from '@/types';

export function DailyControl() {
  const [date, setDate] = useState(todayStr());
  const [grade, setGrade] = useState<number>(1);
  const [section, setSection] = useState<string>('A');
  const [showCalendar, setShowCalendar] = useState(false);

  const { students, loading } = useStudents(false);
  const { settings } = useSchoolSettings();
  const { closures } = usePeriodClosures(settings.current_year);
  const classStudents = useMemo(
    () => students.filter((s) => s.grade === grade && s.section === section),
    [students, grade, section],
  );
  const studentIds = useMemo(() => classStudents.map((s) => s.id), [classStudents]);

  const periodStart = useMemo(() => {
    const sorted = [...closures].sort((a, b) => a.period - b.period);
    const lastClosed = sorted[sorted.length - 1];
    if (lastClosed) {
      return new Date(lastClosed.closed_at).toISOString().slice(0, 10);
    }
    return settings.year_start_date || `${settings.current_year}-01-01`;
  }, [closures, settings.year_start_date, settings.current_year]);

  const { records: attendanceMap, upsert: setAttendance, markAllPresent } = useAttendanceByDate(date, studentIds);
  const { allByStudent: allDisciplineByStudent, todayByStudent: disciplineMap, addRecord: addDiscipline, deleteRecord: deleteDiscipline } = useDisciplineByPeriod(studentIds, date, periodStart);

  const shiftDate = (days: number) => {
    const d = new Date(date + 'T00:00:00');
    d.setDate(d.getDate() + days);
    setDate(d.toISOString().slice(0, 10));
  };

  const handleSetAttendance = useCallback((studentId: string, status: AttendanceStatus, reason?: string) => {
    void setAttendance(studentId, status, reason);
  }, [setAttendance]);

  const handleAddDiscipline = useCallback(async (studentId: string, rec: { date: string; type: DisciplineType; reason: string; points: number }) => {
    await addDiscipline(studentId, rec);
  }, [addDiscipline]);

  const handleDeleteDiscipline = useCallback(async (id: string, studentId: string) => {
    await deleteDiscipline(id, studentId);
  }, [deleteDiscipline]);

  return (
    <div>
      <PageHeader title="Control Diario" subtitle="Registro de asistencia y disciplina por aula" />

      <Card className="mb-4">
        <div className="p-4 flex flex-wrap gap-3 items-center">
          <div className="flex items-center gap-2">
            <button onClick={() => shiftDate(-1)} className="p-2 text-gray-500 hover:bg-gray-100 rounded-lg transition-colors">
              <ChevronLeft className="w-4 h-4" />
            </button>
            <div className="relative">
              <button
                onClick={() => setShowCalendar((v) => !v)}
                className="flex items-center gap-2 px-3 py-2 text-sm border border-gray-200 rounded-lg hover:bg-gray-50"
              >
                <CalendarIcon className="w-4 h-4 text-gray-400" />
                {formatDate(date)}
              </button>
              {showCalendar && (
                <div className="absolute top-full mt-1 left-0 z-20 bg-white border border-gray-200 rounded-lg shadow-lg p-3">
                  <input
                    type="date"
                    value={date}
                    onChange={(e) => { setDate(e.target.value); setShowCalendar(false); }}
                    className="text-sm border border-gray-200 rounded-lg px-3 py-2"
                  />
                </div>
              )}
            </div>
            <button onClick={() => shiftDate(1)} className="p-2 text-gray-500 hover:bg-gray-100 rounded-lg transition-colors">
              <ChevronRight className="w-4 h-4" />
            </button>
            {date === todayStr() && <Badge color="blue">Hoy</Badge>}
          </div>

          <div className="h-6 w-px bg-gray-200" />

          <select
            value={grade}
            onChange={(e) => setGrade(Number(e.target.value))}
            className="px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            {GRADES.map((g) => <option key={g} value={g}>{gradeLabel(g)} grado</option>)}
          </select>
          <select
            value={section}
            onChange={(e) => setSection(e.target.value)}
            className="px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            {SECTIONS.map((s) => <option key={s} value={s}>Sección {s}</option>)}
          </select>

          <div className="ml-auto">
            <Button onClick={markAllPresent} disabled={classStudents.length === 0}>
              <CheckCheck className="w-4 h-4" /> Marcar todos Presentes
            </Button>
          </div>
        </div>
      </Card>

      <Card>
        <CardHeader
          title={`${gradeLabel(grade)} "${section}" — ${formatDate(date)}`}
          subtitle={`${classStudents.length} alumno(s)`}
        />
        {loading ? (
          <div className="p-5 space-y-3">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-24" />)}</div>
        ) : classStudents.length === 0 ? (
          <EmptyState message="No hay alumnos activos en este grado y sección" />
        ) : (
          <div className="divide-y divide-gray-50">
            {classStudents.map((student) => (
              <StudentAttendanceRow
                key={student.id}
                student={student}
                date={date}
                attendance={attendanceMap[student.id] ?? null}
                discipline={disciplineMap[student.id] ?? []}
                cumulativeScore={computeAttitudeScore(allDisciplineByStudent[student.id])}
                onSetAttendance={handleSetAttendance}
                onAddDiscipline={handleAddDiscipline}
                onDeleteDiscipline={handleDeleteDiscipline}
              />
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}

const STATUS_COLORS: Record<AttendanceStatus, { active: string; inactive: string }> = {
  P: { active: 'bg-green-600 text-white', inactive: 'text-green-600 hover:bg-green-50' },
  T: { active: 'bg-yellow-500 text-white', inactive: 'text-yellow-600 hover:bg-yellow-50' },
  F: { active: 'bg-red-600 text-white', inactive: 'text-red-600 hover:bg-red-50' },
  J: { active: 'bg-blue-600 text-white', inactive: 'text-blue-600 hover:bg-blue-50' },
};

const StudentAttendanceRow = memo(function StudentAttendanceRow({
  student,
  date,
  attendance,
  discipline,
  cumulativeScore,
  onSetAttendance,
  onAddDiscipline,
  onDeleteDiscipline,
}: {
  student: Student;
  date: string;
  attendance: AttendanceRecord | null;
  discipline: import('@/types').DisciplineRecord[];
  cumulativeScore: number;
  onSetAttendance: (studentId: string, s: AttendanceStatus, reason?: string) => void;
  onAddDiscipline: (studentId: string, r: { date: string; type: DisciplineType; reason: string; points: number }) => Promise<void>;
  onDeleteDiscipline: (id: string, studentId: string) => Promise<void>;
}) {
  const [expanded, setExpanded] = useState(false);
  const [busyReason, setBusyReason] = useState<string | null>(null);
  const [otherReason, setOtherReason] = useState('');
  const [manualDeduction, setManualDeduction] = useState('');
  const [meritType, setMeritType] = useState<'Apoyo en el portón' | 'Apoyo en actividades'>('Apoyo en el portón');
  const [meritDetail, setMeritDetail] = useState('');
  const [showJustification, setShowJustification] = useState(false);
  const [justificationText, setJustificationText] = useState('');
  const [showRubric, setShowRubric] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const currentStatus = attendance?.status;
  const safeDiscipline = Array.isArray(discipline) ? discipline : [];
  const score = cumulativeScore;
  const letter = scoreToLetter(score);

  const handleStatusClick = (st: AttendanceStatus) => {
    if (st === 'J') {
      setJustificationText(attendance?.justification_reason ?? '');
      setShowJustification(true);
    } else {
      onSetAttendance(student.id, st);
    }
  };

  const confirmJustification = () => {
    const reason = justificationText.trim();
    if (!reason) return;
    onSetAttendance(student.id, 'J', reason);
    setShowJustification(false);
    setJustificationText('');
  };

  const addDemerit = async (reason: string) => {
    if (busyReason) return;
    setBusyReason(reason);
    setErrorMsg(null);
    try {
      await onAddDiscipline(student.id, { date, type: 'demerit_auto', reason, points: -DEMERIT_VALUE });
    } catch {
      setErrorMsg('No se pudo registrar la falta. Intenta nuevamente.');
    } finally {
      setBusyReason(null);
    }
  };

  const addOtherDemerit = async () => {
    if (!otherReason.trim() || busyReason) return;
    const reason = otherReason.trim();
    setBusyReason(reason);
    setErrorMsg(null);
    try {
      await onAddDiscipline(student.id, { date, type: 'demerit_auto', reason, points: -DEMERIT_VALUE });
      setOtherReason('');
    } catch {
      setErrorMsg('No se pudo registrar la falta. Intenta nuevamente.');
    } finally {
      setBusyReason(null);
    }
  };

  const addManualDeduction = async () => {
    const val = parseFloat(manualDeduction);
    if (isNaN(val) || val === 0) return;
    try { await onAddDiscipline(student.id, { date, type: 'demerit_manual', reason: 'Descuento Manual', points: -Math.abs(val) }); } catch { /* swallowed */ }
    setManualDeduction('');
  };

  const addMerit = async () => {
    const reason = meritType + (meritDetail ? `: ${meritDetail}` : '');
    try { await onAddDiscipline(student.id, { date, type: 'merit', reason, points: 0.5 }); } catch { /* swallowed */ }
    setMeritDetail('');
  };

  return (
    <div className="p-4">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 flex-1">
          <div className="w-9 h-9 rounded-full bg-blue-50 flex items-center justify-center text-blue-600 font-semibold text-sm">
            {student.full_name.charAt(0).toUpperCase()}
          </div>
          <div>
            <p className="text-sm font-medium text-gray-900">{student.full_name}</p>
            <div className="flex items-center gap-2 mt-0.5">
              <span className={`text-xs font-semibold ${scoreLetterColor(score)}`}>
                Actitud: {score.toFixed(2)} ({letter})
              </span>
              {safeDiscipline.length > 0 && <span className="text-xs text-gray-400">· {safeDiscipline.length} registro(s) hoy</span>}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {(['P', 'T', 'F', 'J'] as AttendanceStatus[]).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => handleStatusClick(st)}
              className={classNames(
                'w-9 h-9 rounded-lg text-sm font-bold transition-colors border',
                currentStatus === st ? `${STATUS_COLORS[st].active} border-transparent` : `${STATUS_COLORS[st].inactive} border-gray-200`,
              )}
              title={st === 'J' && currentStatus === 'J' && attendance?.justification_reason ? `Justificada: ${attendance.justification_reason}` : ATTENDANCE_LABELS[st]}
            >
              {st}
            </button>
          ))
          }
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className={classNames(
              'ml-1 px-3 py-2 text-xs font-medium rounded-lg border transition-colors',
              expanded ? 'bg-blue-50 text-blue-600 border-blue-200' : 'text-gray-600 border-gray-200 hover:bg-gray-50',
            )}
          >
            {expanded ? 'Ocultar' : 'Disciplina'}
          </button>
        </div>
      </div>

      {expanded && (
        <div className="mt-4 pt-4 border-t border-gray-100 space-y-4">
          {errorMsg && (
            <div className="px-3 py-2 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
              {errorMsg}
            </div>
          )}

          {/* Deméritos por incumplimiento */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <p className="text-xs font-semibold text-gray-700">Deméritos por incumplimiento (cada falta resta 1 punto)</p>
              <button
                type="button"
                onClick={() => setShowRubric((v) => !v)}
                className="flex items-center gap-1 text-xs text-blue-600 hover:text-blue-700"
              >
                <HelpCircle className="w-3.5 h-3.5" /> Rúbrica
              </button>
            </div>
            <div className="flex flex-col gap-2">
              {DEMERIT_CRITERIA.map((reason) => {
                const count = safeDiscipline.filter((d) => d.reason === reason && d.type === 'demerit_auto').length;
                const isBusy = busyReason === reason;
                return (
                  <div key={reason} className="flex items-center justify-between gap-3 py-1.5 px-3 bg-gray-50 rounded-lg">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-sm text-gray-700 truncate">{reason}</span>
                      {count > 0 && <Badge color="red">{count} falta(s)</Badge>}
                    </div>
                    <button
                      type="button"
                      disabled={isBusy || score <= 0}
                      onClick={() => addDemerit(reason)}
                      className="flex-shrink-0 w-8 h-8 rounded-lg bg-red-600 text-white font-bold flex items-center justify-center hover:bg-red-700 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                      title="Registrar falta"
                    >
                      {isBusy ? <span className="text-xs">...</span> : <Plus className="w-4 h-4" />}
                    </button>
                  </div>
                );
              })}
            </div>
            <div className="flex gap-2 mt-2">
              <input
                type="text"
                placeholder="Otro motivo..."
                value={otherReason}
                onChange={(e) => setOtherReason(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void addOtherDemerit(); } }}
                className="flex-1 px-3 py-1.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <Button type="button" size="sm" variant="secondary" onClick={addOtherDemerit} disabled={busyReason !== null}>
                <Plus className="w-3 h-3" /> Otro
              </Button>
            </div>
          </div>

          {/* Rúbrica desplegable */}
          {showRubric && (
            <div className="rounded-lg border border-blue-200 bg-blue-50/50 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-blue-800">Rúbrica de evaluación (consulta)</p>
                <button type="button" onClick={() => setShowRubric(false)} className="text-blue-600 hover:text-blue-800">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {RUBRIC.map((item) => (
                  <div key={item.title} className="bg-white rounded-lg p-3 border border-gray-100">
                    <p className="text-xs font-bold text-gray-800 mb-1.5">{item.title}</p>
                    <ul className="space-y-1">
                      {item.levels.map((lvl) => (
                        <li key={lvl.label} className="text-xs text-gray-600">
                          <span className="font-semibold">{lvl.label}:</span> {lvl.desc}
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
              <p className="text-xs text-blue-700">Los niveles son descriptivos. Cada falta registrada con «+» descuenta siempre 1 punto, sin importar el criterio.</p>
              <div className="flex flex-wrap gap-2 text-xs">
                <Badge color="green">AD: 18 a 20</Badge>
                <Badge color="blue">A: 14 a 17</Badge>
                <Badge color="yellow">B: 10 a 13</Badge>
                <Badge color="red">C: 0 a 9</Badge>
              </div>
            </div>
          )}

          {/* Descuento manual */}
          <div>
            <p className="text-xs font-semibold text-gray-700 mb-2">Descuento Manual (puntos exactos)</p>
            <div className="flex gap-2">
              <input
                type="number"
                step="0.1"
                placeholder="Ej: 2.5"
                value={manualDeduction}
                onChange={(e) => setManualDeduction(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && addManualDeduction()}
                className="w-32 px-3 py-1.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <Button type="button" size="sm" variant="danger" onClick={addManualDeduction}>
                <Plus className="w-3 h-3" /> Restar
              </Button>
            </div>
          </div>

          {/* Méritos */}
          <div>
            <p className="text-xs font-semibold text-gray-700 mb-2">Méritos (cada uno suma 0.5 pts)</p>
            <div className="flex flex-wrap gap-2 items-center">
              <select
                value={meritType}
                onChange={(e) => setMeritType(e.target.value as 'Apoyo en el portón' | 'Apoyo en actividades')}
                className="px-3 py-1.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                {MERIT_REASONS.map((m) => <option key={m} value={m}>{m}</option>)}
              </select>
              <input
                type="text"
                placeholder="Detalle (opcional)"
                value={meritDetail}
                onChange={(e) => setMeritDetail(e.target.value)}
                className="flex-1 min-w-[150px] px-3 py-1.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <Button type="button" size="sm" variant="success" onClick={addMerit}>
                <Plus className="w-3 h-3" /> Sumar
              </Button>
            </div>
          </div>

          {/* Registros del día */}
          {safeDiscipline.length > 0 && (
            <div>
              <p className="text-xs font-semibold text-gray-700 mb-2">Registros de hoy</p>
              <div className="space-y-1.5">
                {safeDiscipline.map((d) => (
                  <div key={d.id} className="flex items-center justify-between py-1.5 px-3 bg-gray-50 rounded-lg">
                    <div className="flex items-center gap-2">
                      <Badge color={d.points < 0 ? 'red' : 'green'}>
                        {d.points > 0 ? '+' : ''}{d.points}
                      </Badge>
                      <span className="text-sm text-gray-700">{d.reason}</span>
                    </div>
                    <button type="button" onClick={() => onDeleteDiscipline(d.id, student.id)} className="p-1 text-gray-400 hover:text-red-500 rounded">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {showJustification && (
        <Modal open onClose={() => setShowJustification(false)} title={`Justificar inasistencia — ${student.full_name}`}>
          <div className="space-y-4">
            <p className="text-sm text-gray-600">Indica el motivo de la justificación. Este campo es obligatorio.</p>
            <textarea
              value={justificationText}
              onChange={(e) => setJustificationText(e.target.value)}
              placeholder="Ej: Cita médica, Problema familiar, Viaje, etc."
              rows={3}
              className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
              autoFocus
            />
            <div className="flex justify-end gap-3">
              <Button variant="secondary" onClick={() => setShowJustification(false)}>Cancelar</Button>
              <Button onClick={confirmJustification} disabled={!justificationText.trim()}>
                Guardar Justificación
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
});

const RUBRIC: { title: string; levels: { label: string; desc: string }[] }[] = [
  {
    title: 'Puntualidad y materiales educativos',
    levels: [
      { label: 'AD', desc: 'Llega puntual y trae todos sus materiales educativos.' },
      { label: 'A', desc: 'Llega puntual, pero olvida algún material.' },
      { label: 'B', desc: 'Llega tarde ocasionalmente y/o trae materiales no educativos, como celular o juguetes.' },
      { label: 'C', desc: 'Llega tarde constantemente y no trae materiales; porta celular u objetos distractores.' },
    ],
  },
  {
    title: 'Presentación personal y uniforme',
    levels: [
      { label: 'AD', desc: 'Viene correctamente uniformado, limpio y bien presentado todos los días.' },
      { label: 'A', desc: 'Uniforme completo con detalles mínimos por corregir.' },
      { label: 'B', desc: 'Uniforme incompleto o sucio de forma ocasional.' },
      { label: 'C', desc: 'Asiste sin uniforme o con uniforme totalmente inadecuado.' },
    ],
  },
  {
    title: 'Respeto y convivencia / disciplina',
    levels: [
      { label: 'AD', desc: 'Respeta a docentes y compañeros y no fomenta desorden.' },
      { label: 'A', desc: 'Respeta generalmente, con llamadas de atención leves.' },
      { label: 'B', desc: 'No respeta a docentes o compañeros en ocasiones; conversa y distrae.' },
      { label: 'C', desc: 'Falta el respeto, fomenta desorden dentro y fuera del aula y usa lenguaje inadecuado.' },
    ],
  },
  {
    title: 'Aseo personal y cabello',
    levels: [
      { label: 'AD', desc: 'Varones con corte escolar adecuado. Damas bien peinadas con lazo.' },
      { label: 'A', desc: 'Corte o peinado con detalles por mejorar.' },
      { label: 'B', desc: 'Corte no escolar, tintes o ausencia de lazo ocasionalmente.' },
      { label: 'C', desc: 'Cortes inadecuados, como rapados con diseño, largos o teñidos; niñas sin lazo y mal peinadas de forma constante.' },
    ],
  },
];
