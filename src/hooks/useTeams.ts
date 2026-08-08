import { useCallback, useEffect, useState } from 'react';
import { repositories } from '@/repositories';
import type { Team, TeamInput } from '@/types';

export function useTeams(malhariaId?: string, includeArchived = false) {
  const [items, setItems] = useState<Team[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const data = malhariaId
        ? await repositories.teams.getByMalharia(malhariaId, includeArchived)
        : await repositories.teams.getAll(includeArchived);
      setItems(data);
    } finally {
      setLoading(false);
    }
  }, [malhariaId, includeArchived]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const create = async (input: TeamInput) => {
    const created = await repositories.teams.create(input);
    await refresh();
    return created;
  };

  const update = async (id: string, input: Partial<TeamInput>) => {
    const updated = await repositories.teams.update(id, input);
    await refresh();
    return updated;
  };

  const remove = async (id: string) => {
    await repositories.teams.remove(id);
    await refresh();
  };

  const archive = async (id: string) => {
    await repositories.teams.archive(id);
    await refresh();
  };

  const unarchive = async (id: string) => {
    await repositories.teams.unarchive(id);
    await refresh();
  };

  return { items, loading, refresh, create, update, remove, archive, unarchive };
}
