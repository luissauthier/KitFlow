import { useEffect, useMemo, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { Button, Input } from '@/components/ui';
import { repositories } from '@/repositories';
import type { Order } from '@/types';
import { cn } from '@/utils';

type OrderOriginalPickerProps = {
  valueId?: string;
  excludeId?: string;
  disabled?: boolean;
  label?: string;
  hint?: string;
  error?: string;
  onSelect: (order: Order | null) => void;
};

function orderLabel(order: Order): string {
  return `${order.codigoPedido} — ${order.nomeProjeto}`;
}

export function OrderOriginalPicker({
  valueId,
  excludeId,
  disabled,
  label = 'Reposição de…',
  hint = 'Busque pelo código (PED-0002) ou nome do projeto. Opcional.',
  error,
  onSelect,
}: OrderOriginalPickerProps) {
  const [orders, setOrders] = useState<Order[]>([]);
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<Order | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    void repositories.orders.getAll(true).then((data) => {
      if (!cancelled) setOrders(data);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!valueId) {
      setSelected(null);
      return;
    }
    const found = orders.find((o) => o.id === valueId);
    if (found) {
      setSelected(found);
      return;
    }
    let cancelled = false;
    void repositories.orders.getById(valueId).then((order) => {
      if (!cancelled) setSelected(order ?? null);
    });
    return () => {
      cancelled = true;
    };
  }, [valueId, orders]);

  useEffect(() => {
    const onDocClick = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const candidates = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = orders.filter((o) => o.id !== excludeId);
    if (!q) return list.slice(0, 8);
    return list
      .filter(
        (o) =>
          o.codigoPedido.toLowerCase().includes(q) ||
          o.nomeProjeto.toLowerCase().includes(q),
      )
      .slice(0, 12);
  }, [orders, query, excludeId]);

  const pick = (order: Order) => {
    setSelected(order);
    setQuery('');
    setOpen(false);
    onSelect(order);
  };

  const clear = () => {
    setSelected(null);
    setQuery('');
    setOpen(false);
    onSelect(null);
  };

  const tryResolveTyped = () => {
    const q = query.trim().toLowerCase();
    if (!q) return;
    const exact = candidates.filter(
      (o) => o.codigoPedido.toLowerCase() === q || o.codigoPedido.toLowerCase() === q.replace(/\s/g, ''),
    );
    if (exact.length === 1) {
      pick(exact[0]);
      return;
    }
    if (candidates.length === 1) pick(candidates[0]);
  };

  return (
    <div ref={rootRef} className="relative sm:col-span-2">
      {selected ? (
        <div className="flex flex-col gap-1.5 text-sm">
          {label ? <span className="font-medium text-ink-700">{label}</span> : null}
          <div className="flex h-10 items-center justify-between gap-2 rounded-lg border border-ink-200 bg-ink-50 px-3">
            <span className="truncate font-medium text-ink-900">{orderLabel(selected)}</span>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={disabled}
              aria-label="Limpar vínculo de reposição"
              onClick={clear}
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
          {hint ? <span className="text-xs text-ink-500">{hint}</span> : null}
          {error ? <span className="text-xs text-danger">{error}</span> : null}
        </div>
      ) : (
        <>
          <Input
            label={label}
            hint={error ? undefined : hint}
            error={error}
            value={query}
            disabled={disabled}
            placeholder="Ex.: PED-0002 ou nome do projeto"
            autoComplete="off"
            onFocus={() => setOpen(true)}
            onChange={(e) => {
              setQuery(e.target.value);
              setOpen(true);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                tryResolveTyped();
              }
              if (e.key === 'Escape') setOpen(false);
            }}
            onBlur={() => {
              window.setTimeout(() => tryResolveTyped(), 120);
            }}
          />
          {open && candidates.length > 0 ? (
            <ul
              className={cn(
                'absolute z-20 mt-1 max-h-56 w-full overflow-auto rounded-lg border border-ink-200',
                'bg-white py-1 shadow-lg',
              )}
            >
              {candidates.map((order) => (
                <li key={order.id}>
                  <button
                    type="button"
                    className="flex w-full flex-col px-3 py-2 text-left text-sm hover:bg-brand-50"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => pick(order)}
                  >
                    <span className="font-mono text-xs font-medium text-brand-800">
                      {order.codigoPedido}
                    </span>
                    <span className="truncate text-ink-800">{order.nomeProjeto}</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
        </>
      )}
    </div>
  );
}
