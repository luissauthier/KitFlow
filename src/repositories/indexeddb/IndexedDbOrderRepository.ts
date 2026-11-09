import { db } from '@/db';
import type { Order, OrderInput } from '@/types';
import { createId, nowIso } from '@/utils';
import type { OrderRepository } from '../OrderRepository';
import { IndexedDbSettingsRepository } from './IndexedDbSettingsRepository';

function normalizeOrder(order: Order): Order {
  const shirtQty = Number.isFinite(order.camisetasQty) ? Number(order.camisetasQty) : Number(order.quantidade ?? 0);
  const shortsQty = Number.isFinite(order.calcoesQty) ? Number(order.calcoesQty) : 0;
  return {
    ...order,
    quantidade: Number.isFinite(order.quantidade) ? order.quantidade : shirtQty,
    camisetasQty: shirtQty,
    calcoesQty: shortsQty,
    moldesAdicionaisQty: Number.isFinite(order.moldesAdicionaisQty) ? Number(order.moldesAdicionaisQty) : 0,
    calcoesOnly: Boolean(order.calcoesOnly) || (shirtQty === 0 && shortsQty > 0),
    isReposicao: Boolean(order.isReposicao),
    revisoesIncluidas: order.revisoesIncluidas ?? 0,
    revisoesUtilizadas: order.revisoesUtilizadas ?? 0,
  };
}

export class IndexedDbOrderRepository implements OrderRepository {
  private readonly settingsRepo = new IndexedDbSettingsRepository();

  async getAll(includeArchived = false): Promise<Order[]> {
    const all = await db.orders.orderBy('dataCriacao').reverse().toArray();
    const normalized = all.map(normalizeOrder);
    return includeArchived ? normalized : normalized.filter((item) => !item.arquivado);
  }

  async getById(id: string): Promise<Order | undefined> {
    const order = await db.orders.get(id);
    return order ? normalizeOrder(order) : undefined;
  }

  async getByCodigo(codigoPedido: string): Promise<Order | undefined> {
    const order = await db.orders.where('codigoPedido').equals(codigoPedido).first();
    return order ? normalizeOrder(order) : undefined;
  }

  async create(input: OrderInput): Promise<Order> {
    const codigoPedido = input.codigoPedido ?? (await this.settingsRepo.allocateNextOrderCode());
    const now = nowIso();
    const entity: Order = {
      ...input,
      id: createId('ord'),
      codigoPedido,
      revisoesIncluidas: input.revisoesIncluidas ?? 0,
      revisoesUtilizadas: input.revisoesUtilizadas ?? 0,
      arquivado: input.arquivado ?? false,
      dataCriacao: now,
      dataAtualizacao: now,
    };
    await db.orders.add(entity);
    return entity;
  }

  async update(id: string, input: Partial<OrderInput>): Promise<Order> {
    const existing = await db.orders.get(id);
    if (!existing) throw new Error('Pedido não encontrado.');
    const updated: Order = normalizeOrder({
      ...existing,
      ...input,
      id,
      codigoPedido: existing.codigoPedido,
      dataAtualizacao: nowIso(),
    });
    if ('pedidoOriginalId' in input && input.pedidoOriginalId === undefined) {
      delete updated.pedidoOriginalId;
    }
    await db.orders.put(updated);
    return updated;
  }

  async archive(id: string): Promise<void> {
    await this.update(id, { arquivado: true });
  }

  async unarchive(id: string): Promise<void> {
    await this.update(id, { arquivado: false });
  }

  async remove(id: string): Promise<void> {
    await db.transaction(
      'rw',
      [
        db.orders,
        db.playerPieces,
        db.orderHistory,
        db.orderFiles,
        db.timeSessions,
        db.orderChecklist,
        db.orderExtras,
        db.orderRevisions,
      ],
      async () => {
        await db.playerPieces.where('pedidoId').equals(id).delete();
        await db.orderHistory.where('pedidoId').equals(id).delete();
        await db.orderFiles.where('pedidoId').equals(id).delete();
        await db.timeSessions.where('pedidoId').equals(id).delete();
        await db.orderChecklist.where('pedidoId').equals(id).delete();
        await db.orderExtras.where('pedidoId').equals(id).delete();
        await db.orderRevisions.where('pedidoId').equals(id).delete();
        await db.orders.delete(id);
      },
    );
  }
}
