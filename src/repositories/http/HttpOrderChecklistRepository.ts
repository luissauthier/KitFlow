import type { OrderChecklistItem, OrderChecklistItemInput } from '@/types';
import type { OrderChecklistRepository } from '../OrderChecklistRepository';
import { apiJson, qs } from './client';

export class HttpOrderChecklistRepository implements OrderChecklistRepository {
  getByOrder(pedidoId: string): Promise<OrderChecklistItem[]> {
    return apiJson(`/order-checklist${qs({ pedidoId })}`);
  }

  ensureForOrder(pedidoId: string): Promise<OrderChecklistItem[]> {
    return apiJson('/order-checklist/ensure', { method: 'POST', json: { pedidoId } });
  }

  toggle(id: string, concluido: boolean): Promise<OrderChecklistItem> {
    return apiJson(`/order-checklist/${id}/toggle`, { method: 'POST', json: { concluido } });
  }

  replaceForOrder(
    pedidoId: string,
    items: OrderChecklistItemInput[],
  ): Promise<OrderChecklistItem[]> {
    return apiJson('/order-checklist/replace', { method: 'PUT', json: { pedidoId, items } });
  }

  async removeByOrder(pedidoId: string): Promise<void> {
    await apiJson(`/order-checklist${qs({ pedidoId })}`, { method: 'DELETE' });
  }
}
