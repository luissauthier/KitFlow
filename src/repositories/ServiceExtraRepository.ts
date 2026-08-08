import type { OrderExtraLine, OrderExtraLineInput, ServiceExtra, ServiceExtraInput } from '@/types';

export interface ServiceExtraRepository {
  getAll(includeInactive?: boolean): Promise<ServiceExtra[]>;
  getActive(): Promise<ServiceExtra[]>;
  create(input: ServiceExtraInput): Promise<ServiceExtra>;
  update(id: string, input: Partial<ServiceExtraInput>): Promise<ServiceExtra>;
  remove(id: string): Promise<void>;
}

export interface OrderExtraRepository {
  getByOrder(pedidoId: string): Promise<OrderExtraLine[]>;
  replaceForOrder(pedidoId: string, lines: Omit<OrderExtraLineInput, 'pedidoId'>[]): Promise<OrderExtraLine[]>;
  removeByOrder(pedidoId: string): Promise<void>;
}
