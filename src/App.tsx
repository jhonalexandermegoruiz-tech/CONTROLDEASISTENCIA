import { useState } from 'react';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { Sidebar, type View } from '@/components/Sidebar';
import { Dashboard } from '@/modules/Dashboard';
import { Directory } from '@/modules/Directory';
import { DailyControl } from '@/modules/DailyControl';
import { Reports } from '@/modules/Reports';
import { Administration } from '@/modules/Administration';

function App() {
  const [view, setView] = useState<View>('dashboard');

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-gray-50 flex">
        <Sidebar active={view} onChange={setView} />
        <main className="flex-1 overflow-x-hidden">
          <div className="p-6 lg:p-8 max-w-7xl mx-auto">
            {view === 'dashboard' && <Dashboard />}
            {view === 'directory' && <Directory />}
            {view === 'daily' && <DailyControl />}
            {view === 'reports' && <Reports />}
            {view === 'admin' && <Administration />}
          </div>
        </main>
      </div>
    </ErrorBoundary>
  );
}

export default App;
