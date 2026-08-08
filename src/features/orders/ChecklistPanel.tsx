import { useEffect, useMemo, useState } from 'react';
import { Button, useToast } from '@/components/ui';
import { repositories } from '@/repositories';
import type { OrderChecklistItem } from '@/types';

interface ChecklistPanelProps {
  pedidoId: string;
  onChanged?: () => void;
}

export function ChecklistPanel({ pedidoId, onChanged }: ChecklistPanelProps) {
  const toast = useToast();
  const [items, setItems] = useState<OrderChecklistItem[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = async () => {
    setLoading(true);
    try {
      setItems(await repositories.orderChecklist.ensureForOrder(pedidoId));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void refresh();
  }, [pedidoId]);

  const pendingRequired = useMemo(
    () => items.filter((item) => item.obrigatorio && !item.concluido),
    [items],
  );

  const handleToggle = async (item: OrderChecklistItem) => {
    try {
      const updated = await repositories.orderChecklist.toggle(item.id, !item.concluido);
      setItems((current) => current.map((row) => (row.id === item.id ? updated : row)));
      onChanged?.();
    } catch (error) {
      toast.error('Erro no checklist', error instanceof Error ? error.message : undefined);
    }
  };

  if (loading) return <p className="text-sm text-ink-500">Carregando checklist...</p>;

  return (
    <div className="space-y-3">
      <div>
        <h3 className="text-base font-semibold text-ink-900">Checklist</h3>
        <p className="text-sm text-ink-500">
          {pendingRequired.length > 0
            ? `${pendingRequired.length} item(ns) obrigatório(s) pendente(s).`
            : 'Checklist obrigatório completo.'}
        </p>
      </div>
      <div className="space-y-2">
        {items.map((item) => (
          <label
            key={item.id}
            className="flex cursor-pointer items-start gap-3 rounded-xl border border-ink-100 px-3 py-2 hover:bg-ink-50"
          >
            <input
              type="checkbox"
              className="mt-1 h-4 w-4 rounded border-ink-300 text-brand-700"
              checked={item.concluido}
              onChange={() => void handleToggle(item)}
            />
            <span className="text-sm text-ink-800">
              {item.label}
              {item.obrigatorio ? (
                <span className="ml-2 text-xs text-amber-700">obrigatório</span>
              ) : null}
            </span>
          </label>
        ))}
      </div>
      <Button variant="outline" size="sm" onClick={() => void refresh()}>
        Recarregar
      </Button>
    </div>
  );
}

export async function getPendingRequiredChecklist(pedidoId: string): Promise<OrderChecklistItem[]> {
  const items = await repositories.orderChecklist.ensureForOrder(pedidoId);
  return items.filter((item) => item.obrigatorio && !item.concluido);
}
