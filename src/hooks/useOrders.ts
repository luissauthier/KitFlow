import { useCallback, useEffect, useState } from 'react';
import { repositories } from '@/repositories';
import type { Order, OrderInput } from '@/types';

export function useOrders(includeArchived = false) {
  const [items, setItems] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const data = await repositories.orders.getAll(includeArchived);
      setItems(data);
    } finally {
      setLoading(false);
    }
  }, [includeArchived]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const create = async (input: OrderInput) => {
    const created = await repositories.orders.create(input);
    await refresh();
    return created;
  };

  const update = async (id: string, input: Partial<OrderInput>) => {
    const updated = await repositories.orders.update(id, input);
    await refresh();
    return updated;
  };

  const remove = async (id: string) => {
    await repositories.orders.remove(id);
    await refresh();
  };

  const archive = async (id: string) => {
    await repositories.orders.archive(id);
    await refresh();
  };

  const unarchive = async (id: string) => {
    await repositories.orders.unarchive(id);
    await refresh();
  };

  return { items, loading, refresh, create, update, remove, archive, unarchive };
}
