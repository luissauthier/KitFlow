import { useCallback, useEffect, useState } from 'react';
import { repositories } from '@/repositories';
import type { Malharia, MalhariaInput } from '@/types';

export function useMalharias(includeArchived = false) {
  const [items, setItems] = useState<Malharia[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const data = await repositories.malharias.getAll(includeArchived);
      setItems(data);
    } finally {
      setLoading(false);
    }
  }, [includeArchived]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const create = async (input: MalhariaInput) => {
    const created = await repositories.malharias.create(input);
    await refresh();
    return created;
  };

  const update = async (id: string, input: Partial<MalhariaInput>) => {
    const updated = await repositories.malharias.update(id, input);
    await refresh();
    return updated;
  };

  const remove = async (id: string) => {
    await repositories.malharias.remove(id);
    await refresh();
  };

  const archive = async (id: string) => {
    await repositories.malharias.archive(id);
    await refresh();
  };

  const unarchive = async (id: string) => {
    await repositories.malharias.unarchive(id);
    await refresh();
  };

  return { items, loading, refresh, create, update, remove, archive, unarchive };
}
