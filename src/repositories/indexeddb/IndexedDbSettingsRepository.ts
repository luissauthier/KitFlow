import { DEFAULT_SETTINGS, db } from '@/db';
import { formatOrderCode } from '@/services/orderCode';
import type { AppSettings, ProfileSettings } from '@/types';
import type { SettingsRepository } from '../SettingsRepository';

export class IndexedDbSettingsRepository implements SettingsRepository {
  async get(): Promise<AppSettings> {
    const existing = await db.settings.get('app');
    if (existing) {
      const normalized = {
        ...existing,
        orderPricing: existing.orderPricing ?? DEFAULT_SETTINGS.orderPricing,
      };
      if (!existing.orderPricing) await db.settings.put(normalized);
      return normalized;
    }
    await db.settings.put(DEFAULT_SETTINGS);
    return DEFAULT_SETTINGS;
  }

  async update(partial: Partial<Omit<AppSettings, 'id'>>): Promise<AppSettings> {
    const current = await this.get();
    const updated: AppSettings = { ...current, ...partial, id: 'app' };
    await db.settings.put(updated);
    return updated;
  }

  async updateProfile(profile: ProfileSettings): Promise<AppSettings> {
    return this.update({ profile });
  }

  async allocateNextOrderCode(): Promise<string> {
    return db.transaction('rw', db.settings, async () => {
      const current = (await db.settings.get('app')) ?? DEFAULT_SETTINGS;
      const sequence = current.nextOrderSequence;
      const code = formatOrderCode(sequence);
      await db.settings.put({
        ...current,
        id: 'app',
        nextOrderSequence: sequence + 1,
      });
      return code;
    });
  }
}
