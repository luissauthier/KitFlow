import { useCallback, useEffect, useRef, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { Header } from '@/components/layout/Header';
import { Sidebar } from '@/components/layout/Sidebar';
import { useKeyboardShortcuts } from '@/hooks';
import { repositories } from '@/repositories';

const titles: Record<string, string> = {
  '/dashboard': 'Dashboard',
  '/orders': 'Pedidos',
  '/orders/new': 'Novo pedido',
  '/orders/board': 'Kanban',
  '/malharias': 'Malharias',
  '/teams': 'Times',
  '/services': 'Serviços e preços',
  '/finance': 'Financeiro',
  '/reports': 'Relatórios',
  '/settings': 'Configurações',
};

function resolveTitle(pathname: string): string {
  if (titles[pathname]) return titles[pathname];
  if (pathname.startsWith('/orders/')) return 'Detalhe do pedido';
  if (pathname.startsWith('/teams/')) return 'Detalhe do time';
  if (pathname.startsWith('/malharias/')) return 'Detalhe da malharia';
  return 'UniformFlow';
}

export function AppLayout() {
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [systemName, setSystemName] = useState('UniformFlow');
  const searchRef = useRef<HTMLInputElement>(null);

  const focusSearch = useCallback(() => {
    searchRef.current?.focus();
    searchRef.current?.select();
  }, []);

  useKeyboardShortcuts(focusSearch);

  useEffect(() => {
    void repositories.settings.get().then((settings) => {
      setSystemName(settings.systemName || 'UniformFlow');
    });
  }, [location.pathname]);

  useEffect(() => {
    setSidebarOpen(false);
  }, [location.pathname]);

  return (
    <div className="min-h-screen">
      <Sidebar
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        systemName={systemName}
      />
      <div className="lg:pl-[var(--sidebar-width)]">
        <Header
          title={resolveTitle(location.pathname)}
          onMenuClick={() => setSidebarOpen(true)}
          searchRef={searchRef}
        />
        <main className="px-4 py-6 md:px-6 md:py-8">
          <div className="mx-auto max-w-7xl">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
