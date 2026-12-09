import * as XLSX from 'xlsx';
import ExcelJS from 'exceljs';
import type { Student, AttendanceRecord, DisciplineRecord, PeriodGrade } from '@/types';
import { gradeLabel, computeAttitudeScore, countAbsences, computeFinalAverage, scoreToLetter, roundTo2 } from './utils';
import { downloadBlob } from './utils';

export function downloadStudentTemplate(): void {
  const headers = ['Apellidos y nombres', 'Grado', 'Sección', 'Celular Apoderado'];
  const ws = XLSX.utils.aoa_to_sheet([headers]);
  ws['!cols'] = [{ wch: 35 }, { wch: 10 }, { wch: 10 }, { wch: 20 }];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Alumnos');
  const buf = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  downloadBlob(new Blob([buf], { type: 'application/octet-stream' }), 'plantilla_alumnos.xlsx');
}

export interface ImportedStudent {
  full_name: string;
  grade: number;
  section: string;
  guardian_phone: string;
}

export async function parseStudentTemplate(file: File): Promise<ImportedStudent[]> {
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: 'array' });
  const ws = wb.Sheets[wb.SheetNames[0]];
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, { defval: '' });

  const students: ImportedStudent[] = [];
  for (const row of rows) {
    const fullName = String(row['Apellidos y nombres'] ?? '').trim();
    if (!fullName) continue;
    const grade = parseInt(String(row['Grado'] ?? '0'), 10) || 0;
    const section = String(row['Sección'] ?? 'A').trim().toUpperCase() || 'A';
    const phone = String(row['Celular Apoderado'] ?? '').trim();
    students.push({ full_name: fullName, grade, section, guardian_phone: phone });
  }
  return students;
}

// ============ Shared styling ============
const HEADER_FILL: ExcelJS.Fill = {
  type: 'pattern',
  pattern: 'solid',
  fgColor: { argb: 'FF1E3A8A' },
};
const HEADER_FONT: Partial<ExcelJS.Font> = {
  bold: true,
  color: { argb: 'FFFFFFFF' },
  size: 11,
  name: 'Calibri',
};
const BODY_FONT: Partial<ExcelJS.Font> = { size: 10, name: 'Calibri' };
const THIN_BORDER: Partial<ExcelJS.Borders> = {
  top: { style: 'thin', color: { argb: 'FFD1D5DB' } },
  left: { style: 'thin', color: { argb: 'FFD1D5DB' } },
  bottom: { style: 'thin', color: { argb: 'FFD1D5DB' } },
  right: { style: 'thin', color: { argb: 'FFD1D5DB' } },
};
const HEADER_ALIGN: Partial<ExcelJS.Alignment> = { vertical: 'middle', horizontal: 'center', wrapText: true };
const CENTER_ALIGN: Partial<ExcelJS.Alignment> = { vertical: 'middle', horizontal: 'center' };
const LEFT_ALIGN: Partial<ExcelJS.Alignment> = { vertical: 'middle', horizontal: 'left' };

const COLOR_F = 'FFDC2626';   // red
const COLOR_T = 'FFF59E0B';   // amber/orange
const COLOR_LOW = 'FFDC2626';  // red   (< 10)
const COLOR_MID = 'FFF59E0B';  // amber (10–14)
const COLOR_HIGH = 'FF16A34A'; // green (>= 15)

function applyHeaderRow(ws: ExcelJS.Worksheet, headers: string[]): ExcelJS.Row {
  const row = ws.addRow(headers);
  row.height = 30;
  row.eachCell((cell) => {
    cell.fill = HEADER_FILL;
    cell.font = HEADER_FONT;
    cell.alignment = HEADER_ALIGN;
    cell.border = THIN_BORDER;
  });
  return row;
}

function applyBodyCell(cell: ExcelJS.Cell, align: 'left' | 'center'): void {
  cell.border = THIN_BORDER;
  cell.font = BODY_FONT;
  cell.alignment = align === 'left' ? LEFT_ALIGN : CENTER_ALIGN;
}

function richTextAttendance(statuses: string[]): { richText: ExcelJS.RichText[] } {
  const parts: ExcelJS.RichText[] = [];
  statuses.forEach((st, i) => {
    if (i > 0) parts.push({ text: '/' });
    const part: ExcelJS.RichText = { text: st };
    if (st === 'F') part.font = { color: { argb: COLOR_F }, bold: true, size: 10, name: 'Calibri' };
    else if (st === 'T') part.font = { color: { argb: COLOR_T }, bold: true, size: 10, name: 'Calibri' };
    parts.push(part);
  });
  return { richText: parts };
}

function attitudeColor(score: number): string | null {
  const letter = scoreToLetter(score);
  if (letter === 'AD') return COLOR_HIGH;
  if (letter === 'A') return 'FF2563EB'; // blue
  if (letter === 'B') return COLOR_MID;
  return COLOR_LOW;
}

// Group students by grade+section, returns sorted groups
function groupByClassroom(students: Student[]): { key: string; label: string; list: Student[] }[] {
  const map = new Map<string, Student[]>();
  for (const s of students) {
    const key = `${s.grade}-${s.section}`;
    if (!map.has(key)) map.set(key, []);
    map.get(key)!.push(s);
  }
  const groups: { key: string; label: string; list: Student[] }[] = [];
  for (const [key, list] of map.entries()) {
    const [gradeStr, section] = key.split('-');
    const grade = parseInt(gradeStr, 10);
    const label = `${gradeLabel(grade)} ${section}`;
    list.sort((a, b) => (a.full_name ?? '').localeCompare(b.full_name ?? ''));
    groups.push({ key, label, list });
  }
  groups.sort((a, b) => a.key.localeCompare(b.key));
  return groups;
}

// ============ Full Report Export (multi-sheet by classroom) ============
export async function exportFullReport(
  students: Student[],
  attendanceByStudent: Record<string, AttendanceRecord[]>,
  disciplineByStudent: Record<string, DisciplineRecord[]>,
  periodGradesByStudent: Record<string, PeriodGrade[]>,
  schoolYear: string,
): Promise<void> {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Sistema de Control Escolar';
  wb.created = new Date();

  const groups = groupByClassroom(students);
  if (groups.length === 0) {
    const ws = wb.addWorksheet('Sin datos', { views: [{ state: 'frozen', xSplit: 1, ySplit: 1 }] });
    ws.addRow(['No hay alumnos para exportar']);
  }

  for (const group of groups) {
    const sheetName = group.label.length > 31 ? group.label.slice(0, 31) : group.label;
    const ws = wb.addWorksheet(sheetName, {
      views: [{ state: 'frozen', xSplit: 1, ySplit: 1 }],
    });

    const headers = [
      'Apellidos y Nombres',
      'Asistencia (P/T/F/J)', 'Total F', 'Total T', 'Total J',
      'Nota Periodo 1', 'Nota Periodo 2', 'Nota Periodo 3', 'Nota Periodo 4',
      'Promedio Final', 'Nota letra', 'Nota numérica',
    ];
    applyHeaderRow(ws, headers);

    for (const s of group.list) {
      const att = attendanceByStudent[s.id] ?? [];
      const statuses = att.map((a) => a.status);
      const totalF = statuses.filter((x) => x === 'F').length;
      const totalT = statuses.filter((x) => x === 'T').length;
      const totalJ = statuses.filter((x) => x === 'J').length;
      const pg = periodGradesByStudent[s.id] ?? [];
      const pGrades: (number | string)[] = [1, 2, 3, 4].map((p) => {
        const found = pg.find((g) => g.period === p);
        return found ? Number(found.grade) : '';
      });
      const avg = computeFinalAverage(pg);
      const currentScore = computeAttitudeScore(disciplineByStudent[s.id]);
      const letter = scoreToLetter(currentScore);

      const row = ws.addRow([
        s.full_name,
        statuses.length > 0 ? statuses.join('/') : '-',
        totalF, totalT, totalJ,
        pGrades[0], pGrades[1], pGrades[2], pGrades[3],
        avg ?? '', letter, currentScore,
      ]);

      row.eachCell((cell, colNumber) => {
        applyBodyCell(cell, colNumber === 1 ? 'left' : 'center');
      });

      // Rich-text attendance summary (col 2) with F/T colors
      if (statuses.length > 0) {
        row.getCell(2).value = richTextAttendance(statuses) as unknown as string;
      }

      // Total F in red if > 0
      if (totalF > 0) {
        row.getCell(3).font = { ...BODY_FONT, color: { argb: COLOR_F }, bold: true };
      }

      // Nota numérica as number with 2 decimal format (col 12)
      const numericCell = row.getCell(12);
      numericCell.numFmt = '0.00';

      // Letter + numeric conditional color (cols 11 & 12)
      const color = attitudeColor(currentScore);
      if (color) {
        row.getCell(11).font = { ...BODY_FONT, color: { argb: color }, bold: true };
        row.getCell(12).font = { ...BODY_FONT, color: { argb: color }, bold: true };
      }
    }

    // Column widths
    ws.columns.forEach((col, i) => {
      if (i === 0) col.width = 38;
      else if (i === 1) col.width = 22;
      else col.width = 14;
    });
  }

  const buf = await wb.xlsx.writeBuffer();
  downloadBlob(new Blob([buf], { type: 'application/octet-stream' }), `reporte_completo_${schoolYear}.xlsx`);
}

// ============ Bimester Grades Export (one sheet per classroom, single selected bimester) ============
export async function exportBimesterGrades(
  students: Student[],
  periodGradesByStudent: Record<string, PeriodGrade[]>,
  period: number,
  schoolYear: string,
): Promise<void> {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Sistema de Control Escolar';
  wb.created = new Date();

  const groups = groupByClassroom(students);
  if (groups.length === 0) {
    const ws = wb.addWorksheet('Sin datos', { views: [{ state: 'frozen', xSplit: 1, ySplit: 1 }] });
    ws.addRow(['No hay alumnos para exportar']);
  }

  for (const group of groups) {
    const sheetName = group.label.length > 31 ? group.label.slice(0, 31) : group.label;
    const ws = wb.addWorksheet(sheetName, {
      views: [{ state: 'frozen', xSplit: 1, ySplit: 1 }],
    });

    applyHeaderRow(ws, ['Apellidos y Nombres', `Nota ${period}° Bimestre`, 'Nota letra', 'Nota numérica']);

    for (const s of group.list) {
      const pg = periodGradesByStudent[s.id] ?? [];
      const found = pg.find((g) => g.period === period);
      const gradeVal = found ? Number(found.grade) : '';
      // With a single bimester grade, letter + numeric come from that grade itself
      const letter = found ? scoreToLetter(Number(found.grade)) : '';

      const row = ws.addRow([s.full_name, gradeVal, letter, gradeVal]);
      row.eachCell((cell, colNumber) => {
        applyBodyCell(cell, colNumber === 1 ? 'left' : 'center');
      });

      const color = found ? attitudeColor(Number(found.grade)) : null;
      if (color) {
        row.getCell(3).font = { ...BODY_FONT, color: { argb: color }, bold: true };
        row.getCell(4).font = { ...BODY_FONT, color: { argb: color }, bold: true };
      }
    }

    ws.columns.forEach((col, i) => {
      if (i === 0) col.width = 38;
      else col.width = 18;
    });
  }

  const buf = await wb.xlsx.writeBuffer();
  downloadBlob(new Blob([buf], { type: 'application/octet-stream' }), `calificaciones_${period}°_bimestre_${schoolYear}.xlsx`);
}

// ============ Year Grades Export (all bimesters summed + final average) ============
export async function exportYearGrades(
  students: Student[],
  periodGradesByStudent: Record<string, PeriodGrade[]>,
  schoolYear: string,
): Promise<void> {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Sistema de Control Escolar';
  wb.created = new Date();

  const groups = groupByClassroom(students);
  if (groups.length === 0) {
    const ws = wb.addWorksheet('Sin datos', { views: [{ state: 'frozen', xSplit: 1, ySplit: 1 }] });
    ws.addRow(['No hay alumnos para exportar']);
  }

  for (const group of groups) {
    const sheetName = group.label.length > 31 ? group.label.slice(0, 31) : group.label;
    const ws = wb.addWorksheet(sheetName, {
      views: [{ state: 'frozen', xSplit: 1, ySplit: 1 }],
    });

    const headers = [
      'Apellidos y Nombres',
      '1° Bimestre', '2° Bimestre', '3° Bimestre', '4° Bimestre',
      'Suma Total', 'Promedio Anual', 'Nota letra',
    ];
    applyHeaderRow(ws, headers);

    for (const s of group.list) {
      const pg = periodGradesByStudent[s.id] ?? [];
      const grades: (number | string)[] = [1, 2, 3, 4].map((p) => {
        const found = pg.find((g) => g.period === p);
        return found ? Number(found.grade) : '';
      });
      const gradedNums = grades.filter((g): g is number => typeof g === 'number');
      const sum = gradedNums.reduce((acc, g) => acc + g, 0);
      const sumVal = gradedNums.length > 0 ? roundTo2(sum) : '';
      const avg = computeFinalAverage(pg);
      const letter = avg !== null ? scoreToLetter(avg) : '';

      const row = ws.addRow([s.full_name, ...grades, sumVal, avg ?? '', letter]);
      row.eachCell((cell, colNumber) => {
        applyBodyCell(cell, colNumber === 1 ? 'left' : 'center');
      });

      if (sumVal !== '') {
        row.getCell(6).numFmt = '0.00';
        row.getCell(7).numFmt = '0.00';
        row.getCell(6).font = { ...BODY_FONT, bold: true };
      }

      if (avg !== null) {
        const color = attitudeColor(avg);
        if (color) {
          row.getCell(8).font = { ...BODY_FONT, color: { argb: color }, bold: true };
        }
      }
    }

    ws.columns.forEach((col, i) => {
      if (i === 0) col.width = 38;
      else col.width = 14;
    });
  }

  const buf = await wb.xlsx.writeBuffer();
  downloadBlob(new Blob([buf], { type: 'application/octet-stream' }), `calificaciones_anuales_${schoolYear}.xlsx`);
}

// ============ At-Risk (Nota C) Export: one sheet per grade with C students, only grades that have them ============
export async function exportAtRiskReport(
  studentScores: { student: Student; score: number }[],
  schoolYear: string,
): Promise<void> {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Sistema de Control Escolar';
  wb.created = new Date();

  const atRisk = studentScores.filter((s) => scoreToLetter(s.score) === 'C');

  const byGrade = new Map<number, { section: string; name: string; score: number }[]>();
  for (const { student, score } of atRisk) {
    if (!byGrade.has(student.grade)) byGrade.set(student.grade, []);
    byGrade.get(student.grade)!.push({ section: student.section, name: student.full_name, score });
  }

  const grades = [...byGrade.keys()].sort((a, b) => a - b);
  if (grades.length === 0) {
    const ws = wb.addWorksheet('Sin datos', { views: [{ state: 'frozen', xSplit: 1, ySplit: 1 }] });
    ws.addRow(['No hay alumnos con nota C']);
  }

  for (const grade of grades) {
    const rows = byGrade.get(grade)!;
    const sections = [...new Set(rows.map((r) => r.section))].sort().join(', ');
    const sheetName = `${gradeLabel(grade)} grado`.slice(0, 31);
    const ws = wb.addWorksheet(sheetName, {
      views: [{ state: 'frozen', xSplit: 1, ySplit: 1 }],
    });

    applyHeaderRow(ws, ['Apellidos y Nombres', 'Sección', 'Grado', 'Puntaje', 'Nota letra']);

    rows
      .sort((a, b) => a.section.localeCompare(b.section) || a.name.localeCompare(b.name))
      .forEach(({ name, section, score }) => {
        const row = ws.addRow([name, section, gradeLabel(grade), score, scoreToLetter(score)]);
        row.eachCell((cell, colNumber) => {
          applyBodyCell(cell, colNumber === 1 ? 'left' : 'center');
        });
        row.getCell(4).numFmt = '0.00';
        row.getCell(4).font = { ...BODY_FONT, color: { argb: COLOR_LOW }, bold: true };
        row.getCell(5).font = { ...BODY_FONT, color: { argb: COLOR_LOW }, bold: true };
      });

    ws.columns.forEach((col, i) => {
      if (i === 0) col.width = 38;
      else col.width = 16;
    });
  }

  const buf = await wb.xlsx.writeBuffer();
  downloadBlob(new Blob([buf], { type: 'application/octet-stream' }), `alumnos_nota_c_${schoolYear}.xlsx`);
}

// ============ Discipline Report Export (multi-sheet by classroom) ============
export async function exportDisciplineReport(
  students: Student[],
  disciplineByStudent: Record<string, DisciplineRecord[]>,
  attendanceByStudent: Record<string, AttendanceRecord[]>,
  schoolYear: string,
): Promise<void> {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Sistema de Control Escolar';
  wb.created = new Date();

  const groups = groupByClassroom(students);
  if (groups.length === 0) {
    const ws = wb.addWorksheet('Sin datos', { views: [{ state: 'frozen', xSplit: 1, ySplit: 1 }] });
    ws.addRow(['No hay alumnos para exportar']);
  }

  for (const group of groups) {
    const sheetName = group.label.length > 31 ? group.label.slice(0, 31) : group.label;
    const ws = wb.addWorksheet(sheetName, {
      views: [{ state: 'frozen', xSplit: 1, ySplit: 1 }],
    });

    const headers = ['Apellidos y Nombres', 'Total de Inasistencias (F)', 'Nota letra', 'Nota numérica', 'Detalle de Deméritos'];
    applyHeaderRow(ws, headers);

    for (const s of group.list) {
      const totalF = countAbsences(attendanceByStudent[s.id]);
      const currentScore = computeAttitudeScore(disciplineByStudent[s.id]);
      const letter = scoreToLetter(currentScore);
      const demerits = (disciplineByStudent[s.id] ?? []).filter((d) => d.points < 0);
      const detail = demerits.map((d) => {
        const date = d.date;
        const reason = d.reason || 'Demérito';
        return `[${date}] ${reason} (${d.points})`;
      }).join(' | ');

      const row = ws.addRow([s.full_name, totalF, letter, currentScore, detail || 'Sin deméritos']);
      row.eachCell((cell, colNumber) => {
        applyBodyCell(cell, colNumber === 1 || colNumber === 5 ? 'left' : 'center');
      });

      // Nota numérica as number with 2 decimal format (col 4)
      row.getCell(4).numFmt = '0.00';

      // Total F in red if > 0
      if (totalF > 0) {
        row.getCell(2).font = { ...BODY_FONT, color: { argb: COLOR_F }, bold: true };
      }

      // Letter + numeric conditional color (cols 3 & 4)
      const color = attitudeColor(currentScore);
      if (color) {
        row.getCell(3).font = { ...BODY_FONT, color: { argb: color }, bold: true };
        row.getCell(4).font = { ...BODY_FONT, color: { argb: color }, bold: true };
      }
    }

    // Column widths
    ws.columns.forEach((col, i) => {
      if (i === 0) col.width = 38;
      else if (i === 4) col.width = 80;
      else col.width = 16;
    });
  }

  const buf = await wb.xlsx.writeBuffer();
  downloadBlob(new Blob([buf], { type: 'application/octet-stream' }), `reporte_disciplina_${schoolYear}.xlsx`);
}
