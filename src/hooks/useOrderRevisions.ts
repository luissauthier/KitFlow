import { useCallback, useEffect, useState } from 'react';
import { repositories } from '@/repositories';
import type { OrderRevision, OrderRevisionInput } from '@/types';

export function useOrderRevisions(pedidoId?: string) {
  const [items, setItems] = useState<OrderRevision[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    if (!pedidoId) {
      setItems([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const data = await repositories.orderRevisions.getByOrder(pedidoId);
      setItems(data);
    } finally {
      setLoading(false);
    }
  }, [pedidoId]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const create = async (input: Omit<OrderRevisionInput, 'pedidoId'>) => {
    if (!pedidoId) throw new Error('Pedido inválido.');
    const created = await repositories.orderRevisions.create({ ...input, pedidoId });
    await refresh();
    return created;
  };

  const update = async (id: string, descricao: string) => {
    const updated = await repositories.orderRevisions.update(id, { descricao });
    await refresh();
    return updated;
  };

  const remove = async (id: string) => {
    await repositories.orderRevisions.remove(id);
    await refresh();
  };

  return { items, loading, refresh, create, update, remove };
}
