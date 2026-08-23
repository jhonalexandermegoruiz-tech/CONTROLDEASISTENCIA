import { type ReactNode } from 'react';
import { LayoutDashboard, Users, ClipboardCheck, FileBarChart, Settings, GraduationCap } from 'lucide-react';
import { classNames } from '@/lib/utils';

export type View = 'dashboard' | 'directory' | 'daily' | 'reports' | 'admin';

interface NavItem {
  id: View;
  label: string;
  icon: typeof LayoutDashboard;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Panel de Alertas', icon: LayoutDashboard },
  { id: 'directory', label: 'Directorio de Alumnos', icon: Users },
  { id: 'daily', label: 'Control Diario', icon: ClipboardCheck },
  { id: 'reports', label: 'Reportes', icon: FileBarChart },
  { id: 'admin', label: 'Administración', icon: Settings },
];

export function Sidebar({ active, onChange }: { active: View; onChange: (v: View) => void }) {
  return (
    <aside className="w-64 bg-white border-r border-gray-200 flex flex-col h-screen sticky top-0">
      <div className="px-6 py-5 border-b border-gray-100">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-blue-600 flex items-center justify-center">
            <GraduationCap className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-sm font-bold text-gray-900 leading-tight">Control Escolar</h1>
            <p className="text-xs text-gray-500">Asistencia y Disciplina</p>
          </div>
        </div>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-1">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = active === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onChange(item.id)}
              className={classNames(
                'w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors relative',
                isActive ? 'text-blue-700 bg-blue-50' : 'text-gray-600 hover:bg-gray-50',
              )}
            >
              {isActive && (
                <span className="absolute left-0 top-1/2 -translate-y-1/2 h-6 w-1 bg-blue-600 rounded-r-full" />
              )}
              <Icon className={classNames('w-5 h-5', isActive ? 'text-blue-600' : 'text-gray-400')} />
              {item.label}
            </button>
          );
        })}
      </nav>

      <div className="px-6 py-4 border-t border-gray-100">
        <p className="text-xs text-gray-400">Sistema de Gestión Escolar</p>
      </div>
    </aside>
  );
}

export function PageHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
  return (
    <div className="flex items-start justify-between mb-6">
      <div>
        <h2 className="text-xl font-bold text-gray-900">{title}</h2>
        {subtitle && <p className="text-sm text-gray-500 mt-1">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}
