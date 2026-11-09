import JSZip from 'jszip';
import { SCHEMA_VERSION, db } from '@/db';
import { dataBackend } from '@/repositories';
import type {
  AppSettings,
  Malharia,
  MalhariaPriceOverride,
  Order,
  OrderChecklistItem,
  OrderExtraLine,
  OrderFile,
  OrderHistoryEvent,
  OrderRevision,
  PlayerPiece,
  ServiceExtra,
  ServiceType,
  Team,
  TimeSession,
} from '@/types';
import { createId, nowIso } from '@/utils';
import { apiJson } from '@/repositories/http/client';

export interface BackupFileEntry {
  id: string;
  pedidoId: string;
  nome: string;
  categoria: OrderFile['categoria'];
  mimeType: string;
  size: number;
  dataUpload: string;
  observacao?: string;
  /** base64 sem data-url prefix */
  contentBase64: string;
}

export interface BackupPayload {
  schemaVersion: number;
  exportedAt: string;
  malharias: Malharia[];
  teams: Team[];
  serviceTypes: ServiceType[];
  serviceExtras: ServiceExtra[];
  orders: Order[];
  playerPieces: PlayerPiece[];
  orderHistory: OrderHistoryEvent[];
  timeSessions: TimeSession[];
  orderChecklist: OrderChecklistItem[];
  orderExtras: OrderExtraLine[];
  orderRevisions?: OrderRevision[];
  malhariaPrices: MalhariaPriceOverride[];
  settings: AppSettings[];
  files?: BackupFileEntry[];
}

async function blobToBase64(blob: Blob): Promise<string> {
  const buffer = await blob.arrayBuffer();
  let binary = '';
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]!);
  }
  return btoa(binary);
}

function base64ToBlob(base64: string, mimeType: string): Blob {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mimeType });
}

export async function exportBackup(): Promise<BackupPayload> {
  if (dataBackend === 'http') {
    return apiJson<BackupPayload>('/backup/export');
  }

  const [
    malharias,
    teams,
    serviceTypes,
    serviceExtras,
    orders,
    playerPieces,
    orderHistory,
    timeSessions,
    orderChecklist,
    orderExtras,
    orderRevisions,
    malhariaPrices,
    settings,
    orderFiles,
  ] = await Promise.all([
    db.malharias.toArray(),
    db.teams.toArray(),
    db.serviceTypes.toArray(),
    db.serviceExtras.toArray(),
    db.orders.toArray(),
    db.playerPieces.toArray(),
    db.orderHistory.toArray(),
    db.timeSessions.toArray(),
    db.orderChecklist.toArray(),
    db.orderExtras.toArray(),
    db.orderRevisions.toArray(),
    db.malhariaPrices.toArray(),
    db.settings.toArray(),
    db.orderFiles.toArray(),
  ]);

  const files: BackupFileEntry[] = [];
  for (const file of orderFiles) {
    files.push({
      id: file.id,
      pedidoId: file.pedidoId,
      nome: file.nome,
      categoria: file.categoria,
      mimeType: file.mimeType,
      size: file.size,
      dataUpload: file.dataUpload,
      observacao: file.observacao,
      contentBase64: await blobToBase64(file.blob),
    });
  }

  return {
    schemaVersion: SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    malharias,
    teams,
    serviceTypes,
    serviceExtras,
    orders,
    playerPieces,
    orderHistory,
    timeSessions,
    orderChecklist,
    orderExtras,
    orderRevisions,
    malhariaPrices,
    settings,
    files,
  };
}

export function downloadBackupJson(payload: BackupPayload): void {
  const date = payload.exportedAt.slice(0, 10);
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `kitflow-backup-${date}.json`;
  anchor.click();
  URL.revokeObjectURL(url);
}

export async function downloadBackupZip(payload: BackupPayload): Promise<void> {
  const zip = new JSZip();
  const { files = [], ...database } = payload;
  zip.file('database.json', JSON.stringify(database, null, 2));
  const folder = zip.folder('files');
  for (const file of files) {
    folder?.file(`${file.id}-${file.nome}`, base64ToBlob(file.contentBase64, file.mimeType));
  }
  const blob = await zip.generateAsync({ type: 'blob' });
  const date = payload.exportedAt.slice(0, 10);
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `kitflow-backup-${date}.zip`;
  anchor.click();
  URL.revokeObjectURL(url);
}

export async function importBackup(payload: BackupPayload, mode: 'replace' | 'merge' = 'replace') {
  if (!payload || typeof payload !== 'object') {
    throw new Error('Arquivo de backup inválido.');
  }
  if (!payload.schemaVersion || payload.schemaVersion > SCHEMA_VERSION) {
    throw new Error(
      `Versão do backup não suportada (schema ${String(payload.schemaVersion)}).`,
    );
  }

  if (dataBackend === 'http') {
    await apiJson('/backup/import', { method: 'POST', json: { mode, payload } });
    return;
  }

  await db.transaction(
    'rw',
    [
      db.malharias,
      db.teams,
      db.serviceTypes,
      db.serviceExtras,
      db.orders,
      db.playerPieces,
      db.orderHistory,
      db.orderFiles,
      db.timeSessions,
      db.orderChecklist,
      db.orderExtras,
      db.orderRevisions,
      db.malhariaPrices,
      db.settings,
    ],
    async () => {
      if (mode === 'replace') {
        await Promise.all([
          db.malharias.clear(),
          db.teams.clear(),
          db.serviceTypes.clear(),
          db.serviceExtras.clear(),
          db.orders.clear(),
          db.playerPieces.clear(),
          db.orderHistory.clear(),
          db.orderFiles.clear(),
          db.timeSessions.clear(),
          db.orderChecklist.clear(),
          db.orderExtras.clear(),
          db.orderRevisions.clear(),
          db.malhariaPrices.clear(),
          db.settings.clear(),
        ]);
      }

      if (payload.malharias?.length) await db.malharias.bulkPut(payload.malharias);
      if (payload.teams?.length) await db.teams.bulkPut(payload.teams);
      if (payload.serviceTypes?.length) await db.serviceTypes.bulkPut(payload.serviceTypes);
      if (payload.serviceExtras?.length) await db.serviceExtras.bulkPut(payload.serviceExtras);
      if (payload.orders?.length) await db.orders.bulkPut(payload.orders);
      if (payload.playerPieces?.length) await db.playerPieces.bulkPut(payload.playerPieces);
      if (payload.orderHistory?.length) await db.orderHistory.bulkPut(payload.orderHistory);
      if (payload.timeSessions?.length) await db.timeSessions.bulkPut(payload.timeSessions);
      if (payload.orderChecklist?.length) await db.orderChecklist.bulkPut(payload.orderChecklist);
      if (payload.orderExtras?.length) await db.orderExtras.bulkPut(payload.orderExtras);
      if (payload.orderRevisions?.length) await db.orderRevisions.bulkPut(payload.orderRevisions);
      if (payload.malhariaPrices?.length) await db.malhariaPrices.bulkPut(payload.malhariaPrices);
      if (payload.settings?.length) await db.settings.bulkPut(payload.settings);

      if (payload.files?.length) {
        const restored: OrderFile[] = payload.files.map((file) => ({
          id: file.id,
          pedidoId: file.pedidoId,
          nome: file.nome,
          categoria: file.categoria,
          mimeType: file.mimeType,
          size: file.size,
          dataUpload: file.dataUpload,
          observacao: file.observacao,
          blob: base64ToBlob(file.contentBase64, file.mimeType),
        }));
        await db.orderFiles.bulkPut(restored);
      }
    },
  );

  await ensureRevisionRecordsFromCounters();
}

/** Backfills revision rows for orders that only had a counter (pre-v5 / old backups). */
async function ensureRevisionRecordsFromCounters(): Promise<void> {
  const orders = await db.orders.toArray();
  const now = nowIso();
  for (const order of orders) {
    const count = await db.orderRevisions.where('pedidoId').equals(order.id).count();
    const used = Number(order.revisoesUtilizadas ?? 0);
    if (used > count) {
      const stubs: OrderRevision[] = [];
      for (let i = 0; i < used - count; i += 1) {
        stubs.push({
          id: createId('rev'),
          pedidoId: order.id,
          descricao: 'Revisão registrada anteriormente (sem descrição).',
          dataCriacao: now,
          dataAtualizacao: now,
        });
      }
      await db.orderRevisions.bulkAdd(stubs);
    } else if (count !== used) {
      await db.orders.update(order.id, {
        revisoesUtilizadas: count,
        dataAtualizacao: now,
      });
    }
  }
}

export async function clearAllData(): Promise<void> {
  if (dataBackend === 'http') {
    await apiJson('/backup/clear', { method: 'POST' });
    return;
  }

  await db.transaction(
    'rw',
    [
      db.malharias,
      db.teams,
      db.serviceTypes,
      db.serviceExtras,
      db.orders,
      db.playerPieces,
      db.orderHistory,
      db.orderFiles,
      db.timeSessions,
      db.orderChecklist,
      db.orderExtras,
      db.orderRevisions,
      db.malhariaPrices,
      db.settings,
    ],
    async () => {
      await Promise.all([
        db.malharias.clear(),
        db.teams.clear(),
        db.serviceTypes.clear(),
        db.serviceExtras.clear(),
        db.orders.clear(),
        db.playerPieces.clear(),
        db.orderHistory.clear(),
        db.orderFiles.clear(),
        db.timeSessions.clear(),
        db.orderChecklist.clear(),
        db.orderExtras.clear(),
        db.orderRevisions.clear(),
        db.malhariaPrices.clear(),
        db.settings.clear(),
      ]);
    },
  );
}
