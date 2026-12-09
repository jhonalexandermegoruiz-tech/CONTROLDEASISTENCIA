import { useMemo } from 'react';
import { useState } from 'react';
import { AlertTriangle, Users, TrendingDown, CalendarX, Award, FileSpreadsheet, Loader2 } from 'lucide-react';
import { Card, CardHeader, Button, Skeleton, EmptyState, Badge } from '@/components/ui';
import { PageHeader } from '@/components/Sidebar';
import { useStudents, useAllDiscipline, useAllAttendance } from '@/lib/hooks';
import { computeAttitudeScore, countAbsences, gradeLabel, scoreToLetter, scoreLetterColor } from '@/lib/utils';
import { exportAtRiskReport } from '@/lib/excel';
import type { Student } from '@/types';

export function Dashboard() {
  const { students, loading } = useStudents(true);
  const studentIds = useMemo(() => students.map((s) => s.id), [students]);
  const { byStudent: disciplineByStudent } = useAllDiscipline(studentIds);
  const { byStudent: attendanceByStudent } = useAllAttendance(studentIds);

  const activeStudents = useMemo(() => students.filter((s) => s.status === 'active'), [students]);

  const studentScores = useMemo(() => {
    return activeStudents.map((s) => ({
      student: s,
      score: computeAttitudeScore(disciplineByStudent[s.id]),
      absences: countAbsences(attendanceByStudent[s.id]),
    }));
  }, [activeStudents, disciplineByStudent, attendanceByStudent]);

  const top5Lowest = useMemo(() => {
    return [...studentScores].sort((a, b) => a.score - b.score).slice(0, 5);
  }, [studentScores]);

  const with3PlusAbsences = useMemo(() => {
    return studentScores.filter((s) => s.absences > 3).sort((a, b) => b.absences - a.absences);
  }, [studentScores]);

  const atRiskStudents = useMemo(() => {
    return studentScores
      .filter((s) => scoreToLetter(s.score) === 'C')
      .sort((a, b) => a.student.grade - b.student.grade || a.student.section.localeCompare(b.student.section) || a.student.full_name.localeCompare(b.student.full_name));
  }, [studentScores]);

  const [exportingC, setExportingC] = useState(false);
  const handleAtRiskExport = async () => {
    setExportingC(true);
    try {
      await exportAtRiskReport(studentScores, new Date().getFullYear().toString());
    } finally {
      setExportingC(false);
    }
  };

  const stats = useMemo(() => {
    const totalActive = activeStudents.length;
    const totalInactive = students.filter((s) => s.status === 'inactive').length;
    const atRisk = studentScores.filter((s) => scoreToLetter(s.score) === 'C').length;
    const avgScore = totalActive > 0
      ? Math.round((studentScores.reduce((acc, s) => acc + s.score, 0) / totalActive) * 100) / 100
      : 0;
    return { totalActive, totalInactive, atRisk, avgScore };
  }, [activeStudents, students, studentScores]);

  if (loading) {
    return (
      <div>
        <PageHeader title="Panel de Alertas" subtitle="Resumen general del estado escolar" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-28" />)}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Skeleton className="h-80" />
          <Skeleton className="h-80" />
        </div>
      </div>
    );
  }

  return (
    <div>
      <PageHeader title="Panel de Alertas" subtitle="Resumen general del estado escolar" />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <StatCard icon={Users} label="Alumnos Activos" value={stats.totalActive} color="blue" />
        <StatCard icon={Award} label="Puntaje Promedio" value={stats.avgScore} color="green" />
        <StatCard icon={AlertTriangle} label="En Riesgo (Nota C)" value={stats.atRisk} color="yellow" />
        <StatCard icon={TrendingDown} label="Dados de Baja" value={stats.totalInactive} color="gray" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card>
          <CardHeader title="Top 5 - Menor Puntaje de Actitud" subtitle="Alumnos que requieren atención prioritaria" />
          <div className="p-5">
            {top5Lowest.length === 0 ? (
              <EmptyState message="No hay alumnos activos registrados" />
            ) : (
              <div className="space-y-3">
                {top5Lowest.map((item, idx) => (
                  <StudentScoreRow key={item.student.id} rank={idx + 1} student={item.student} score={item.score} />
                ))}
              </div>
            )}
          </div>
        </Card>

        <Card>
          <CardHeader
            title="Alumnos con más de 3 Faltas"
            subtitle="Inasistencias injustificadas (F)"
            action={with3PlusAbsences.length > 0 ? <Badge color="red">{with3PlusAbsences.length}</Badge> : undefined}
          />
          <div className="p-5">
            {with3PlusAbsences.length === 0 ? (
              <EmptyState message="Ningún alumno supera 3 faltas" />
            ) : (
              <div className="space-y-3">
                {with3PlusAbsences.map((item) => (
                  <div key={item.student.id} className="flex items-center justify-between py-2 border-b border-gray-50 last:border-0">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-full bg-red-50 flex items-center justify-center">
                        <CalendarX className="w-4 h-4 text-red-500" />
                      </div>
                      <div>
                        <p className="text-sm font-medium text-gray-900">{item.student.full_name}</p>
                        <p className="text-xs text-gray-500">{gradeLabel(item.student.grade)} "{item.student.section}"</p>
                      </div>
                    </div>
                    <Badge color="red">{item.absences} faltas</Badge>
                  </div>
                ))}
              </div>
            )}
          </div>
        </Card>
      </div>

      <Card className="mt-4">
        <CardHeader
          title="Alumnos con Nota C (En Riesgo)"
          subtitle={`${atRiskStudents.length} alumno(s) en rojo, ordenados por grado y sección`}
          action={
            atRiskStudents.length > 0 ? (
              <Button variant="danger" size="sm" onClick={handleAtRiskExport} disabled={exportingC}>
                {exportingC ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileSpreadsheet className="w-4 h-4" />}
                {exportingC ? 'Generando...' : 'Importar Excel'}
              </Button>
            ) : undefined
          }
        />
        <div className="p-5">
          {atRiskStudents.length === 0 ? (
            <EmptyState message="Ningún alumno tiene nota C. ¡Buen trabajo!" />
          ) : (
            <div className="space-y-1.5">
              {atRiskStudents.map(({ student, score }) => (
                <div key={student.id} className="flex items-center justify-between py-2 px-3 bg-gray-50 rounded-lg">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-full bg-red-50 flex items-center justify-center">
                      <AlertTriangle className="w-4 h-4 text-red-500" />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-gray-900">{student.full_name}</p>
                      <p className="text-xs text-gray-500">{gradeLabel(student.grade)} "{student.section}"</p>
                    </div>
                  </div>
                  <span className="text-sm font-bold text-red-600">{score.toFixed(2)} pts (C)</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </Card>
    </div>
  );
}

function StatCard({ icon: Icon, label, value, color }: { icon: typeof Users; label: string; value: number | string; color: 'blue' | 'green' | 'yellow' | 'gray' }) {
  const colors: Record<string, string> = {
    blue: 'bg-blue-50 text-blue-600',
    green: 'bg-green-50 text-green-600',
    yellow: 'bg-yellow-50 text-yellow-600',
    gray: 'bg-gray-100 text-gray-600',
  };
  return (
    <Card className="p-5">
      <div className="flex items-center gap-3">
        <div className={`w-11 h-11 rounded-lg flex items-center justify-center ${colors[color]}`}>
          <Icon className="w-5 h-5" />
        </div>
        <div>
          <p className="text-2xl font-bold text-gray-900">{value}</p>
          <p className="text-xs text-gray-500">{label}</p>
        </div>
      </div>
    </Card>
  );
}

function StudentScoreRow({ rank, student, score }: { rank: number; student: Student; score: number }) {
  const letter = scoreToLetter(score);
  const scoreColor = scoreLetterColor(score);
  return (
    <div className="flex items-center justify-between py-2 border-b border-gray-50 last:border-0">
      <div className="flex items-center gap-3">
        <span className="w-6 h-6 rounded-full bg-gray-100 text-gray-600 text-xs font-bold flex items-center justify-center">{rank}</span>
        <div>
          <p className="text-sm font-medium text-gray-900">{student.full_name}</p>
          <p className="text-xs text-gray-500">{gradeLabel(student.grade)} "{student.section}"</p>
        </div>
      </div>
      <span className={`text-sm font-bold ${scoreColor}`}>{score.toFixed(2)} pts ({letter})</span>
    </div>
  );
}
