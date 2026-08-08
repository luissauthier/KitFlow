import { useCallback, useEffect, useState } from 'react';
import { repositories } from '@/repositories';
import type { ServiceType, ServiceTypeInput } from '@/types';

export function useServiceTypes(includeInactive = true) {
  const [items, setItems] = useState<ServiceType[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const data = includeInactive
        ? await repositories.serviceTypes.getAll(true)
        : await repositories.serviceTypes.getActive();
      setItems(data);
    } finally {
      setLoading(false);
    }
  }, [includeInactive]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const create = async (input: ServiceTypeInput) => {
    const created = await repositories.serviceTypes.create(input);
    await refresh();
    return created;
  };

  const update = async (id: string, input: Partial<ServiceTypeInput>) => {
    const updated = await repositories.serviceTypes.update(id, input);
    await refresh();
    return updated;
  };

  const remove = async (id: string) => {
    await repositories.serviceTypes.remove(id);
    await refresh();
  };

  return { items, loading, refresh, create, update, remove };
}
