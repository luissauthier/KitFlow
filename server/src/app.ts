import { Hono } from 'hono';
import { cors } from 'hono/cors';
import {
  SCHEMA_VERSION,
  clearAllTables,
  countTable,
  countWhere,
  db,
  deleteById,
  deleteWhere,
  getAllJson,
  getByIdJson,
  getWhereJson,
  parseJson,
  upsertJson,
} from './db.js';
import { ensureSeeded } from './seed.js';
import { DEFAULT_SETTINGS, DEFAULT_SERVICES } from './seed-data.js';
import {
  clearFilesDir,
  readFileBytes,
  removeFileIfExists,
  writeFileBytes,
} from './storage/files.js';
import { createId, formatOrderCode, minutesBetween, nowIso } from './util.js';

type JsonRecord = Record<string, unknown>;

export type AppSettings = typeof DEFAULT_SETTINGS & {
  profile: Record<string, unknown>;
  checklistTemplate: Array<{ key: string; label: string; obrigatorio: boolean }>;
};

function httpError(message: string, status = 400): Response {
  return Response.json({ error: message }, { status });
}

function normalizeOrder<T extends {
  revisoesIncluidas?: number;
  revisoesUtilizadas?: number;
  quantidade?: number;
  camisetasQty?: number;
  calcoesQty?: number;
  moldesAdicionaisQty?: number;
  calcoesOnly?: boolean;
  isReposicao?: boolean;
}>(order: T): T {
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

function syncOrderRevisionCount(pedidoId: string): number {
  const count = countWhere('order_revisions', 'pedido_id', pedidoId);
  const order = getByIdJson<JsonRecord>('orders', pedidoId);
  if (order) {
    const updated = normalizeOrder({
      ...order,
      revisoesUtilizadas: count,
      dataAtualizacao: nowIso(),
    });
    upsertJson('orders', pedidoId, updated);
  }
  return count;
}

export function createApp() {
  const app = new Hono();
  app.use('*', cors());

  app.get('/api/health', (c) =>
    c.json({
      ok: true,
      schemaVersion: SCHEMA_VERSION,
      backend: 'sqlite',
    }),
  );

  app.post('/api/seed/ensure', (c) => c.json(ensureSeeded()));

  // ---- settings ----
  app.get('/api/settings', (c) => {
    ensureSeeded();
    const settings = getByIdJson<AppSettings>('settings', 'app') ?? DEFAULT_SETTINGS;
    return c.json({ ...settings, orderPricing: settings.orderPricing ?? DEFAULT_SETTINGS.orderPricing });
  });

  app.patch('/api/settings', async (c) => {
    const partial = (await c.req.json()) as Partial<AppSettings>;
    const current = getByIdJson<AppSettings>('settings', 'app') ?? DEFAULT_SETTINGS;
    const updated = { ...current, ...partial, id: 'app' as const };
    upsertJson('settings', 'app', updated);
    return c.json(updated);
  });

  app.patch('/api/settings/profile', async (c) => {
    const profile = (await c.req.json()) as AppSettings['profile'];
    const current = getByIdJson<AppSettings>('settings', 'app') ?? DEFAULT_SETTINGS;
    const updated = { ...current, profile, id: 'app' as const };
    upsertJson('settings', 'app', updated);
    return c.json(updated);
  });

  app.post('/api/settings/allocate-order-code', (c) => {
    const allocate = db.transaction(() => {
      const current = getByIdJson<AppSettings>('settings', 'app') ?? DEFAULT_SETTINGS;
      const sequence = current.nextOrderSequence;
      const code = formatOrderCode(sequence);
      upsertJson('settings', 'app', {
        ...current,
        id: 'app',
        nextOrderSequence: sequence + 1,
      });
      return code;
    });
    return c.json({ code: allocate() });
  });

  // ---- malharias ----
  app.get('/api/malharias', (c) => {
    const includeArchived = c.req.query('includeArchived') === '1';
    let items = getAllJson<JsonRecord>('malharias');
    items = items.sort((a, b) => String(a.nome).localeCompare(String(b.nome)));
    if (!includeArchived) items = items.filter((item) => !item.arquivado);
    return c.json(items);
  });

  app.get('/api/malharias/:id', (c) => {
    const item = getByIdJson('malharias', c.req.param('id'));
    if (!item) return httpError('Malharia não encontrada.', 404);
    return c.json(item);
  });

  app.post('/api/malharias', async (c) => {
    const input = (await c.req.json()) as JsonRecord;
    const entity = {
      ...input,
      id: createId('mal'),
      arquivado: input.arquivado ?? false,
      dataCadastro: nowIso(),
    };
    upsertJson('malharias', entity.id as string, entity);
    return c.json(entity, 201);
  });

  app.patch('/api/malharias/:id', async (c) => {
    const id = c.req.param('id');
    const existing = getByIdJson<JsonRecord>('malharias', id);
    if (!existing) return httpError('Malharia não encontrada.', 404);
    const input = (await c.req.json()) as JsonRecord;
    const updated = { ...existing, ...input, id };
    upsertJson('malharias', id, updated);
    return c.json(updated);
  });

  app.post('/api/malharias/:id/archive', (c) => {
    const id = c.req.param('id');
    const existing = getByIdJson<JsonRecord>('malharias', id);
    if (!existing) return httpError('Malharia não encontrada.', 404);
    const updated = { ...existing, arquivado: true, id };
    upsertJson('malharias', id, updated);
    return c.json(updated);
  });

  app.post('/api/malharias/:id/unarchive', (c) => {
    const id = c.req.param('id');
    const existing = getByIdJson<JsonRecord>('malharias', id);
    if (!existing) return httpError('Malharia não encontrada.', 404);
    const updated = { ...existing, arquivado: false, id };
    upsertJson('malharias', id, updated);
    return c.json(updated);
  });

  app.delete('/api/malharias/:id', (c) => {
    const id = c.req.param('id');
    deleteWhere('malharia_prices', 'malharia_id', id);
    deleteById('malharias', id);
    return c.body(null, 204);
  });

  // ---- teams ----
  app.get('/api/teams', (c) => {
    const includeArchived = c.req.query('includeArchived') === '1';
    const malhariaId = c.req.query('malhariaId');
    let items = malhariaId
      ? getWhereJson<JsonRecord>('teams', 'malharia_id', malhariaId)
      : getAllJson<JsonRecord>('teams');
    items = items.sort((a, b) => String(a.nome).localeCompare(String(b.nome)));
    if (!includeArchived) items = items.filter((item) => !item.arquivado);
    return c.json(items);
  });

  app.get('/api/teams/:id', (c) => {
    const item = getByIdJson('teams', c.req.param('id'));
    if (!item) return httpError('Time não encontrado.', 404);
    return c.json(item);
  });

  app.post('/api/teams', async (c) => {
    const input = (await c.req.json()) as JsonRecord;
    const entity = {
      ...input,
      id: createId('team'),
      arquivado: input.arquivado ?? false,
      dataCadastro: nowIso(),
    };
    upsertJson('teams', entity.id as string, entity, { malharia_id: entity.malhariaId });
    return c.json(entity, 201);
  });

  app.patch('/api/teams/:id', async (c) => {
    const id = c.req.param('id');
    const existing = getByIdJson<JsonRecord>('teams', id);
    if (!existing) return httpError('Time não encontrado.', 404);
    const input = (await c.req.json()) as JsonRecord;
    const updated = { ...existing, ...input, id };
    upsertJson('teams', id, updated, { malharia_id: updated.malhariaId });
    return c.json(updated);
  });

  app.post('/api/teams/:id/archive', (c) => {
    const id = c.req.param('id');
    const existing = getByIdJson<JsonRecord>('teams', id);
    if (!existing) return httpError('Time não encontrado.', 404);
    const updated = { ...existing, arquivado: true, id };
    upsertJson('teams', id, updated, { malharia_id: updated.malhariaId });
    return c.json(updated);
  });

  app.post('/api/teams/:id/unarchive', (c) => {
    const id = c.req.param('id');
    const existing = getByIdJson<JsonRecord>('teams', id);
    if (!existing) return httpError('Time não encontrado.', 404);
    const updated = { ...existing, arquivado: false, id };
    upsertJson('teams', id, updated, { malharia_id: updated.malhariaId });
    return c.json(updated);
  });

  app.delete('/api/teams/:id', (c) => {
    deleteById('teams', c.req.param('id'));
    return c.body(null, 204);
  });

  // ---- service types ----
  app.get('/api/service-types', (c) => {
    const includeInactive = c.req.query('includeInactive') !== '0';
    let items = getAllJson<JsonRecord>('service_types');
    items = items.sort((a, b) => Number(a.ordem) - Number(b.ordem));
    if (!includeInactive) items = items.filter((item) => item.ativo);
    return c.json(items);
  });

  app.get('/api/service-types/:id', (c) => {
    const item = getByIdJson('service_types', c.req.param('id'));
    if (!item) return httpError('Serviço não encontrado.', 404);
    return c.json(item);
  });

  app.post('/api/service-types', async (c) => {
    const input = (await c.req.json()) as JsonRecord;
    const entity = { ...input, id: createId('svc') };
    upsertJson('service_types', entity.id as string, entity);
    return c.json(entity, 201);
  });

  app.patch('/api/service-types/:id', async (c) => {
    const id = c.req.param('id');
    const existing = getByIdJson<JsonRecord>('service_types', id);
    if (!existing) return httpError('Serviço não encontrado.', 404);
    const input = (await c.req.json()) as JsonRecord;
    const updated = { ...existing, ...input, id };
    upsertJson('service_types', id, updated);
    return c.json(updated);
  });

  app.delete('/api/service-types/:id', (c) => {
    const id = c.req.param('id');
    const used = getAllJson<JsonRecord>('orders').filter((o) => o.tipoServicoId === id).length;
    if (used > 0) {
      return httpError('Não é possível excluir um serviço já usado em pedidos. Desative-o.');
    }
    deleteById('service_types', id);
    return c.body(null, 204);
  });

  // ---- service extras ----
  app.get('/api/service-extras', (c) => {
    const includeInactive = c.req.query('includeInactive') !== '0';
    let items = getAllJson<JsonRecord>('service_extras');
    items = items.sort((a, b) => Number(a.ordem) - Number(b.ordem));
    if (!includeInactive) items = items.filter((item) => item.ativo);
    return c.json(items);
  });

  app.post('/api/service-extras', async (c) => {
    const input = (await c.req.json()) as JsonRecord;
    const entity = { ...input, id: createId('extra') };
    upsertJson('service_extras', entity.id as string, entity);
    return c.json(entity, 201);
  });

  app.patch('/api/service-extras/:id', async (c) => {
    const id = c.req.param('id');
    const existing = getByIdJson<JsonRecord>('service_extras', id);
    if (!existing) return httpError('Extra não encontrado.', 404);
    const input = (await c.req.json()) as JsonRecord;
    const updated = { ...existing, ...input, id };
    upsertJson('service_extras', id, updated);
    return c.json(updated);
  });

  app.delete('/api/service-extras/:id', (c) => {
    deleteById('service_extras', c.req.param('id'));
    return c.body(null, 204);
  });

  // ---- malharia prices ----
  app.get('/api/malharia-prices', (c) => {
    const malhariaId = c.req.query('malhariaId');
    if (!malhariaId) return httpError('malhariaId é obrigatório.');
    return c.json(getWhereJson('malharia_prices', 'malharia_id', malhariaId));
  });

  app.get('/api/malharia-prices/override', (c) => {
    const malhariaId = c.req.query('malhariaId');
    const tipoServicoId = c.req.query('tipoServicoId');
    if (!malhariaId || !tipoServicoId) return httpError('malhariaId e tipoServicoId são obrigatórios.');
    const row = db
      .prepare(
        `SELECT json FROM malharia_prices WHERE malharia_id = ? AND tipo_servico_id = ?`,
      )
      .get(malhariaId, tipoServicoId) as { json: string } | undefined;
    return c.json(row ? parseJson(row.json) : null);
  });

  app.post('/api/malharia-prices', async (c) => {
    const input = (await c.req.json()) as JsonRecord;
    const existing = db
      .prepare(
        `SELECT id, json FROM malharia_prices WHERE malharia_id = ? AND tipo_servico_id = ?`,
      )
      .get(input.malhariaId, input.tipoServicoId) as { id: string; json: string } | undefined;
    const id = existing?.id ?? createId('mprice');
    const entity = { ...input, id };
    upsertJson('malharia_prices', id, entity, {
      malharia_id: entity.malhariaId,
      tipo_servico_id: entity.tipoServicoId,
    });
    return c.json(entity, existing ? 200 : 201);
  });

  app.delete('/api/malharia-prices/:id', (c) => {
    deleteById('malharia_prices', c.req.param('id'));
    return c.body(null, 204);
  });

  app.delete('/api/malharia-prices', (c) => {
    const malhariaId = c.req.query('malhariaId');
    if (!malhariaId) return httpError('malhariaId é obrigatório.');
    deleteWhere('malharia_prices', 'malharia_id', malhariaId);
    return c.body(null, 204);
  });

  // ---- orders ----
  app.get('/api/orders', (c) => {
    const includeArchived = c.req.query('includeArchived') === '1';
    let items = getAllJson<JsonRecord>('orders').map(normalizeOrder);
    items = items.sort((a, b) => String(b.dataCriacao).localeCompare(String(a.dataCriacao)));
    if (!includeArchived) items = items.filter((item) => !item.arquivado);
    return c.json(items);
  });

  app.get('/api/orders/by-codigo/:codigo', (c) => {
    const row = db
      .prepare(`SELECT json FROM orders WHERE codigo_pedido = ?`)
      .get(c.req.param('codigo')) as { json: string } | undefined;
    if (!row) return httpError('Pedido não encontrado.', 404);
    return c.json(normalizeOrder(parseJson<JsonRecord>(row.json)));
  });

  app.get('/api/orders/:id', (c) => {
    const item = getByIdJson<JsonRecord>('orders', c.req.param('id'));
    if (!item) return httpError('Pedido não encontrado.', 404);
    return c.json(normalizeOrder(item));
  });

  app.post('/api/orders', async (c) => {
    const input = (await c.req.json()) as JsonRecord;
    const codigoPedido =
      (input.codigoPedido as string | undefined) ??
      (() => {
        const current = getByIdJson<AppSettings>('settings', 'app') ?? DEFAULT_SETTINGS;
        const sequence = current.nextOrderSequence;
        upsertJson('settings', 'app', {
          ...current,
          id: 'app',
          nextOrderSequence: sequence + 1,
        });
        return formatOrderCode(sequence);
      })();
    const now = nowIso();
    const entity = normalizeOrder({
      ...input,
      id: createId('ord'),
      codigoPedido,
      revisoesIncluidas: input.revisoesIncluidas ?? 0,
      revisoesUtilizadas: input.revisoesUtilizadas ?? 0,
      arquivado: input.arquivado ?? false,
      dataCriacao: now,
      dataAtualizacao: now,
    });
    upsertJson('orders', entity.id as string, entity, { codigo_pedido: codigoPedido });
    return c.json(entity, 201);
  });

  app.patch('/api/orders/:id', async (c) => {
    const id = c.req.param('id');
    const existing = getByIdJson<JsonRecord>('orders', id);
    if (!existing) return httpError('Pedido não encontrado.', 404);
    const input = (await c.req.json()) as JsonRecord;
    const updated = normalizeOrder({
      ...existing,
      ...input,
      id,
      codigoPedido: existing.codigoPedido,
      dataAtualizacao: nowIso(),
    }) as JsonRecord;
    if (input.pedidoOriginalId === null) {
      delete updated.pedidoOriginalId;
    }
    upsertJson('orders', id, updated, { codigo_pedido: updated.codigoPedido });
    return c.json(updated);
  });

  app.post('/api/orders/:id/archive', (c) => {
    const id = c.req.param('id');
    const existing = getByIdJson<JsonRecord>('orders', id);
    if (!existing) return httpError('Pedido não encontrado.', 404);
    const updated = normalizeOrder({ ...existing, arquivado: true, dataAtualizacao: nowIso(), id });
    upsertJson('orders', id, updated, { codigo_pedido: updated.codigoPedido });
    return c.json(updated);
  });

  app.post('/api/orders/:id/unarchive', (c) => {
    const id = c.req.param('id');
    const existing = getByIdJson<JsonRecord>('orders', id);
    if (!existing) return httpError('Pedido não encontrado.', 404);
    const updated = normalizeOrder({ ...existing, arquivado: false, dataAtualizacao: nowIso(), id });
    upsertJson('orders', id, updated, { codigo_pedido: updated.codigoPedido });
    return c.json(updated);
  });

  app.delete('/api/orders/:id', (c) => {
    const id = c.req.param('id');
    const files = getWhereJson<{ id: string }>('order_files', 'pedido_id', id);
    const rows = db
      .prepare(`SELECT storage_path FROM order_files WHERE pedido_id = ?`)
      .all(id) as Array<{ storage_path: string }>;
    for (const row of rows) removeFileIfExists(row.storage_path);
    const tx = db.transaction(() => {
      deleteWhere('player_pieces', 'pedido_id', id);
      deleteWhere('order_history', 'pedido_id', id);
      deleteWhere('order_files', 'pedido_id', id);
      deleteWhere('time_sessions', 'pedido_id', id);
      deleteWhere('order_checklist', 'pedido_id', id);
      deleteWhere('order_extras', 'pedido_id', id);
      deleteWhere('order_revisions', 'pedido_id', id);
      deleteById('orders', id);
    });
    tx();
    void files;
    return c.body(null, 204);
  });

  // ---- player pieces ----
  app.get('/api/player-pieces', (c) => {
    const pedidoId = c.req.query('pedidoId');
    if (!pedidoId) return httpError('pedidoId é obrigatório.');
    const items = getWhereJson<JsonRecord>('player_pieces', 'pedido_id', pedidoId).sort(
      (a, b) => Number(a.ordem) - Number(b.ordem),
    );
    return c.json(items);
  });

  app.post('/api/player-pieces', async (c) => {
    const input = (await c.req.json()) as JsonRecord;
    const entity = { ...input, id: createId('piece') };
    upsertJson('player_pieces', entity.id as string, entity, { pedido_id: entity.pedidoId });
    return c.json(entity, 201);
  });

  app.patch('/api/player-pieces/:id', async (c) => {
    const id = c.req.param('id');
    const existing = getByIdJson<JsonRecord>('player_pieces', id);
    if (!existing) return httpError('Peça não encontrada.', 404);
    const input = (await c.req.json()) as JsonRecord;
    const updated = { ...existing, ...input, id };
    upsertJson('player_pieces', id, updated, { pedido_id: updated.pedidoId });
    return c.json(updated);
  });

  app.delete('/api/player-pieces/:id', (c) => {
    deleteById('player_pieces', c.req.param('id'));
    return c.body(null, 204);
  });

  app.put('/api/player-pieces/replace', async (c) => {
    const body = (await c.req.json()) as { pedidoId: string; pieces: JsonRecord[] };
    const { pedidoId, pieces } = body;
    const tx = db.transaction(() => {
      deleteWhere('player_pieces', 'pedido_id', pedidoId);
      const entities = pieces.map((piece, index) => ({
        ...piece,
        id: createId('piece'),
        pedidoId,
        ordem: piece.ordem ?? index,
      }));
      for (const entity of entities) {
        upsertJson('player_pieces', entity.id as string, entity, { pedido_id: pedidoId });
      }
      return entities;
    });
    return c.json(tx());
  });

  app.delete('/api/player-pieces', (c) => {
    const pedidoId = c.req.query('pedidoId');
    if (!pedidoId) return httpError('pedidoId é obrigatório.');
    deleteWhere('player_pieces', 'pedido_id', pedidoId);
    return c.body(null, 204);
  });

  // ---- order history ----
  app.get('/api/order-history', (c) => {
    const pedidoId = c.req.query('pedidoId');
    if (!pedidoId) return httpError('pedidoId é obrigatório.');
    const items = getWhereJson<JsonRecord>('order_history', 'pedido_id', pedidoId).sort((a, b) =>
      String(b.data).localeCompare(String(a.data)),
    );
    return c.json(items);
  });

  app.post('/api/order-history', async (c) => {
    const input = (await c.req.json()) as JsonRecord;
    const entity = {
      ...input,
      id: createId('hist'),
      data: input.data ?? nowIso(),
    };
    upsertJson('order_history', entity.id as string, entity, { pedido_id: entity.pedidoId });
    return c.json(entity, 201);
  });

  app.delete('/api/order-history', (c) => {
    const pedidoId = c.req.query('pedidoId');
    if (!pedidoId) return httpError('pedidoId é obrigatório.');
    deleteWhere('order_history', 'pedido_id', pedidoId);
    return c.body(null, 204);
  });

  // ---- order extras ----
  app.get('/api/order-extras', (c) => {
    const pedidoId = c.req.query('pedidoId');
    if (!pedidoId) return httpError('pedidoId é obrigatório.');
    const items = getWhereJson<JsonRecord>('order_extras', 'pedido_id', pedidoId).sort(
      (a, b) => Number(a.ordem) - Number(b.ordem),
    );
    return c.json(items);
  });

  app.put('/api/order-extras/replace', async (c) => {
    const body = (await c.req.json()) as { pedidoId: string; lines: JsonRecord[] };
    const tx = db.transaction(() => {
      deleteWhere('order_extras', 'pedido_id', body.pedidoId);
      const entities = body.lines.map((line, index) => ({
        ...line,
        id: createId('oextra'),
        pedidoId: body.pedidoId,
        ordem: line.ordem ?? index,
      }));
      for (const entity of entities) {
        upsertJson('order_extras', entity.id as string, entity, { pedido_id: body.pedidoId });
      }
      return entities;
    });
    return c.json(tx());
  });

  app.delete('/api/order-extras', (c) => {
    const pedidoId = c.req.query('pedidoId');
    if (!pedidoId) return httpError('pedidoId é obrigatório.');
    deleteWhere('order_extras', 'pedido_id', pedidoId);
    return c.body(null, 204);
  });

  // ---- order revisions ----
  app.get('/api/order-revisions', (c) => {
    const pedidoId = c.req.query('pedidoId');
    if (!pedidoId) return httpError('pedidoId é obrigatório.');
    const items = getWhereJson<JsonRecord>('order_revisions', 'pedido_id', pedidoId).sort((a, b) =>
      String(b.dataCriacao).localeCompare(String(a.dataCriacao)),
    );
    return c.json(items);
  });

  app.post('/api/order-revisions', async (c) => {
    const input = (await c.req.json()) as JsonRecord;
    const descricao = String(input.descricao ?? '').trim();
    if (!descricao) return httpError('Descrição da revisão é obrigatória.');
    const now = nowIso();
    const entity = {
      id: createId('rev'),
      pedidoId: input.pedidoId,
      descricao,
      dataCriacao: input.dataCriacao ?? now,
      dataAtualizacao: input.dataAtualizacao ?? now,
    };
    const tx = db.transaction(() => {
      upsertJson('order_revisions', entity.id, entity, { pedido_id: entity.pedidoId });
      syncOrderRevisionCount(String(entity.pedidoId));
      return entity;
    });
    return c.json(tx(), 201);
  });

  app.patch('/api/order-revisions/:id', async (c) => {
    const id = c.req.param('id');
    const existing = getByIdJson<JsonRecord>('order_revisions', id);
    if (!existing) return httpError('Revisão não encontrada.', 404);
    const input = (await c.req.json()) as JsonRecord;
    const descricao = String(input.descricao ?? existing.descricao).trim();
    if (!descricao) return httpError('Descrição da revisão é obrigatória.');
    const updated = { ...existing, descricao, dataAtualizacao: nowIso(), id };
    upsertJson('order_revisions', id, updated, { pedido_id: updated.pedidoId });
    return c.json(updated);
  });

  app.delete('/api/order-revisions/:id', (c) => {
    const id = c.req.param('id');
    const existing = getByIdJson<JsonRecord>('order_revisions', id);
    if (!existing) return c.body(null, 204);
    const tx = db.transaction(() => {
      deleteById('order_revisions', id);
      syncOrderRevisionCount(String(existing.pedidoId));
    });
    tx();
    return c.body(null, 204);
  });

  app.delete('/api/order-revisions', (c) => {
    const pedidoId = c.req.query('pedidoId');
    if (!pedidoId) return httpError('pedidoId é obrigatório.');
    deleteWhere('order_revisions', 'pedido_id', pedidoId);
    return c.body(null, 204);
  });

  // ---- checklist ----
  app.get('/api/order-checklist', (c) => {
    const pedidoId = c.req.query('pedidoId');
    if (!pedidoId) return httpError('pedidoId é obrigatório.');
    const items = getWhereJson<JsonRecord>('order_checklist', 'pedido_id', pedidoId).sort(
      (a, b) => Number(a.ordem) - Number(b.ordem),
    );
    return c.json(items);
  });

  app.post('/api/order-checklist/ensure', async (c) => {
    const { pedidoId } = (await c.req.json()) as { pedidoId: string };
    const existing = getWhereJson<JsonRecord>('order_checklist', 'pedido_id', pedidoId);
    if (existing.length > 0) {
      return c.json(existing.sort((a, b) => Number(a.ordem) - Number(b.ordem)));
    }
    const settings = getByIdJson<AppSettings>('settings', 'app') ?? DEFAULT_SETTINGS;
    const template = settings.checklistTemplate?.length
      ? settings.checklistTemplate
      : DEFAULT_SETTINGS.checklistTemplate;
    const items = template.map((item, index) => ({
      id: createId('chk'),
      pedidoId,
      key: item.key,
      label: item.label,
      obrigatorio: item.obrigatorio,
      concluido: false,
      ordem: index,
    }));
    for (const item of items) {
      upsertJson('order_checklist', item.id, item, { pedido_id: pedidoId });
    }
    return c.json(items);
  });

  app.post('/api/order-checklist/:id/toggle', async (c) => {
    const id = c.req.param('id');
    const { concluido } = (await c.req.json()) as { concluido: boolean };
    const existing = getByIdJson<JsonRecord>('order_checklist', id);
    if (!existing) return httpError('Item de checklist não encontrado.', 404);
    const updated = {
      ...existing,
      concluido,
      dataConclusao: concluido ? nowIso() : undefined,
      id,
    };
    upsertJson('order_checklist', id, updated, { pedido_id: updated.pedidoId });
    return c.json(updated);
  });

  app.put('/api/order-checklist/replace', async (c) => {
    const body = (await c.req.json()) as { pedidoId: string; items: JsonRecord[] };
    const tx = db.transaction(() => {
      deleteWhere('order_checklist', 'pedido_id', body.pedidoId);
      const entities = body.items.map((item, index) => ({
        ...item,
        id: createId('chk'),
        pedidoId: body.pedidoId,
        ordem: item.ordem ?? index,
      }));
      for (const entity of entities) {
        upsertJson('order_checklist', entity.id as string, entity, { pedido_id: body.pedidoId });
      }
      return entities;
    });
    return c.json(tx());
  });

  app.delete('/api/order-checklist', (c) => {
    const pedidoId = c.req.query('pedidoId');
    if (!pedidoId) return httpError('pedidoId é obrigatório.');
    deleteWhere('order_checklist', 'pedido_id', pedidoId);
    return c.body(null, 204);
  });

  // ---- time sessions ----
  app.get('/api/time-sessions', (c) => {
    const pedidoId = c.req.query('pedidoId');
    if (!pedidoId) return httpError('pedidoId é obrigatório.');
    const items = getWhereJson<JsonRecord>('time_sessions', 'pedido_id', pedidoId).sort((a, b) =>
      String(b.inicio).localeCompare(String(a.inicio)),
    );
    return c.json(items);
  });

  app.get('/api/time-sessions/open', (c) => {
    const pedidoId = c.req.query('pedidoId');
    if (!pedidoId) return httpError('pedidoId é obrigatório.');
    const items = getWhereJson<JsonRecord>('time_sessions', 'pedido_id', pedidoId);
    const open = items.find((item) => !item.fim) ?? null;
    return c.json(open);
  });

  app.get('/api/time-sessions/total', (c) => {
    const pedidoId = c.req.query('pedidoId');
    const sessions = pedidoId
      ? getWhereJson<JsonRecord>('time_sessions', 'pedido_id', pedidoId)
      : getAllJson<JsonRecord>('time_sessions');
    const total = sessions.reduce((sum, session) => {
      if (session.duracaoMinutos != null) return sum + Number(session.duracaoMinutos);
      if (!session.fim) return sum + minutesBetween(String(session.inicio), nowIso());
      return sum;
    }, 0);
    return c.json({ total });
  });

  app.post('/api/time-sessions/start', async (c) => {
    const { pedidoId, observacao } = (await c.req.json()) as {
      pedidoId: string;
      observacao?: string;
    };
    const open = getWhereJson<JsonRecord>('time_sessions', 'pedido_id', pedidoId).find(
      (item) => !item.fim,
    );
    if (open) return httpError('Já existe uma sessão em andamento neste pedido.');
    const entity = {
      id: createId('time'),
      pedidoId,
      inicio: nowIso(),
      observacao,
    };
    upsertJson('time_sessions', entity.id, entity, { pedido_id: pedidoId });
    return c.json(entity, 201);
  });

  app.post('/api/time-sessions/:id/stop', (c) => {
    const id = c.req.param('id');
    const existing = getByIdJson<JsonRecord>('time_sessions', id);
    if (!existing) return httpError('Sessão não encontrada.', 404);
    if (existing.fim) return c.json(existing);
    const fim = nowIso();
    const updated = {
      ...existing,
      fim,
      duracaoMinutos: minutesBetween(String(existing.inicio), fim),
      id,
    };
    upsertJson('time_sessions', id, updated, { pedido_id: updated.pedidoId });
    return c.json(updated);
  });

  app.post('/api/time-sessions', async (c) => {
    const input = (await c.req.json()) as JsonRecord;
    const entity = {
      ...input,
      id: createId('time'),
      duracaoMinutos:
        input.duracaoMinutos ??
        (input.fim ? minutesBetween(String(input.inicio), String(input.fim)) : undefined),
    };
    upsertJson('time_sessions', entity.id as string, entity, { pedido_id: entity.pedidoId });
    return c.json(entity, 201);
  });

  app.delete('/api/time-sessions/:id', (c) => {
    deleteById('time_sessions', c.req.param('id'));
    return c.body(null, 204);
  });

  // ---- order files ----
  app.get('/api/order-files', (c) => {
    const pedidoId = c.req.query('pedidoId');
    if (!pedidoId) return httpError('pedidoId é obrigatório.');
    const items = getWhereJson<JsonRecord>('order_files', 'pedido_id', pedidoId).sort((a, b) =>
      String(b.dataUpload).localeCompare(String(a.dataUpload)),
    );
    return c.json(items);
  });

  app.get('/api/order-files/modelo-final', (c) => {
    const timeId = c.req.query('timeId');
    if (!timeId) return httpError('timeId é obrigatório.');
    const orderIds = getAllJson<JsonRecord>('orders')
      .filter((o) => o.timeId === timeId)
      .map((o) => String(o.id));
    const files = getAllJson<JsonRecord>('order_files')
      .filter((f) => orderIds.includes(String(f.pedidoId)) && f.categoria === 'modelo_final')
      .sort((a, b) => String(b.dataUpload).localeCompare(String(a.dataUpload)));
    return c.json(files);
  });

  app.get('/api/order-files/:id/content', (c) => {
    const id = c.req.param('id');
    const row = db.prepare(`SELECT storage_path, json FROM order_files WHERE id = ?`).get(id) as
      | { storage_path: string; json: string }
      | undefined;
    if (!row) return httpError('Arquivo não encontrado.', 404);
    const meta = parseJson<JsonRecord>(row.json);
    const bytes = readFileBytes(row.storage_path);
    return new Response(bytes, {
      headers: {
        'Content-Type': String(meta.mimeType || 'application/octet-stream'),
        'Content-Disposition': `inline; filename="${String(meta.nome || id)}"`,
      },
    });
  });

  app.post('/api/order-files', async (c) => {
    const form = await c.req.parseBody();
    const file = form.file;
    const pedidoId = String(form.pedidoId ?? '');
    const categoria = String(form.categoria ?? 'outros');
    const observacao = form.observacao ? String(form.observacao) : undefined;
    const dataUpload = form.dataUpload ? String(form.dataUpload) : nowIso();
    if (!pedidoId || !(file instanceof File)) {
      return httpError('pedidoId e file são obrigatórios.');
    }
    const id = createId('file');
    const buffer = Buffer.from(await file.arrayBuffer());
    const storagePath = writeFileBytes(id, file.name, buffer);
    const entity = {
      id,
      pedidoId,
      nome: file.name,
      categoria,
      mimeType: file.type || 'application/octet-stream',
      size: buffer.length,
      dataUpload,
      observacao,
    };
    upsertJson('order_files', id, entity, {
      pedido_id: pedidoId,
      storage_path: storagePath,
    });
    return c.json(entity, 201);
  });

  app.patch('/api/order-files/:id', async (c) => {
    const id = c.req.param('id');
    const existing = getByIdJson<JsonRecord>('order_files', id);
    if (!existing) return httpError('Arquivo não encontrado.', 404);
    const row = db.prepare(`SELECT storage_path FROM order_files WHERE id = ?`).get(id) as {
      storage_path: string;
    };
    const contentType = c.req.header('content-type') ?? '';
    if (contentType.includes('multipart/form-data')) {
      const form = await c.req.parseBody();
      const file = form.file;
      const patch: JsonRecord = { ...existing, id };
      if (form.nome) patch.nome = String(form.nome);
      if (form.categoria) patch.categoria = String(form.categoria);
      if (form.observacao !== undefined) patch.observacao = String(form.observacao);
      let storagePath = row.storage_path;
      if (file instanceof File) {
        removeFileIfExists(storagePath);
        const buffer = Buffer.from(await file.arrayBuffer());
        storagePath = writeFileBytes(id, file.name, buffer);
        patch.nome = file.name;
        patch.mimeType = file.type || 'application/octet-stream';
        patch.size = buffer.length;
      }
      upsertJson('order_files', id, patch, {
        pedido_id: patch.pedidoId,
        storage_path: storagePath,
      });
      return c.json(patch);
    }
    const input = (await c.req.json()) as JsonRecord;
    const updated = { ...existing, ...input, id };
    upsertJson('order_files', id, updated, {
      pedido_id: updated.pedidoId,
      storage_path: row.storage_path,
    });
    return c.json(updated);
  });

  app.delete('/api/order-files/:id', (c) => {
    const id = c.req.param('id');
    const row = db.prepare(`SELECT storage_path FROM order_files WHERE id = ?`).get(id) as
      | { storage_path: string }
      | undefined;
    if (row) removeFileIfExists(row.storage_path);
    deleteById('order_files', id);
    return c.body(null, 204);
  });

  app.delete('/api/order-files', (c) => {
    const pedidoId = c.req.query('pedidoId');
    if (!pedidoId) return httpError('pedidoId é obrigatório.');
    const rows = db
      .prepare(`SELECT storage_path FROM order_files WHERE pedido_id = ?`)
      .all(pedidoId) as Array<{ storage_path: string }>;
    for (const row of rows) removeFileIfExists(row.storage_path);
    deleteWhere('order_files', 'pedido_id', pedidoId);
    return c.body(null, 204);
  });

  // ---- backup ----
  app.get('/api/backup/export', (c) => {
    const orderFileRows = db
      .prepare(`SELECT id, storage_path, json FROM order_files`)
      .all() as Array<{ id: string; storage_path: string; json: string }>;
    const files = orderFileRows.map((row) => {
      const meta = parseJson<JsonRecord>(row.json);
      const bytes = readFileBytes(row.storage_path);
      return {
        id: row.id,
        pedidoId: meta.pedidoId,
        nome: meta.nome,
        categoria: meta.categoria,
        mimeType: meta.mimeType,
        size: meta.size,
        dataUpload: meta.dataUpload,
        observacao: meta.observacao,
        contentBase64: bytes.toString('base64'),
      };
    });

    return c.json({
      schemaVersion: SCHEMA_VERSION,
      exportedAt: nowIso(),
      malharias: getAllJson('malharias'),
      teams: getAllJson('teams'),
      serviceTypes: getAllJson('service_types'),
      serviceExtras: getAllJson('service_extras'),
      orders: getAllJson('orders').map((o) => normalizeOrder(o as JsonRecord)),
      playerPieces: getAllJson('player_pieces'),
      orderHistory: getAllJson('order_history'),
      timeSessions: getAllJson('time_sessions'),
      orderChecklist: getAllJson('order_checklist'),
      orderExtras: getAllJson('order_extras'),
      orderRevisions: getAllJson('order_revisions'),
      malhariaPrices: getAllJson('malharia_prices'),
      settings: getAllJson('settings'),
      files,
    });
  });

  app.post('/api/backup/import', async (c) => {
    const body = (await c.req.json()) as {
      mode?: 'replace' | 'merge';
      payload: JsonRecord;
    };
    const mode = body.mode ?? 'replace';
    const payload = body.payload;
    if (!payload || typeof payload !== 'object') return httpError('Arquivo de backup inválido.');
    const schemaVersion = Number(payload.schemaVersion ?? 0);
    if (!schemaVersion || schemaVersion > SCHEMA_VERSION) {
      return httpError(`Versão do backup não suportada (schema ${String(payload.schemaVersion)}).`);
    }

    const importTx = db.transaction(() => {
      if (mode === 'replace') {
        clearAllTables();
        clearFilesDir();
      }

      const putMany = (table: string, items: unknown[] | undefined, mapExtra?: (item: JsonRecord) => Record<string, unknown>) => {
        if (!items?.length) return;
        for (const raw of items) {
          const item = raw as JsonRecord;
          upsertJson(table, String(item.id), item, mapExtra?.(item));
        }
      };

      putMany('malharias', payload.malharias as unknown[]);
      putMany('teams', payload.teams as unknown[], (item) => ({ malharia_id: item.malhariaId }));
      putMany('service_types', payload.serviceTypes as unknown[]);
      putMany('service_extras', payload.serviceExtras as unknown[]);
      putMany('orders', payload.orders as unknown[], (item) => ({
        codigo_pedido: item.codigoPedido,
      }));
      putMany('player_pieces', payload.playerPieces as unknown[], (item) => ({
        pedido_id: item.pedidoId,
      }));
      putMany('order_history', payload.orderHistory as unknown[], (item) => ({
        pedido_id: item.pedidoId,
      }));
      putMany('time_sessions', payload.timeSessions as unknown[], (item) => ({
        pedido_id: item.pedidoId,
      }));
      putMany('order_checklist', payload.orderChecklist as unknown[], (item) => ({
        pedido_id: item.pedidoId,
      }));
      putMany('order_extras', payload.orderExtras as unknown[], (item) => ({
        pedido_id: item.pedidoId,
      }));
      putMany('order_revisions', payload.orderRevisions as unknown[], (item) => ({
        pedido_id: item.pedidoId,
      }));
      putMany('malharia_prices', payload.malhariaPrices as unknown[], (item) => ({
        malharia_id: item.malhariaId,
        tipo_servico_id: item.tipoServicoId,
      }));
      putMany('settings', payload.settings as unknown[]);

      const files = (payload.files as Array<JsonRecord> | undefined) ?? [];
      for (const file of files) {
        const bytes = Buffer.from(String(file.contentBase64 ?? ''), 'base64');
        const storagePath = writeFileBytes(String(file.id), String(file.nome), bytes);
        const meta = {
          id: file.id,
          pedidoId: file.pedidoId,
          nome: file.nome,
          categoria: file.categoria,
          mimeType: file.mimeType,
          size: file.size ?? bytes.length,
          dataUpload: file.dataUpload,
          observacao: file.observacao,
        };
        upsertJson('order_files', String(file.id), meta, {
          pedido_id: file.pedidoId,
          storage_path: storagePath,
        });
      }

      // Backfill revision rows from counters when missing (old backups)
      const orders = getAllJson<JsonRecord>('orders');
      for (const order of orders) {
        const count = countWhere('order_revisions', 'pedido_id', String(order.id));
        const used = Number(order.revisoesUtilizadas ?? 0);
        if (used > count) {
          const now = nowIso();
          for (let i = 0; i < used - count; i += 1) {
            const entity = {
              id: createId('rev'),
              pedidoId: order.id,
              descricao: 'Revisão registrada anteriormente (sem descrição).',
              dataCriacao: now,
              dataAtualizacao: now,
            };
            upsertJson('order_revisions', entity.id, entity, { pedido_id: order.id });
          }
        } else if (count !== used) {
          upsertJson('orders', String(order.id), normalizeOrder({
            ...order,
            revisoesUtilizadas: count,
            dataAtualizacao: nowIso(),
          }), { codigo_pedido: order.codigoPedido });
        }
      }
    });

    importTx();
    ensureSeeded();
    return c.json({ ok: true });
  });

  app.post('/api/backup/clear', (c) => {
    clearAllTables();
    clearFilesDir();
    ensureSeeded();
    return c.json({
      ok: true,
      serviceTypes: countTable('service_types'),
      defaults: DEFAULT_SERVICES.length,
    });
  });

  return app;
}
