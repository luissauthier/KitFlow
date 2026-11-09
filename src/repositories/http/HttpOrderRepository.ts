import type { Order, OrderInput } from '@/types';
import type { OrderRepository } from '../OrderRepository';
import { apiJson, qs } from './client';

export class HttpOrderRepository implements OrderRepository {
  getAll(includeArchived = false): Promise<Order[]> {
    return apiJson(`/orders${qs({ includeArchived })}`);
  }

  async getById(id: string): Promise<Order | undefined> {
    try {
      return await apiJson<Order>(`/orders/${id}`);
    } catch {
      return undefined;
    }
  }

  async getByCodigo(codigoPedido: string): Promise<Order | undefined> {
    try {
      return await apiJson<Order>(`/orders/by-codigo/${encodeURIComponent(codigoPedido)}`);
    } catch {
      return undefined;
    }
  }

  create(input: OrderInput): Promise<Order> {
    return apiJson('/orders', { method: 'POST', json: input });
  }

  update(id: string, input: Partial<OrderInput>): Promise<Order> {
    const json: Record<string, unknown> = { ...input };
    if ('pedidoOriginalId' in input && input.pedidoOriginalId === undefined) {
      json.pedidoOriginalId = null;
    }
    return apiJson(`/orders/${id}`, { method: 'PATCH', json });
  }

  async archive(id: string): Promise<void> {
    await apiJson(`/orders/${id}/archive`, { method: 'POST' });
  }

  async unarchive(id: string): Promise<void> {
    await apiJson(`/orders/${id}/unarchive`, { method: 'POST' });
  }

  async remove(id: string): Promise<void> {
    await apiJson(`/orders/${id}`, { method: 'DELETE' });
  }
}
