import type { ServiceType, ServiceTypeInput } from '@/types';
import type { ServiceTypeRepository } from '../ServiceTypeRepository';
import { apiJson, qs } from './client';

export class HttpServiceTypeRepository implements ServiceTypeRepository {
  getAll(includeInactive = true): Promise<ServiceType[]> {
    return apiJson(`/service-types${qs({ includeInactive })}`);
  }

  getActive(): Promise<ServiceType[]> {
    return apiJson(`/service-types${qs({ includeInactive: false })}`);
  }

  async getById(id: string): Promise<ServiceType | undefined> {
    try {
      return await apiJson<ServiceType>(`/service-types/${id}`);
    } catch {
      return undefined;
    }
  }

  create(input: ServiceTypeInput): Promise<ServiceType> {
    return apiJson('/service-types', { method: 'POST', json: input });
  }

  update(id: string, input: Partial<ServiceTypeInput>): Promise<ServiceType> {
    return apiJson(`/service-types/${id}`, { method: 'PATCH', json: input });
  }

  async remove(id: string): Promise<void> {
    await apiJson(`/service-types/${id}`, { method: 'DELETE' });
  }
}
