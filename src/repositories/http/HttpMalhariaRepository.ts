import type { Malharia, MalhariaInput } from '@/types';
import type { MalhariaRepository } from '../MalhariaRepository';
import { apiJson, qs } from './client';

export class HttpMalhariaRepository implements MalhariaRepository {
  getAll(includeArchived = false): Promise<Malharia[]> {
    return apiJson(`/malharias${qs({ includeArchived })}`);
  }

  async getById(id: string): Promise<Malharia | undefined> {
    try {
      return await apiJson<Malharia>(`/malharias/${id}`);
    } catch {
      return undefined;
    }
  }

  create(input: MalhariaInput): Promise<Malharia> {
    return apiJson('/malharias', { method: 'POST', json: input });
  }

  update(id: string, input: Partial<MalhariaInput>): Promise<Malharia> {
    return apiJson(`/malharias/${id}`, { method: 'PATCH', json: input });
  }

  async archive(id: string): Promise<void> {
    await apiJson(`/malharias/${id}/archive`, { method: 'POST' });
  }

  async unarchive(id: string): Promise<void> {
    await apiJson(`/malharias/${id}/unarchive`, { method: 'POST' });
  }

  async remove(id: string): Promise<void> {
    await apiJson(`/malharias/${id}`, { method: 'DELETE' });
  }
}
