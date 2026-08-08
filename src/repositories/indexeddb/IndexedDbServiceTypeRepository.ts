import { db } from '@/db';
import type { ServiceType, ServiceTypeInput } from '@/types';
import { createId } from '@/utils';
import type { ServiceTypeRepository } from '../ServiceTypeRepository';

export class IndexedDbServiceTypeRepository implements ServiceTypeRepository {
  async getAll(includeInactive = true): Promise<ServiceType[]> {
    const all = await db.serviceTypes.orderBy('ordem').toArray();
    return includeInactive ? all : all.filter((item) => item.ativo);
  }

  async getActive(): Promise<ServiceType[]> {
    return this.getAll(false);
  }

  async getById(id: string): Promise<ServiceType | undefined> {
    return db.serviceTypes.get(id);
  }

  async create(input: ServiceTypeInput): Promise<ServiceType> {
    const entity: ServiceType = {
      ...input,
      id: createId('svc'),
    };
    await db.serviceTypes.add(entity);
    return entity;
  }

  async update(id: string, input: Partial<ServiceTypeInput>): Promise<ServiceType> {
    const existing = await db.serviceTypes.get(id);
    if (!existing) throw new Error('Serviço não encontrado.');
    const updated: ServiceType = { ...existing, ...input, id };
    await db.serviceTypes.put(updated);
    return updated;
  }

  async remove(id: string): Promise<void> {
    const orders = await db.orders.where('tipoServicoId').equals(id).count();
    if (orders > 0) {
      throw new Error('Não é possível excluir um serviço já usado em pedidos. Desative-o.');
    }
    await db.serviceTypes.delete(id);
  }
}
