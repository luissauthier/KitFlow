import type { OrderChecklistItem, OrderChecklistItemInput } from '@/types';

export interface OrderChecklistRepository {
  getByOrder(pedidoId: string): Promise<OrderChecklistItem[]>;
  ensureForOrder(pedidoId: string): Promise<OrderChecklistItem[]>;
  toggle(id: string, concluido: boolean): Promise<OrderChecklistItem>;
  replaceForOrder(pedidoId: string, items: OrderChecklistItemInput[]): Promise<OrderChecklistItem[]>;
  removeByOrder(pedidoId: string): Promise<void>;
}
