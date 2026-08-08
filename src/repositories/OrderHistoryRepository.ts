import type { OrderHistoryEvent, OrderHistoryInput } from '@/types';

export interface OrderHistoryRepository {
  getByOrder(pedidoId: string): Promise<OrderHistoryEvent[]>;
  add(input: OrderHistoryInput): Promise<OrderHistoryEvent>;
  removeByOrder(pedidoId: string): Promise<void>;
}
