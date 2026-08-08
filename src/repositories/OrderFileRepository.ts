import type { OrderFile, OrderFileInput } from '@/types';

export interface OrderFileRepository {
  getByOrder(pedidoId: string): Promise<OrderFile[]>;
  getByTeamModeloFinal(timeId: string): Promise<OrderFile[]>;
  create(input: OrderFileInput): Promise<OrderFile>;
  update(id: string, input: Partial<Omit<OrderFileInput, 'blob'>> & { blob?: Blob }): Promise<OrderFile>;
  remove(id: string): Promise<void>;
  removeByOrder(pedidoId: string): Promise<void>;
}
