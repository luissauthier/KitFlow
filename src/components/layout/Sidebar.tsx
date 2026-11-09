import { NavLink } from 'react-router-dom';
import {
  Building2,
  ClipboardList,
  FileBarChart2,
  LayoutDashboard,
  PlusCircle,
  Settings,
  Shirt,
  Tags,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { cn } from '@/utils';
import { Button } from '@/components/ui';
import { dataBackend } from '@/repositories';

const navItems = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/orders', label: 'Pedidos', icon: ClipboardList },
  { to: '/orders/new', label: 'Novo pedido', icon: PlusCircle },
  { to: '/malharias', label: 'Malharias', icon: Building2 },
  { to: '/teams', label: 'Times', icon: Users },
  { to: '/finance', label: 'Financeiro', icon: Wallet },
  { to: '/reports', label: 'Relatórios', icon: FileBarChart2 },
  { to: '/services', label: 'Serviços e preços', icon: Tags },
  { to: '/settings', label: 'Configurações', icon: Settings },
];

interface SidebarProps {
  open: boolean;
  onClose: () => void;
  systemName: string;
}

export function Sidebar({ open, onClose, systemName }: SidebarProps) {
  return (
    <>
      <div
        className={cn(
          'fixed inset-0 z-40 bg-ink-950/40 transition-opacity lg:hidden',
          open ? 'opacity-100' : 'pointer-events-none opacity-0',
        )}
        onClick={onClose}
      />

      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-50 flex w-[var(--sidebar-width)] flex-col border-r border-ink-200 bg-white/95 backdrop-blur',
          'transition-transform duration-200 lg:translate-x-0',
          open ? 'translate-x-0' : '-translate-x-full',
        )}
      >
        <div className="flex h-16 items-center justify-between gap-3 border-b border-ink-100 px-5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-700 text-white shadow-sm shadow-brand-700/30">
              <Shirt className="h-4 w-4" />
            </div>
            <div>
              <p className="text-sm font-semibold text-ink-950">{systemName}</p>
              <p className="text-[11px] tracking-wide text-ink-400 uppercase">Operações</p>
            </div>
          </div>
          <Button variant="ghost" size="sm" className="lg:hidden" onClick={onClose} aria-label="Fechar menu">
            <X className="h-4 w-4" />
          </Button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/orders' || item.to === '/dashboard'}
                onClick={onClose}
                className={({ isActive }) =>
                  cn(
                    'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors',
                    isActive
                      ? 'bg-brand-50 text-brand-800'
                      : 'text-ink-600 hover:bg-ink-50 hover:text-ink-900',
                  )
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                {item.label}
              </NavLink>
            );
          })}
        </nav>

        <div className="border-t border-ink-100 px-4 py-4">
          <p className="text-xs text-ink-400">
            Persistência local · {dataBackend === 'http' ? 'SQLite' : 'IndexedDB'}
          </p>
        </div>
      </aside>
    </>
  );
}
