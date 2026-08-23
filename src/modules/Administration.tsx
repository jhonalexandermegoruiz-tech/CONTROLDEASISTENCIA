import { useMemo, useState } from 'react';
import { Lock, RefreshCw, CalendarX, CheckCircle2, AlertTriangle } from 'lucide-react';
import { Card, CardHeader, Button, Badge, Skeleton, EmptyState, ConfirmDialog } from '@/components/ui';
import { PageHeader } from '@/components/Sidebar';
import { useStudents, useAllDiscipline, usePeriodClosures, useSchoolSettings, savePeriodGrades, savePeriodClosure, updateStudent } from '@/lib/hooks';
import { computeAttitudeScore, computeFinalAverage, gradeLabel, formatDateTime } from '@/lib/utils';
import { MAX_PERIODS, BASE_SCORE } from '@/types';

export function Administration() {
  const { students, loading, refresh } = useStudents(true);
  const { settings, updateSetting } = useSchoolSettings();
  const schoolYear = settings.current_year;
  const activePeriod = parseInt(settings.active_period, 10);
  const studentIds = useMemo(() => students.map((s) => s.id), [students]);
  const { byStudent: disciplineByStudent } = useAllDiscipline(studentIds);
  const { closures, refresh: refreshClosures } = usePeriodClosures(schoolYear);

  const [confirmClose, setConfirmClose] = useState(false);
  const [confirmFinishYear, setConfirmFinishYear] = useState(false);
  const [confirmStartYear, setConfirmStartYear] = useState(false);
  const [step2Finish, setStep2Finish] = useState(false);
  const [step2Start, setStep2Start] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const closedPeriods = useMemo(() => closures.map((c) => c.period).sort(), [closures]);

  const handleClosePeriod = async () => {
    setBusy(true);
    setMsg(null);
    try {
      const activeStudents = students.filter((s) => s.status === 'active');
      const rows = activeStudents.map((s) => ({
        student_id: s.id,
        period: activePeriod,
        school_year: schoolYear,
        grade: computeAttitudeScore(disciplineByStudent[s.id]),
      }));
      if (rows.length > 0) {
        await savePeriodGrades(rows);
      }
      await savePeriodClosure(activePeriod, schoolYear);

      const nextPeriod = activePeriod < MAX_PERIODS ? activePeriod + 1 : activePeriod;
      await updateSetting('active_period', nextPeriod.toString());

      setMsg(`Periodo ${activePeriod} cerrado. Puntajes guardados. Puntaje activo reiniciado a ${BASE_SCORE}.`);
      await refresh();
      await refreshClosures();
      setConfirmClose(false);
    } catch {
      setMsg('Error al cerrar el periodo. Intenta nuevamente.');
    } finally {
      setBusy(false);
    }
  };

  const handleFinishYear = async () => {
    setBusy(true);
    setMsg(null);
    try {
      await updateSetting('year_status', 'finished');
      setMsg('Año escolar finalizado. Usa "Empezar Año" para iniciar la transición.');
      setConfirmFinishYear(false);
      setStep2Finish(false);
    } finally {
      setBusy(false);
    }
  };

  const handleStartYear = async () => {
    setBusy(true);
    setMsg(null);
    try {
      const newYear = (parseInt(schoolYear, 10) + 1).toString();
      const currentStudents = students.filter((s) => s.status === 'active');

      for (const s of currentStudents) {
        if (s.grade >= 5) {
          await updateStudent(s.id, {
            status: 'inactive',
            inactive_reason: `Graduado ${schoolYear}`,
            inactive_date: new Date().toISOString().slice(0, 10),
          });
        } else {
          await updateStudent(s.id, { grade: s.grade + 1 });
        }
      }

      await updateSetting('current_year', newYear);
      await updateSetting('active_period', '1');
      await updateSetting('year_status', 'active');
      await updateSetting('year_start_date', new Date().toISOString().slice(0, 10));

      setMsg(`Transición completada. Nuevo año escolar: ${newYear}. Los alumnos han sido promovidos. 1° grado quedó vacío para nuevos ingresos.`);
      await refresh();
      await refreshClosures();
      setConfirmStartYear(false);
      setStep2Start(false);
    } catch {
      setMsg('Error durante la transición de año. Intenta nuevamente.');
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <div>
        <PageHeader title="Administración" subtitle="Cierres de periodo y transiciones de año" />
        <Skeleton className="h-64" />
      </div>
    );
  }

  return (
    <div>
      <PageHeader title="Administración" subtitle="Cierres de periodo y transiciones de año escolar" />

      {msg && (
        <div className="mb-4 p-3 rounded-lg bg-blue-50 border border-blue-200 text-sm text-blue-700">{msg}</div>
      )}

      {/* Estado actual */}
      <Card className="mb-4">
        <CardHeader title="Estado del Año Escolar" subtitle="Información del periodo actual" />
        <div className="p-5 grid grid-cols-2 md:grid-cols-4 gap-4">
          <InfoBox label="Año Escolar" value={schoolYear} />
          <InfoBox label="Periodo Activo" value={`${activePeriod} de ${MAX_PERIODS}`} />
          <InfoBox label="Periodos Cerrados" value={closedPeriods.length} />
          <InfoBox label="Estado" value={settings.year_status === 'active' ? 'Activo' : 'Finalizado'} />
        </div>
      </Card>

      {/* Cierre de Periodo */}
      <Card className="mb-4">
        <CardHeader
          title="Cierre de Periodo"
          subtitle={`Cierra el Periodo ${activePeriod} — guarda el puntaje actual y reinicia a ${BASE_SCORE}`}
          action={closedPeriods.length > 0 ? <Badge color="green">Cerrados: {closedPeriods.join(', ')}</Badge> : undefined}
        />
        <div className="p-5">
          <div className="flex items-center gap-3 mb-4">
            <div className="flex gap-1.5">
              {[1, 2, 3, 4].map((p) => (
                <div
                  key={p}
                  className={`w-10 h-10 rounded-lg flex items-center justify-center text-sm font-bold ${
                    closedPeriods.includes(p)
                      ? 'bg-green-100 text-green-700'
                      : p === activePeriod
                      ? 'bg-blue-600 text-white'
                      : 'bg-gray-100 text-gray-400'
                  }`}
                >
                  {closedPeriods.includes(p) ? <CheckCircle2 className="w-4 h-4" /> : `P${p}`}
                </div>
              ))}
            </div>
          </div>
          {activePeriod > MAX_PERIODS ? (
            <div className="flex items-center gap-2 text-sm text-green-600">
              <CheckCircle2 className="w-4 h-4" /> Todos los periodos han sido cerrados.
            </div>
          ) : (
            <Button variant="primary" onClick={() => setConfirmClose(true)} disabled={busy}>
              <Lock className="w-4 h-4" /> Cerrar Periodo {activePeriod}
            </Button>
          )}
        </div>
      </Card>

      {/* Promedio Automático */}
      <Card className="mb-4">
        <CardHeader title="Promedio Automático" subtitle="Suma de notas / periodos cerrados (redondeo tradicional)" />
        <div className="p-5">
          {students.filter((s) => s.status === 'active').length === 0 ? (
            <EmptyState message="No hay alumnos activos" />
          ) : (
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {students.filter((s) => s.status === 'active').slice(0, 10).map((s) => {
                const scores = closedPeriods.map((p) => {
                  const pg = (disciplineByStudent[s.id] ?? []);
                  return computeAttitudeScore(pg.filter((d) => d.date <= `${schoolYear}-12-31`));
                });
                const avg = scores.length > 0 ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : null;
                return (
                  <div key={s.id} className="flex items-center justify-between py-2 px-3 bg-gray-50 rounded-lg">
                    <span className="text-sm text-gray-700">{s.full_name}</span>
                    <span className="text-sm font-semibold text-gray-900">{avg ?? '—'}</span>
                  </div>
                );
              })}
            </div>
          )}
          <p className="text-xs text-gray-400 mt-3">Nota: El promedio final se calcula automáticamente en el Reporte Completo.</p>
        </div>
      </Card>

      {/* Transición de Año */}
      <Card>
        <CardHeader title="Transición de Año Escolar" subtitle="Finaliza e inicia un nuevo año escolar" />
        <div className="p-5">
          <div className="flex items-start gap-3 mb-4 p-3 bg-yellow-50 border border-yellow-200 rounded-lg">
            <AlertTriangle className="w-5 h-5 text-yellow-600 flex-shrink-0 mt-0.5" />
            <div className="text-sm text-yellow-700">
              <p className="font-medium mb-1">Acciones irreversibles</p>
              <p>Al empezar un año nuevo: 1° pasa a 2°, 2° a 3°, etc. Los alumnos de 5° pasan a "Graduados {schoolYear}". El 1° grado queda vacío para nuevos ingresos.</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-3">
            <Button variant="secondary" onClick={() => setConfirmFinishYear(true)} disabled={busy || settings.year_status === 'finished'}>
              <CalendarX className="w-4 h-4" /> Finalizar Año
            </Button>
            <Button variant="primary" onClick={() => setConfirmStartYear(true)} disabled={busy}>
              <RefreshCw className="w-4 h-4" /> Empezar Año
            </Button>
          </div>
        </div>
      </Card>

      <ConfirmDialog
        open={confirmClose}
        title={`Cerrar Periodo ${activePeriod}`}
        message="Se guardarán los puntajes actuales de todos los alumnos activos y el puntaje se reiniciará a 20. Esta acción no se puede deshacer."
        confirmLabel="Cerrar Periodo"
        variant="primary"
        onConfirm={handleClosePeriod}
        onCancel={() => setConfirmClose(false)}
      />

      <ConfirmDialog
        open={confirmFinishYear}
        title="Finalizar Año Escolar"
        message="¿Confirmas que deseas finalizar el año escolar? Podrás iniciar el nuevo año después."
        confirmLabel="Sí, Finalizar"
        onConfirm={handleFinishYear}
        onCancel={() => setConfirmFinishYear(false)}
      />

      <ConfirmDialog
        open={step2Finish}
        title="Confirmación Final"
        message="Esta es la última confirmación. El año escolar será marcado como finalizado."
        confirmLabel="Confirmar"
        onConfirm={handleFinishYear}
        onCancel={() => setStep2Finish(false)}
      />

      <ConfirmDialog
        open={confirmStartYear}
        title="Empezar Nuevo Año Escolar"
        message={`Se promoverá a todos los alumnos un grado superior. Los de 5° pasarán a "Graduados ${schoolYear}". El 1° grado quedará vacío. ¡Esta acción es IRREVERSIBLE!`}
        confirmLabel="Entendido, continuar"
        variant="danger"
        onConfirm={() => { setConfirmStartYear(false); setStep2Start(true); }}
        onCancel={() => setConfirmStartYear(false)}
      />

      <ConfirmDialog
        open={step2Start}
        title="Última Confirmación"
        message="¿Estás absolutamente seguro? Los cambios no se pueden revertir."
        confirmLabel="Sí, Empezar Año"
        variant="danger"
        onConfirm={handleStartYear}
        onCancel={() => setStep2Start(false)}
      />
    </div>
  );
}

function InfoBox({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="p-3 bg-gray-50 rounded-lg">
      <p className="text-xs text-gray-500 mb-1">{label}</p>
      <p className="text-sm font-semibold text-gray-900">{value}</p>
    </div>
  );
}
