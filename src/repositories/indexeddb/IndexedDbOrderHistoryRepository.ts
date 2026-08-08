import { db } from '@/db';
import type { OrderHistoryEvent, OrderHistoryInput } from '@/types';
import { createId, nowIso } from '@/utils';
import type { OrderHistoryRepository } from '../OrderHistoryRepository';

export class IndexedDbOrderHistoryRepository implements OrderHistoryRepository {
  async getByOrder(pedidoId: string): Promise<OrderHistoryEvent[]> {
    const items = await db.orderHistory.where('pedidoId').equals(pedidoId).toArray();
    return items.sort((a, b) => b.data.localeCompare(a.data));
  }

  async add(input: OrderHistoryInput): Promise<OrderHistoryEvent> {
    const entity: OrderHistoryEvent = {
      id: createId('hist'),
      pedidoId: input.pedidoId,
      tipo: input.tipo,
      mensagem: input.mensagem,
      de: input.de,
      para: input.para,
      data: input.data ?? nowIso(),
    };
    await db.orderHistory.add(entity);
    return entity;
  }

  async removeByOrder(pedidoId: string): Promise<void> {
    await db.orderHistory.where('pedidoId').equals(pedidoId).delete();
  }
}
