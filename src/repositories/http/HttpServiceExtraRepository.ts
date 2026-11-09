import type { OrderExtraLine, OrderExtraLineInput, ServiceExtra, ServiceExtraInput } from '@/types';
import type { OrderExtraRepository, ServiceExtraRepository } from '../ServiceExtraRepository';
import { apiJson, qs } from './client';

export class HttpServiceExtraRepository implements ServiceExtraRepository {
  getAll(includeInactive = true): Promise<ServiceExtra[]> {
    return apiJson(`/service-extras${qs({ includeInactive })}`);
  }

  getActive(): Promise<ServiceExtra[]> {
    return apiJson(`/service-extras${qs({ includeInactive: false })}`);
  }

  create(input: ServiceExtraInput): Promise<ServiceExtra> {
    return apiJson('/service-extras', { method: 'POST', json: input });
  }

  update(id: string, input: Partial<ServiceExtraInput>): Promise<ServiceExtra> {
    return apiJson(`/service-extras/${id}`, { method: 'PATCH', json: input });
  }

  async remove(id: string): Promise<void> {
    await apiJson(`/service-extras/${id}`, { method: 'DELETE' });
  }
}

export class HttpOrderExtraRepository implements OrderExtraRepository {
  getByOrder(pedidoId: string): Promise<OrderExtraLine[]> {
    return apiJson(`/order-extras${qs({ pedidoId })}`);
  }

  replaceForOrder(
    pedidoId: string,
    lines: Omit<OrderExtraLineInput, 'pedidoId'>[],
  ): Promise<OrderExtraLine[]> {
    return apiJson('/order-extras/replace', { method: 'PUT', json: { pedidoId, lines } });
  }

  async removeByOrder(pedidoId: string): Promise<void> {
    await apiJson(`/order-extras${qs({ pedidoId })}`, { method: 'DELETE' });
  }
}
