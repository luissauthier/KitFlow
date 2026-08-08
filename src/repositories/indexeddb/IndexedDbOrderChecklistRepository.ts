import { DEFAULT_SETTINGS, db } from '@/db';
import type { OrderChecklistItem, OrderChecklistItemInput } from '@/types';
import { createId, nowIso } from '@/utils';
import type { OrderChecklistRepository } from '../OrderChecklistRepository';

export class IndexedDbOrderChecklistRepository implements OrderChecklistRepository {
  async getByOrder(pedidoId: string): Promise<OrderChecklistItem[]> {
    return db.orderChecklist.where('pedidoId').equals(pedidoId).sortBy('ordem');
  }

  async ensureForOrder(pedidoId: string): Promise<OrderChecklistItem[]> {
    const existing = await this.getByOrder(pedidoId);
    if (existing.length > 0) return existing;

    const settings = (await db.settings.get('app')) ?? DEFAULT_SETTINGS;
    const template = settings.checklistTemplate?.length
      ? settings.checklistTemplate
      : DEFAULT_SETTINGS.checklistTemplate;

    const items: OrderChecklistItem[] = template.map((item, index) => ({
      id: createId('chk'),
      pedidoId,
      key: item.key,
      label: item.label,
      obrigatorio: item.obrigatorio,
      concluido: false,
      ordem: index,
    }));
    if (items.length > 0) await db.orderChecklist.bulkAdd(items);
    return items;
  }

  async toggle(id: string, concluido: boolean): Promise<OrderChecklistItem> {
    const existing = await db.orderChecklist.get(id);
    if (!existing) throw new Error('Item de checklist não encontrado.');
    const updated: OrderChecklistItem = {
      ...existing,
      concluido,
      dataConclusao: concluido ? nowIso() : undefined,
    };
    await db.orderChecklist.put(updated);
    return updated;
  }

  async replaceForOrder(
    pedidoId: string,
    items: OrderChecklistItemInput[],
  ): Promise<OrderChecklistItem[]> {
    return db.transaction('rw', db.orderChecklist, async () => {
      await db.orderChecklist.where('pedidoId').equals(pedidoId).delete();
      const entities: OrderChecklistItem[] = items.map((item, index) => ({
        ...item,
        id: createId('chk'),
        pedidoId,
        ordem: item.ordem ?? index,
      }));
      if (entities.length > 0) await db.orderChecklist.bulkAdd(entities);
      return entities;
    });
  }

  async removeByOrder(pedidoId: string): Promise<void> {
    await db.orderChecklist.where('pedidoId').equals(pedidoId).delete();
  }
}
