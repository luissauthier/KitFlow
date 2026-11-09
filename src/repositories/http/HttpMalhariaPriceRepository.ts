import type { MalhariaPriceOverride, MalhariaPriceOverrideInput } from '@/types';
import type { MalhariaPriceRepository } from '../MalhariaPriceRepository';
import { apiJson, qs } from './client';

export class HttpMalhariaPriceRepository implements MalhariaPriceRepository {
  getByMalharia(malhariaId: string): Promise<MalhariaPriceOverride[]> {
    return apiJson(`/malharia-prices${qs({ malhariaId })}`);
  }

  async getOverride(
    malhariaId: string,
    tipoServicoId: string,
  ): Promise<MalhariaPriceOverride | undefined> {
    const result = await apiJson<MalhariaPriceOverride | null>(
      `/malharia-prices/override${qs({ malhariaId, tipoServicoId })}`,
    );
    return result ?? undefined;
  }

  upsert(input: MalhariaPriceOverrideInput): Promise<MalhariaPriceOverride> {
    return apiJson('/malharia-prices', { method: 'POST', json: input });
  }

  async remove(id: string): Promise<void> {
    await apiJson(`/malharia-prices/${id}`, { method: 'DELETE' });
  }

  async removeByMalharia(malhariaId: string): Promise<void> {
    await apiJson(`/malharia-prices${qs({ malhariaId })}`, { method: 'DELETE' });
  }
}
