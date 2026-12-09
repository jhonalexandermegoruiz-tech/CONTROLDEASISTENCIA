import { useMemo, useState } from 'react';
import { FileBarChart, FileSpreadsheet, Loader2 } from 'lucide-react';
import { Card, CardHeader, Button, Badge, EmptyState, Skeleton } from '@/components/ui';
import { PageHeader } from '@/components/Sidebar';
import { useStudents, useAllDiscipline, useAllAttendance, usePeriodGrades, useSchoolSettings } from '@/lib/hooks';
import { exportFullReport, exportDisciplineReport, exportBimesterGrades, exportYearGrades } from '@/lib/excel';
import { GRADES, SECTIONS } from '@/types';
import { gradeLabel } from '@/lib/utils';

export function Reports() {
  const { students, loading } = useStudents(true);
  const { settings } = useSchoolSettings();
  const schoolYear = settings.current_year;
  const studentIds = useMemo(() => students.map((s) => s.id), [students]);
  const { byStudent: disciplineByStudent } = useAllDiscipline(studentIds);
  const { byStudent: attendanceByStudent } = useAllAttendance(studentIds);
  const { byStudent: periodGradesByStudent } = usePeriodGrades(studentIds, schoolYear);

  const [exporting, setExporting] = useState<'full' | 'discipline' | 'bimester' | 'year' | null>(null);
  const [bimester, setBimester] = useState<number>(1);
  const [gradeFilter, setGradeFilter] = useState<number | 'all'>('all');
  const [sectionFilter, setSectionFilter] = useState<string>('all');

  const filteredStudents = useMemo(() => {
    return students.filter((s) => {
      if (gradeFilter !== 'all' && s.grade !== gradeFilter) return false;
      if (sectionFilter !== 'all' && s.section !== sectionFilter) return false;
      return true;
    });
  }, [students, gradeFilter, sectionFilter]);

  const handleFullReport = async () => {
    setExporting('full');
    try {
      await exportFullReport(filteredStudents, attendanceByStudent, disciplineByStudent, periodGradesByStudent, schoolYear);
    } finally {
      setExporting(null);
    }
  };

  const handleBimesterReport = async () => {
    setExporting('bimester');
    try {
      await exportBimesterGrades(filteredStudents, periodGradesByStudent, bimester, schoolYear);
    } finally {
      setExporting(null);
    }
  };

  const handleYearReport = async () => {
    setExporting('year');
    try {
      await exportYearGrades(filteredStudents, periodGradesByStudent, schoolYear);
    } finally {
      setExporting(null);
    }
  };

  const handleDisciplineReport = async () => {
    setExporting('discipline');
    try {
      await exportDisciplineReport(filteredStudents, disciplineByStudent, attendanceByStudent, schoolYear);
    } finally {
      setExporting(null);
    }
  };

  if (loading) {
    return (
      <div>
        <PageHeader title="Reportes y Exportación" subtitle="Genera reportes en Excel" />
        <Skeleton className="h-64" />
      </div>
    );
  }

  return (
    <div>
      <PageHeader title="Reportes y Exportación" subtitle="Genera reportes en Excel (XLSX)" />

      <Card className="mb-4">
        <CardHeader title="Filtros de Reporte" subtitle="Aplica filtros antes de exportar" />
        <div className="p-5 flex flex-wrap gap-3">
          <select
            value={gradeFilter}
            onChange={(e) => setGradeFilter(e.target.value === 'all' ? 'all' : Number(e.target.value))}
            className="px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="all">Todos los grados</option>
            {GRADES.map((g) => <option key={g} value={g}>{gradeLabel(g)}</option>)}
          </select>
          <select
            value={sectionFilter}
            onChange={(e) => setSectionFilter(e.target.value)}
            className="px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="all">Todas las secciones</option>
            {SECTIONS.map((s) => <option key={s} value={s}>Sección {s}</option>)}
          </select>
          <Badge color="blue">{filteredStudents.length} alumno(s) incluidos</Badge>
        </div>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card className="p-6">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-lg bg-green-50 flex items-center justify-center flex-shrink-0">
              <FileSpreadsheet className="w-6 h-6 text-green-600" />
            </div>
            <div className="flex-1">
              <h3 className="text-base font-semibold text-gray-900 mb-1">Importar Bimestre</h3>
              <p className="text-sm text-gray-500 mb-4">
                Descarga las calificaciones de un solo bimestre, separado por aula. No incluye acumulados de otros bimestres.
              </p>
              <div className="flex flex-wrap gap-2 items-center">
                <select
                  value={bimester}
                  onChange={(e) => setBimester(Number(e.target.value))}
                  className="px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  {[1, 2, 3, 4].map((p) => <option key={p} value={p}>{p}° Bimestre</option>)}
                </select>
                <Button variant="success" onClick={handleBimesterReport} disabled={exporting !== null || filteredStudents.length === 0}>
                  {exporting === 'bimester' ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileSpreadsheet className="w-4 h-4" />}
                  {exporting === 'bimester' ? 'Generando...' : 'Descargar Bimestre'}
                </Button>
              </div>
            </div>
          </div>
        </Card>

        <Card className="p-6">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-lg bg-amber-50 flex items-center justify-center flex-shrink-0">
              <FileSpreadsheet className="w-6 h-6 text-amber-600" />
            </div>
            <div className="flex-1">
              <h3 className="text-base font-semibold text-gray-900 mb-1">Importar Año</h3>
              <p className="text-sm text-gray-500 mb-4">
                Descarga los 4 bimestres en columnas separadas con su suma total, promedio anual y nota final por alumno.
              </p>
              <Button onClick={handleYearReport} disabled={exporting !== null || filteredStudents.length === 0}>
                {exporting === 'year' ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileSpreadsheet className="w-4 h-4" />}
                {exporting === 'year' ? 'Generando...' : 'Descargar Año Completo'}
              </Button>
            </div>
          </div>
        </Card>

        <Card className="p-6">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-lg bg-blue-50 flex items-center justify-center flex-shrink-0">
              <FileBarChart className="w-6 h-6 text-blue-600" />
            </div>
            <div className="flex-1">
              <h3 className="text-base font-semibold text-gray-900 mb-1">Reporte Completo</h3>
              <p className="text-sm text-gray-500 mb-4">
                Incluye asistencia diaria (P/T/F/J), notas de periodos cerrados (1-4) y promedio final.
              </p>
              <Button onClick={handleFullReport} disabled={exporting !== null || filteredStudents.length === 0}>
                {exporting === 'full' ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileSpreadsheet className="w-4 h-4" />}
                {exporting === 'full' ? 'Generando...' : 'Descargar Reporte A'}
              </Button>
            </div>
          </div>
        </Card>

        <Card className="p-6">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-lg bg-red-50 flex items-center justify-center flex-shrink-0">
              <FileSpreadsheet className="w-6 h-6 text-red-600" />
            </div>
            <div className="flex-1">
              <h3 className="text-base font-semibold text-gray-900 mb-1">Reporte de Faltas y Disciplina</h3>
              <p className="text-sm text-gray-500 mb-4">
                Incluye grado, sección, nombre, total de inasistencias (F) y detalle textual de deméritos.
              </p>
              <Button variant="danger" onClick={handleDisciplineReport} disabled={exporting !== null || filteredStudents.length === 0}>
                {exporting === 'discipline' ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileSpreadsheet className="w-4 h-4" />}
                {exporting === 'discipline' ? 'Generando...' : 'Descargar Reporte B'}
              </Button>
            </div>
          </div>
        </Card>
      </div>

      {filteredStudents.length === 0 && (
        <div className="mt-4">
          <Card><EmptyState message="No hay alumnos que coincidan con los filtros seleccionados" /></Card>
        </div>
      )}
    </div>
  );
}
