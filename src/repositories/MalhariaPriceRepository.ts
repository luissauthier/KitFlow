import type { MalhariaPriceOverride, MalhariaPriceOverrideInput } from '@/types';

export interface MalhariaPriceRepository {
  getByMalharia(malhariaId: string): Promise<MalhariaPriceOverride[]>;
  getOverride(malhariaId: string, tipoServicoId: string): Promise<MalhariaPriceOverride | undefined>;
  upsert(input: MalhariaPriceOverrideInput): Promise<MalhariaPriceOverride>;
  remove(id: string): Promise<void>;
  removeByMalharia(malhariaId: string): Promise<void>;
}
