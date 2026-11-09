import { db } from '@/db';
import type { OrderRevision, OrderRevisionInput } from '@/types';
import { createId, nowIso } from '@/utils';
import type { OrderRevisionRepository } from '../OrderRevisionRepository';

async function syncOrderRevisionCount(pedidoId: string): Promise<number> {
  const count = await db.orderRevisions.where('pedidoId').equals(pedidoId).count();
  const order = await db.orders.get(pedidoId);
  if (order) {
    await db.orders.put({
      ...order,
      revisoesUtilizadas: count,
      dataAtualizacao: nowIso(),
    });
  }
  return count;
}

export class IndexedDbOrderRevisionRepository implements OrderRevisionRepository {
  async getByOrder(pedidoId: string): Promise<OrderRevision[]> {
    return db.orderRevisions.where('pedidoId').equals(pedidoId).reverse().sortBy('dataCriacao');
  }

  async create(input: OrderRevisionInput): Promise<OrderRevision> {
    const now = nowIso();
    const entity: OrderRevision = {
      id: createId('rev'),
      pedidoId: input.pedidoId,
      descricao: input.descricao.trim(),
      dataCriacao: input.dataCriacao ?? now,
      dataAtualizacao: input.dataAtualizacao ?? now,
    };
    if (!entity.descricao) throw new Error('Descrição da revisão é obrigatória.');

    await db.transaction('rw', db.orderRevisions, db.orders, async () => {
      await db.orderRevisions.add(entity);
      await syncOrderRevisionCount(entity.pedidoId);
    });
    return entity;
  }

  async update(
    id: string,
    input: Partial<Pick<OrderRevisionInput, 'descricao'>>,
  ): Promise<OrderRevision> {
    const existing = await db.orderRevisions.get(id);
    if (!existing) throw new Error('Revisão não encontrada.');
    const descricao = input.descricao?.trim() ?? existing.descricao;
    if (!descricao) throw new Error('Descrição da revisão é obrigatória.');

    const updated: OrderRevision = {
      ...existing,
      descricao,
      dataAtualizacao: nowIso(),
    };
    await db.orderRevisions.put(updated);
    return updated;
  }

  async remove(id: string): Promise<void> {
    const existing = await db.orderRevisions.get(id);
    if (!existing) return;
    await db.transaction('rw', db.orderRevisions, db.orders, async () => {
      await db.orderRevisions.delete(id);
      await syncOrderRevisionCount(existing.pedidoId);
    });
  }

  async removeByOrder(pedidoId: string): Promise<void> {
    await db.orderRevisions.where('pedidoId').equals(pedidoId).delete();
  }

  async countByOrder(pedidoId: string): Promise<number> {
    return db.orderRevisions.where('pedidoId').equals(pedidoId).count();
  }
}
