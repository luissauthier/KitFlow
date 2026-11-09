import type { OrderRevision, OrderRevisionInput } from '@/types';
import type { OrderRevisionRepository } from '../OrderRevisionRepository';
import { apiJson, qs } from './client';

export class HttpOrderRevisionRepository implements OrderRevisionRepository {
  getByOrder(pedidoId: string): Promise<OrderRevision[]> {
    return apiJson(`/order-revisions${qs({ pedidoId })}`);
  }

  create(input: OrderRevisionInput): Promise<OrderRevision> {
    return apiJson('/order-revisions', { method: 'POST', json: input });
  }

  update(id: string, input: Partial<Pick<OrderRevisionInput, 'descricao'>>): Promise<OrderRevision> {
    return apiJson(`/order-revisions/${id}`, { method: 'PATCH', json: input });
  }

  async remove(id: string): Promise<void> {
    await apiJson(`/order-revisions/${id}`, { method: 'DELETE' });
  }

  async removeByOrder(pedidoId: string): Promise<void> {
    await apiJson(`/order-revisions${qs({ pedidoId })}`, { method: 'DELETE' });
  }

  async countByOrder(pedidoId: string): Promise<number> {
    const items = await this.getByOrder(pedidoId);
    return items.length;
  }
}
