import type { OrderRevision, OrderRevisionInput } from '@/types';

export interface OrderRevisionRepository {
  getByOrder(pedidoId: string): Promise<OrderRevision[]>;
  create(input: OrderRevisionInput): Promise<OrderRevision>;
  update(id: string, input: Partial<Pick<OrderRevisionInput, 'descricao'>>): Promise<OrderRevision>;
  remove(id: string): Promise<void>;
  removeByOrder(pedidoId: string): Promise<void>;
  countByOrder(pedidoId: string): Promise<number>;
}
