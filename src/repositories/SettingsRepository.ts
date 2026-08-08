import type { AppSettings, ProfileSettings } from '@/types';

export interface SettingsRepository {
  get(): Promise<AppSettings>;
  update(partial: Partial<Omit<AppSettings, 'id'>>): Promise<AppSettings>;
  updateProfile(profile: ProfileSettings): Promise<AppSettings>;
  allocateNextOrderCode(): Promise<string>;
}
