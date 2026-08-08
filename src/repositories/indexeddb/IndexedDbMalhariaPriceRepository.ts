import { db } from '@/db';
import type { MalhariaPriceOverride, MalhariaPriceOverrideInput } from '@/types';
import { createId } from '@/utils';
import type { MalhariaPriceRepository } from '../MalhariaPriceRepository';

export class IndexedDbMalhariaPriceRepository implements MalhariaPriceRepository {
  async getByMalharia(malhariaId: string): Promise<MalhariaPriceOverride[]> {
    return db.malhariaPrices.where('malhariaId').equals(malhariaId).toArray();
  }

  async getOverride(
    malhariaId: string,
    tipoServicoId: string,
  ): Promise<MalhariaPriceOverride | undefined> {
    return db.malhariaPrices
      .where('[malhariaId+tipoServicoId]')
      .equals([malhariaId, tipoServicoId])
      .first();
  }

  async upsert(input: MalhariaPriceOverrideInput): Promise<MalhariaPriceOverride> {
    const existing = await this.getOverride(input.malhariaId, input.tipoServicoId);
    const entity: MalhariaPriceOverride = existing
      ? { ...existing, ...input, id: existing.id }
      : { ...input, id: createId('mprice') };
    await db.malhariaPrices.put(entity);
    return entity;
  }

  async remove(id: string): Promise<void> {
    await db.malhariaPrices.delete(id);
  }

  async removeByMalharia(malhariaId: string): Promise<void> {
    await db.malhariaPrices.where('malhariaId').equals(malhariaId).delete();
  }
}
