import type { OrderFile, OrderFileInput } from '@/types';
import type { OrderFileRepository } from '../OrderFileRepository';
import { apiBlob, apiForm, apiJson, qs } from './client';

type OrderFileMeta = Omit<OrderFile, 'blob'>;

async function withBlob(meta: OrderFileMeta): Promise<OrderFile> {
  const blob = await apiBlob(`/order-files/${meta.id}/content`);
  return { ...meta, blob };
}

export class HttpOrderFileRepository implements OrderFileRepository {
  async getByOrder(pedidoId: string): Promise<OrderFile[]> {
    const metas = await apiJson<OrderFileMeta[]>(`/order-files${qs({ pedidoId })}`);
    return Promise.all(metas.map(withBlob));
  }

  async getByTeamModeloFinal(timeId: string): Promise<OrderFile[]> {
    const metas = await apiJson<OrderFileMeta[]>(`/order-files/modelo-final${qs({ timeId })}`);
    return Promise.all(metas.map(withBlob));
  }

  async create(input: OrderFileInput): Promise<OrderFile> {
    const form = new FormData();
    form.set('pedidoId', input.pedidoId);
    form.set('categoria', input.categoria);
    if (input.observacao) form.set('observacao', input.observacao);
    if (input.dataUpload) form.set('dataUpload', input.dataUpload);
    form.set('file', input.blob, input.nome);
    const meta = await apiForm<OrderFileMeta>('/order-files', form);
    return { ...meta, blob: input.blob };
  }

  async update(
    id: string,
    input: Partial<Omit<OrderFileInput, 'blob'>> & { blob?: Blob },
  ): Promise<OrderFile> {
    if (input.blob) {
      const form = new FormData();
      if (input.nome) form.set('nome', input.nome);
      if (input.categoria) form.set('categoria', input.categoria);
      if (input.observacao !== undefined) form.set('observacao', input.observacao);
      form.set('file', input.blob, input.nome ?? 'file');
      const meta = await apiForm<OrderFileMeta>(`/order-files/${id}`, form, 'PATCH');
      return { ...meta, blob: input.blob };
    }
    const meta = await apiJson<OrderFileMeta>(`/order-files/${id}`, {
      method: 'PATCH',
      json: input,
    });
    return withBlob(meta);
  }

  async remove(id: string): Promise<void> {
    await apiJson(`/order-files/${id}`, { method: 'DELETE' });
  }

  async removeByOrder(pedidoId: string): Promise<void> {
    await apiJson(`/order-files${qs({ pedidoId })}`, { method: 'DELETE' });
  }
}
