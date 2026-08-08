import { db } from '@/db';
import type { ServiceExtra, ServiceExtraInput } from '@/types';
import { createId } from '@/utils';
import type { ServiceExtraRepository } from '../ServiceExtraRepository';

export class IndexedDbServiceExtraRepository implements ServiceExtraRepository {
  async getAll(includeInactive = true): Promise<ServiceExtra[]> {
    const all = await db.serviceExtras.orderBy('ordem').toArray();
    return includeInactive ? all : all.filter((item) => item.ativo);
  }

  async getActive(): Promise<ServiceExtra[]> {
    return this.getAll(false);
  }

  async create(input: ServiceExtraInput): Promise<ServiceExtra> {
    const entity: ServiceExtra = { ...input, id: createId('extra') };
    await db.serviceExtras.add(entity);
    return entity;
  }

  async update(id: string, input: Partial<ServiceExtraInput>): Promise<ServiceExtra> {
    const existing = await db.serviceExtras.get(id);
    if (!existing) throw new Error('Extra não encontrado.');
    const updated: ServiceExtra = { ...existing, ...input, id };
    await db.serviceExtras.put(updated);
    return updated;
  }

  async remove(id: string): Promise<void> {
    await db.serviceExtras.delete(id);
  }
}
