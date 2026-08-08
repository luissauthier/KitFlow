import type { ServiceType, ServiceTypeInput } from '@/types';

export interface ServiceTypeRepository {
  getAll(includeInactive?: boolean): Promise<ServiceType[]>;
  getActive(): Promise<ServiceType[]>;
  getById(id: string): Promise<ServiceType | undefined>;
  create(input: ServiceTypeInput): Promise<ServiceType>;
  update(id: string, input: Partial<ServiceTypeInput>): Promise<ServiceType>;
  remove(id: string): Promise<void>;
}
