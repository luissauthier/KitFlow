import { db } from '@/db';
import type { OrderFile, OrderFileInput } from '@/types';
import { createId, nowIso } from '@/utils';
import type { OrderFileRepository } from '../OrderFileRepository';

export class IndexedDbOrderFileRepository implements OrderFileRepository {
  async getByOrder(pedidoId: string): Promise<OrderFile[]> {
    return db.orderFiles.where('pedidoId').equals(pedidoId).reverse().sortBy('dataUpload');
  }

  async getByTeamModeloFinal(timeId: string): Promise<OrderFile[]> {
    const orders = await db.orders.where('timeId').equals(timeId).toArray();
    const orderIds = orders.map((o) => o.id);
    if (orderIds.length === 0) return [];
    const files = await db.orderFiles.where('categoria').equals('modelo_final').toArray();
    return files
      .filter((file) => orderIds.includes(file.pedidoId))
      .sort((a, b) => b.dataUpload.localeCompare(a.dataUpload));
  }

  async create(input: OrderFileInput): Promise<OrderFile> {
    const entity: OrderFile = {
      ...input,
      id: createId('file'),
      dataUpload: input.dataUpload ?? nowIso(),
    };
    await db.orderFiles.add(entity);
    return entity;
  }

  async update(
    id: string,
    input: Partial<Omit<OrderFileInput, 'blob'>> & { blob?: Blob },
  ): Promise<OrderFile> {
    const existing = await db.orderFiles.get(id);
    if (!existing) throw new Error('Arquivo não encontrado.');
    const updated: OrderFile = { ...existing, ...input, id };
    await db.orderFiles.put(updated);
    return updated;
  }

  async remove(id: string): Promise<void> {
    await db.orderFiles.delete(id);
  }

  async removeByOrder(pedidoId: string): Promise<void> {
    await db.orderFiles.where('pedidoId').equals(pedidoId).delete();
  }
}
