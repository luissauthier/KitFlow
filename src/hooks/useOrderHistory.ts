import { useCallback, useEffect, useState } from 'react';
import { repositories } from '@/repositories';
import type { OrderHistoryEvent, OrderHistoryInput } from '@/types';

export function useOrderHistory(pedidoId?: string) {
  const [items, setItems] = useState<OrderHistoryEvent[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    if (!pedidoId) {
      setItems([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const data = await repositories.orderHistory.getByOrder(pedidoId);
      setItems(data);
    } finally {
      setLoading(false);
    }
  }, [pedidoId]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const add = async (input: Omit<OrderHistoryInput, 'pedidoId'>) => {
    if (!pedidoId) throw new Error('Pedido inválido.');
    const created = await repositories.orderHistory.add({ ...input, pedidoId });
    await refresh();
    return created;
  };

  return { items, loading, refresh, add };
}
