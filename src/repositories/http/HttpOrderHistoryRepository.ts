import type { OrderHistoryEvent, OrderHistoryInput } from '@/types';
import type { OrderHistoryRepository } from '../OrderHistoryRepository';
import { apiJson, qs } from './client';

export class HttpOrderHistoryRepository implements OrderHistoryRepository {
  getByOrder(pedidoId: string): Promise<OrderHistoryEvent[]> {
    return apiJson(`/order-history${qs({ pedidoId })}`);
  }

  add(input: OrderHistoryInput): Promise<OrderHistoryEvent> {
    return apiJson('/order-history', { method: 'POST', json: input });
  }

  async removeByOrder(pedidoId: string): Promise<void> {
    await apiJson(`/order-history${qs({ pedidoId })}`, { method: 'DELETE' });
  }
}
