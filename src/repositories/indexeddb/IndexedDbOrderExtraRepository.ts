import { db } from '@/db';
import type { OrderExtraLine, OrderExtraLineInput } from '@/types';
import { createId } from '@/utils';
import type { OrderExtraRepository } from '../ServiceExtraRepository';

export class IndexedDbOrderExtraRepository implements OrderExtraRepository {
  async getByOrder(pedidoId: string): Promise<OrderExtraLine[]> {
    return db.orderExtras.where('pedidoId').equals(pedidoId).sortBy('ordem');
  }

  async replaceForOrder(
    pedidoId: string,
    lines: Omit<OrderExtraLineInput, 'pedidoId'>[],
  ): Promise<OrderExtraLine[]> {
    return db.transaction('rw', db.orderExtras, async () => {
      await db.orderExtras.where('pedidoId').equals(pedidoId).delete();
      const entities: OrderExtraLine[] = lines.map((line, index) => ({
        ...line,
        id: createId('oextra'),
        pedidoId,
        quantidade: Math.max(1, line.quantidade || 1),
        ordem: line.ordem ?? index,
      }));
      if (entities.length > 0) await db.orderExtras.bulkAdd(entities);
      return entities;
    });
  }

  async removeByOrder(pedidoId: string): Promise<void> {
    await db.orderExtras.where('pedidoId').equals(pedidoId).delete();
  }
}
