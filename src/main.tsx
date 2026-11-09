import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { HashRouter } from 'react-router-dom';
import App from './App';
import { ToastProvider } from '@/components/ui';
import { ensureDatabaseSeeded } from '@/db';
import { dataBackend, repositories } from '@/repositories';
import { applyTheme } from '@/utils';
import './index.css';

async function ensureHttpBackend(): Promise<void> {
  const health = await fetch('/api/health');
  if (!health.ok) {
    throw new Error('API local indisponível. Rode `npm run dev` (sobe UI + API).');
  }
  const seed = await fetch('/api/seed/ensure', { method: 'POST' });
  if (!seed.ok) {
    throw new Error('Falha ao inicializar o banco SQLite local.');
  }
}

function Bootstrap() {
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      try {
        if (dataBackend === 'http') {
          await ensureHttpBackend();
        } else {
          await ensureDatabaseSeeded();
        }
        const settings = await repositories.settings.get();
        applyTheme(settings.theme ?? 'light');
        setReady(true);
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : 'Falha ao inicializar o banco local.');
      }
    })();
  }, []);

  if (error) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-canvas p-6">
        <div className="max-w-md rounded-2xl border border-red-200 bg-white p-6 text-center">
          <h1 className="text-lg font-semibold text-ink-900">Erro ao iniciar</h1>
          <p className="mt-2 text-sm text-ink-600">{error}</p>
        </div>
      </div>
    );
  }

  if (!ready) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-canvas">
        <div className="rounded-2xl border border-ink-200 bg-white px-6 py-4 text-sm text-ink-600 shadow-sm">
          Inicializando KitFlow...
        </div>
      </div>
    );
  }

  return (
    <HashRouter>
      <ToastProvider>
        <App />
      </ToastProvider>
    </HashRouter>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Bootstrap />
  </StrictMode>,
);
