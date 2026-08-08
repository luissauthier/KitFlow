import { useCallback, useEffect, useState } from 'react';
import { repositories } from '@/repositories';
import type { AppSettings, ProfileSettings } from '@/types';

export function useSettings() {
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const data = await repositories.settings.get();
      setSettings(data);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const update = async (partial: Partial<Omit<AppSettings, 'id'>>) => {
    const updated = await repositories.settings.update(partial);
    setSettings(updated);
    return updated;
  };

  const updateProfile = async (profile: ProfileSettings) => {
    const updated = await repositories.settings.updateProfile(profile);
    setSettings(updated);
    return updated;
  };

  return { settings, loading, refresh, update, updateProfile };
}
