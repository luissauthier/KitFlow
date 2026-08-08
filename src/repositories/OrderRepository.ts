import type { Order, OrderInput } from '@/types';

export interface OrderRepository {
  getAll(includeArchived?: boolean): Promise<Order[]>;
  getById(id: string): Promise<Order | undefined>;
  getByCodigo(codigoPedido: string): Promise<Order | undefined>;
  create(input: OrderInput): Promise<Order>;
  update(id: string, input: Partial<OrderInput>): Promise<Order>;
  archive(id: string): Promise<void>;
  unarchive(id: string): Promise<void>;
  remove(id: string): Promise<void>;
}
