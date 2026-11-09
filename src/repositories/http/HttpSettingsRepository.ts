import type { AppSettings, ProfileSettings } from '@/types';
import type { SettingsRepository } from '../SettingsRepository';
import { apiJson } from './client';

export class HttpSettingsRepository implements SettingsRepository {
  get(): Promise<AppSettings> {
    return apiJson('/settings');
  }

  update(partial: Partial<Omit<AppSettings, 'id'>>): Promise<AppSettings> {
    return apiJson('/settings', { method: 'PATCH', json: partial });
  }

  updateProfile(profile: ProfileSettings): Promise<AppSettings> {
    return apiJson('/settings/profile', { method: 'PATCH', json: profile });
  }

  async allocateNextOrderCode(): Promise<string> {
    const result = await apiJson<{ code: string }>('/settings/allocate-order-code', {
      method: 'POST',
    });
    return result.code;
  }
}
