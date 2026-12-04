import { useMemo, useState, useRef } from 'react';
import { Search, FileDown, FileUp, MessageCircle, Eye, UserMinus, Phone, Pencil, UserPlus } from 'lucide-react';
import { Card, CardHeader, Button, Badge, Skeleton, EmptyState, Modal, ConfirmDialog } from '@/components/ui';
import { PageHeader } from '@/components/Sidebar';
import { useStudents, useAllDiscipline, useAllAttendance, insertStudents, updateStudent } from '@/lib/hooks';
import { gradeLabel, whatsappUrl, formatDate, formatDateTime, computeAttitudeScore, countAbsences, scoreToLetter } from '@/lib/utils';
import { downloadStudentTemplate, parseStudentTemplate } from '@/lib/excel';
import { GRADES, SECTIONS, ATTENDANCE_LABELS, type Student } from '@/types';

export function Directory() {
  const { students, loading, refresh } = useStudents(true);
  const [search, setSearch] = useState('');
  const [gradeFilter, setGradeFilter] = useState<number | 'all'>('all');
  const [sectionFilter, setSectionFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [selected, setSelected] = useState<Student | null>(null);
  const [deactivateTarget, setDeactivateTarget] = useState<Student | null>(null);
  const [deactivateReason, setDeactivateReason] = useState<'Traslado' | 'Dejó de asistir'>('Traslado');
  const [importing, setImporting] = useState(false);
  const [importMsg, setImportMsg] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [editTarget, setEditTarget] = useState<Student | null>(null);
  const [showAddStudent, setShowAddStudent] = useState(false);

  const filtered = useMemo(() => {
    return (students ?? []).filter((s) => {
      if (search && !((s?.full_name ?? '').toLowerCase().includes(search.toLowerCase()))) return false;
      if (gradeFilter !== 'all' && s?.grade !== gradeFilter) return false;
      if (sectionFilter !== 'all' && s?.section !== sectionFilter) return false;
      if (statusFilter !== 'all' && s?.status !== statusFilter) return false;
      return true;
    });
  }, [students, search, gradeFilter, sectionFilter, statusFilter]);

  const handleImportClick = () => fileRef.current?.click();

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImporting(true);
    setImportMsg(null);
    try {
      const parsed = await parseStudentTemplate(file);
      if (parsed.length === 0) {
        setImportMsg('El archivo no contiene alumnos válidos.');
      } else {
        const rows = parsed.map((p) => ({
          full_name: p.full_name,
          grade: p.grade,
          section: p.section,
          guardian_phone: p.guardian_phone || null,
          status: 'active',
        }));
        await insertStudents(rows);
        setImportMsg(`Se importaron ${parsed.length} alumnos correctamente.`);
        await refresh();
      }
    } catch {
      setImportMsg('Error al importar el archivo. Verifica el formato.');
    } finally {
      setImporting(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const confirmDeactivate = async () => {
    if (!deactivateTarget) return;
    await updateStudent(deactivateTarget.id, {
      status: 'inactive',
      inactive_reason: deactivateReason,
      inactive_date: new Date().toISOString().slice(0, 10),
    });
    setDeactivateTarget(null);
    await refresh();
    if (selected?.id === deactivateTarget.id) setSelected(null);
  };

  return (
    <div>
      <PageHeader
        title="Directorio de Alumnos"
        subtitle="Gestiona e importa estudiantes"
        action={
          <div className="flex gap-2">
            <Button variant="secondary" onClick={downloadStudentTemplate}>
              <FileDown className="w-4 h-4" /> Plantilla Excel
            </Button>
            <Button variant="secondary" onClick={handleImportClick} disabled={importing}>
              <FileUp className="w-4 h-4" /> {importing ? 'Importando...' : 'Importar Excel'}
            </Button>
            <Button onClick={() => setShowAddStudent(true)}>
              <UserPlus className="w-4 h-4" /> Agregar Alumno
            </Button>
            <input ref={fileRef} type="file" accept=".xlsx,.xls" onChange={handleFileChange} className="hidden" />
          </div>
        }
      />

      {importMsg && (
        <div className="mb-4 p-3 rounded-lg bg-blue-50 border border-blue-200 text-sm text-blue-700">{importMsg}</div>
      )}

      <Card className="mb-4">
        <div className="p-4 flex flex-wrap gap-3 items-center">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="text"
              placeholder="Buscar por nombre..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>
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
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | 'active' | 'inactive')}
            className="px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="all">Todos los estados</option>
            <option value="active">Activos</option>
            <option value="inactive">Dados de baja</option>
          </select>
        </div>
      </Card>

      <Card>
        <CardHeader title={`${filtered.length} alumno(s)`} subtitle="Lista de estudiantes" />
        {loading ? (
          <div className="p-5 space-y-3">{[0, 1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-14" />)}</div>
        ) : filtered.length === 0 ? (
          <EmptyState message="No se encontraron alumnos con los filtros seleccionados" />
        ) : (
          <div className="divide-y divide-gray-50">
            {filtered.map((s) => (
              <div key={s.id} className="flex items-center justify-between p-4 hover:bg-gray-50 transition-colors">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-blue-50 flex items-center justify-center text-blue-600 font-semibold text-sm">
                    {((s?.full_name ?? '?').charAt(0) ?? '?').toUpperCase()}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-medium text-gray-900">{s?.full_name ?? 'Sin nombre'}</p>
                      {s?.status === 'inactive' && <Badge color="gray">Inactivo</Badge>}
                    </div>
                    <p className="text-xs text-gray-500">{gradeLabel(s?.grade ?? 0)} "{s?.section ?? '-'}"{s?.guardian_phone ? ` · ${s.guardian_phone}` : ''}</p>
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  {s?.guardian_phone && (
                    <a
                      href={whatsappUrl(s.guardian_phone, `Buen día, le escribo respecto a ${s?.full_name ?? ''}.`)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-2 text-green-600 hover:bg-green-50 rounded-lg transition-colors"
                      title="WhatsApp"
                    >
                      <MessageCircle className="w-4 h-4" />
                    </a>
                  )}
                  <button onClick={() => setSelected(s)} className="p-2 text-gray-500 hover:bg-gray-100 rounded-lg transition-colors" title="Ver perfil">
                    <Eye className="w-4 h-4" />
                  </button>
                  <button onClick={() => setEditTarget(s)} className="p-2 text-blue-500 hover:bg-blue-50 rounded-lg transition-colors" title="Editar alumno">
                    <Pencil className="w-4 h-4" />
                  </button>
                  {s?.status === 'active' && (
                    <button onClick={() => setDeactivateTarget(s)} className="p-2 text-red-500 hover:bg-red-50 rounded-lg transition-colors" title="Dar de baja">
                      <UserMinus className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      {selected && <StudentProfileModal student={selected} onClose={() => setSelected(null)} />}
      {editTarget && (
        <EditStudentModal
          student={editTarget}
          onClose={() => setEditTarget(null)}
          onSaved={async () => { await refresh(); setEditTarget(null); }}
        />
      )}
      {showAddStudent && (
        <AddStudentModal
          onClose={() => setShowAddStudent(false)}
          onSaved={async () => { await refresh(); setShowAddStudent(false); }}
        />
      )}
      {deactivateTarget && (
        <Modal open onClose={() => setDeactivateTarget(null)} title={`Dar de baja a ${deactivateTarget.full_name}`}>
          <div className="space-y-4">
            <p className="text-sm text-gray-600">Selecciona el motivo de la baja. El alumno se ocultará del Control Diario pero conservará su historial.</p>
            <div className="space-y-2">
              {(['Traslado', 'Dejó de asistir'] as const).map((reason) => (
                <label key={reason} className="flex items-center gap-3 p-3 border border-gray-200 rounded-lg cursor-pointer hover:bg-gray-50">
                  <input
                    type="radio"
                    name="reason"
                    checked={deactivateReason === reason}
                    onChange={() => setDeactivateReason(reason)}
                    className="text-blue-600 focus:ring-blue-500"
                  />
                  <span className="text-sm text-gray-700">{reason}</span>
                </label>
              ))}
            </div>
            <div className="flex justify-end gap-3 pt-2">
              <Button variant="secondary" onClick={() => setDeactivateTarget(null)}>Cancelar</Button>
              <Button variant="danger" onClick={confirmDeactivate}>Confirmar Baja</Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}

function StudentProfileModal({ student, onClose }: { student: Student; onClose: () => void }) {
  const [tab, setTab] = useState<'info' | 'history'>('info');
  const { byStudent: disciplineByStudent, loading: discLoading } = useAllDiscipline([student.id]);
  const { byStudent: attendanceByStudent, loading: attLoading } = useAllAttendance([student.id]);

  const score = computeAttitudeScore(disciplineByStudent?.[student?.id] ?? null);
  const absences = countAbsences(attendanceByStudent?.[student?.id] ?? null);
  const demerits = (disciplineByStudent?.[student?.id] ?? []).filter((d) => (d?.points ?? 0) < 0);
  const merits = (disciplineByStudent?.[student?.id] ?? []).filter((d) => (d?.points ?? 0) > 0);

  return (
    <Modal open onClose={onClose} title={student?.full_name ?? 'Alumno'} size="lg">
      <div className="mb-4 flex flex-wrap gap-4 items-center">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-full bg-blue-50 flex items-center justify-center text-blue-600 font-bold text-lg">
            {((student?.full_name ?? '?').charAt(0) ?? '?').toUpperCase()}
          </div>
          <div>
            <p className="text-sm text-gray-500">{gradeLabel(student?.grade ?? 0)} "{student?.section ?? '-'}"</p>
            {student?.status === 'inactive' && <Badge color="gray">Inactivo - {student?.inactive_reason ?? 'Sin motivo'}</Badge>}
          </div>
        </div>
        <div className="ml-auto flex gap-2">
          {student?.guardian_phone && (
            <>
              <a href={`tel:${student.guardian_phone}`} className="p-2 text-gray-600 border border-gray-200 rounded-lg hover:bg-gray-50">
                <Phone className="w-4 h-4" />
              </a>
              <a
                href={whatsappUrl(student.guardian_phone, `Buen día, le escribo respecto a ${student?.full_name ?? ''}.`)}
                target="_blank"
                rel="noopener noreferrer"
              >
                <Button variant="success" size="sm">
                  <MessageCircle className="w-4 h-4" /> WhatsApp
                </Button>
              </a>
            </>
          )}
        </div>
      </div>

      <div className="flex gap-1 mb-4 border-b border-gray-100">
        {(['info', 'history'] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${tab === t ? 'border-blue-600 text-blue-600' : 'border-transparent text-gray-500 hover:text-gray-700'}`}
          >
            {t === 'info' ? 'Información' : 'Historial'}
          </button>
        ))}
      </div>

      {tab === 'info' ? (
        <div className="grid grid-cols-2 gap-4">
          <InfoBox label="Puntaje de Actitud" value={`${score.toFixed(2)} / 20 (${scoreToLetter(score)})`} />
          <InfoBox label="Total de Faltas (F)" value={absences} />
          <InfoBox label="Deméritos" value={demerits.length} />
          <InfoBox label="Méritos" value={merits.length} />
          <InfoBox label="Celular Apoderado" value={student?.guardian_phone || 'No registrado'} />
          <InfoBox label="Fecha de Registro" value={formatDate((student?.created_at ?? '').slice(0, 10))} />
        </div>
      ) : (
        <div className="space-y-4">
          <div>
            <h4 className="text-sm font-semibold text-gray-900 mb-2">Historial de Asistencia</h4>
            {attLoading ? (
              <Skeleton className="h-20" />
            ) : ((attendanceByStudent?.[student?.id] ?? []).length === 0) ? (
              <EmptyState message="Sin registros de asistencia" />
            ) : (
              <div className="space-y-1.5 max-h-48 overflow-y-auto">
                {((attendanceByStudent?.[student?.id] ?? [])).map((a) => (
                  <div key={a?.id ?? Math.random()} className="flex items-center justify-between py-1.5 px-3 bg-gray-50 rounded-lg">
                    <span className="text-sm text-gray-600">{formatDate(a?.date ?? '')}</span>
                    <Badge color={a?.status === 'P' ? 'green' : a?.status === 'F' ? 'red' : a?.status === 'T' ? 'yellow' : 'blue'}>
                      {ATTENDANCE_LABELS[a?.status ?? 'P']}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </div>
          <div>
            <h4 className="text-sm font-semibold text-gray-900 mb-2">Historial de Deméritos y Méritos</h4>
            {discLoading ? (
              <Skeleton className="h-20" />
            ) : ((disciplineByStudent?.[student?.id] ?? []).length === 0) ? (
              <EmptyState message="Sin registros de disciplina" />
            ) : (
              <div className="space-y-1.5 max-h-48 overflow-y-auto">
                {((disciplineByStudent?.[student?.id] ?? [])).map((d) => (
                  <div key={d?.id ?? Math.random()} className="flex items-center justify-between py-1.5 px-3 bg-gray-50 rounded-lg">
                    <div>
                      <span className="text-sm text-gray-700">{d?.reason || 'Demérito'}</span>
                      <span className="text-xs text-gray-400 ml-2">{formatDate(d?.date ?? '')}</span>
                    </div>
                    <span className={`text-sm font-semibold ${(d?.points ?? 0) < 0 ? 'text-red-600' : 'text-green-600'}`}>
                      {(d?.points ?? 0) > 0 ? '+' : ''}{d?.points ?? 0}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </Modal>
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

// ============ Edit Student Modal ============
function EditStudentModal({ student, onClose, onSaved }: { student: Student; onClose: () => void; onSaved: () => Promise<void> }) {
  const [fullName, setFullName] = useState(student?.full_name ?? '');
  const [grade, setGrade] = useState<number>(student?.grade ?? 1);
  const [section, setSection] = useState<string>(student?.section ?? 'A');
  const [guardianPhone, setGuardianPhone] = useState(student?.guardian_phone ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSave = async () => {
    if (!fullName.trim()) {
      setError('El nombre es obligatorio.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await updateStudent(student.id, {
        full_name: fullName.trim(),
        grade,
        section,
        guardian_phone: guardianPhone.trim() || null,
      });
      await onSaved();
    } catch {
      setError('Ocurrió un error al guardar. Intenta nuevamente.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open onClose={onClose} title="Editar Alumno" size="md">
      <div className="space-y-4">
        {error && <div className="p-3 bg-red-50 text-red-700 text-sm rounded-lg">{error}</div>}
        <div>
          <label className="block text-xs font-medium text-gray-700 mb-1">Apellidos y nombres</label>
          <input
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">Grado</label>
            <select
              value={grade}
              onChange={(e) => setGrade(Number(e.target.value))}
              className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              {GRADES.map((g) => <option key={g} value={g}>{gradeLabel(g)}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">Sección</label>
            <select
              value={section}
              onChange={(e) => setSection(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              {SECTIONS.map((s) => <option key={s} value={s}>Sección {s}</option>)}
            </select>
          </div>
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-700 mb-1">Celular del Apoderado</label>
          <input
            value={guardianPhone}
            onChange={(e) => setGuardianPhone(e.target.value)}
            placeholder="Ej: 999 888 777"
            className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
        <div className="flex justify-end gap-3 pt-2">
          <Button variant="secondary" onClick={onClose} disabled={saving}>Cancelar</Button>
          <Button onClick={handleSave} disabled={saving}>
            {saving ? 'Guardando...' : 'Guardar Cambios'}
          </Button>
        </div>
      </div>
    </Modal>
  );
}

// ============ Add Student Modal ============
function AddStudentModal({ onClose, onSaved }: { onClose: () => void; onSaved: () => Promise<void> }) {
  const [fullName, setFullName] = useState('');
  const [grade, setGrade] = useState<number>(1);
  const [section, setSection] = useState<string>('A');
  const [guardianPhone, setGuardianPhone] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSave = async () => {
    if (!fullName.trim()) {
      setError('El nombre es obligatorio.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await insertStudents([{
        full_name: fullName.trim(),
        grade,
        section,
        guardian_phone: guardianPhone.trim() || null,
        status: 'active',
      }]);
      await onSaved();
    } catch {
      setError('Ocurrió un error al inscribir al alumno. Intenta nuevamente.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open onClose={onClose} title="Agregar Alumno Manualmente" size="md">
      <div className="space-y-4">
        {error && <div className="p-3 bg-red-50 text-red-700 text-sm rounded-lg">{error}</div>}
        <div>
          <label className="block text-xs font-medium text-gray-700 mb-1">Apellidos y nombres</label>
          <input
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Ej: García Pérez, María Fernanda"
            className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            autoFocus
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">Grado</label>
            <select
              value={grade}
              onChange={(e) => setGrade(Number(e.target.value))}
              className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              {GRADES.map((g) => <option key={g} value={g}>{gradeLabel(g)}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">Sección</label>
            <select
              value={section}
              onChange={(e) => setSection(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              {SECTIONS.map((s) => <option key={s} value={s}>Sección {s}</option>)}
            </select>
          </div>
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-700 mb-1">Celular del Apoderado</label>
          <input
            value={guardianPhone}
            onChange={(e) => setGuardianPhone(e.target.value)}
            placeholder="Ej: 999 888 777"
            className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
        <div className="flex justify-end gap-3 pt-2">
          <Button variant="secondary" onClick={onClose} disabled={saving}>Cancelar</Button>
          <Button onClick={handleSave} disabled={saving}>
            {saving ? 'Inscribiendo...' : 'Inscribir Alumno'}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
