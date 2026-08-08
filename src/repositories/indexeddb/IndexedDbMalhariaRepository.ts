import { db } from '@/db';
import type { Malharia, MalhariaInput } from '@/types';
import { createId, nowIso } from '@/utils';
import type { MalhariaRepository } from '../MalhariaRepository';

export class IndexedDbMalhariaRepository implements MalhariaRepository {
  async getAll(includeArchived = false): Promise<Malharia[]> {
    const all = await db.malharias.orderBy('nome').toArray();
    return includeArchived ? all : all.filter((item) => !item.arquivado);
  }

  async getById(id: string): Promise<Malharia | undefined> {
    return db.malharias.get(id);
  }

  async create(input: MalhariaInput): Promise<Malharia> {
    const entity: Malharia = {
      ...input,
      id: createId('mal'),
      arquivado: input.arquivado ?? false,
      dataCadastro: nowIso(),
    };
    await db.malharias.add(entity);
    return entity;
  }

  async update(id: string, input: Partial<MalhariaInput>): Promise<Malharia> {
    const existing = await db.malharias.get(id);
    if (!existing) throw new Error('Malharia não encontrada.');
    const updated: Malharia = { ...existing, ...input, id };
    await db.malharias.put(updated);
    return updated;
  }

  async archive(id: string): Promise<void> {
    await this.update(id, { arquivado: true, ativo: false });
  }

  async unarchive(id: string): Promise<void> {
    await this.update(id, { arquivado: false, ativo: true });
  }

  async remove(id: string): Promise<void> {
    const orders = await db.orders.where('malhariaId').equals(id).count();
    if (orders > 0) {
      throw new Error('Não é possível excluir uma malharia com pedidos. Arquive-a.');
    }
    const teams = await db.teams.where('malhariaId').equals(id).count();
    if (teams > 0) {
      throw new Error('Não é possível excluir uma malharia com times. Arquive-a.');
    }
    await db.transaction('rw', db.malharias, db.malhariaPrices, async () => {
      await db.malhariaPrices.where('malhariaId').equals(id).delete();
      await db.malharias.delete(id);
    });
  }
}
