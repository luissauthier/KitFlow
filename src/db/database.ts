import Dexie, { type EntityTable } from 'dexie';
import type {
  AppSettings,
  Malharia,
  MalhariaPriceOverride,
  Order,
  OrderChecklistItem,
  OrderExtraLine,
  OrderFile,
  OrderHistoryEvent,
  PlayerPiece,
  ServiceExtra,
  ServiceType,
  Team,
  TimeSession,
} from '@/types';

export const SCHEMA_VERSION = 4;

export class KitFlowDB extends Dexie {
  malharias!: EntityTable<Malharia, 'id'>;
  teams!: EntityTable<Team, 'id'>;
  serviceTypes!: EntityTable<ServiceType, 'id'>;
  serviceExtras!: EntityTable<ServiceExtra, 'id'>;
  orders!: EntityTable<Order, 'id'>;
  playerPieces!: EntityTable<PlayerPiece, 'id'>;
  orderHistory!: EntityTable<OrderHistoryEvent, 'id'>;
  orderFiles!: EntityTable<OrderFile, 'id'>;
  timeSessions!: EntityTable<TimeSession, 'id'>;
  orderChecklist!: EntityTable<OrderChecklistItem, 'id'>;
  orderExtras!: EntityTable<OrderExtraLine, 'id'>;
  malhariaPrices!: EntityTable<MalhariaPriceOverride, 'id'>;
  settings!: EntityTable<AppSettings, 'id'>;

  constructor() {
    // Keep IndexedDB name for compatibility with existing local data.
    super('UniformFlowDB');

    this.version(1).stores({
      malharias: 'id, nome, ativo, arquivado, dataCadastro',
      teams: 'id, malhariaId, nome, arquivado, dataCadastro',
      serviceTypes: 'id, slug, ativo, ordem',
      orders:
        'id, codigoPedido, malhariaId, timeId, tipoServicoId, status, situacaoPagamento, dataPedido, arquivado, dataCriacao',
      playerPieces: 'id, pedidoId, tamanho, ordem',
      settings: 'id',
    });

    this.version(2).stores({
      malharias: 'id, nome, ativo, arquivado, dataCadastro',
      teams: 'id, malhariaId, nome, arquivado, dataCadastro',
      serviceTypes: 'id, slug, ativo, ordem',
      orders:
        'id, codigoPedido, malhariaId, timeId, tipoServicoId, status, situacaoPagamento, dataPedido, arquivado, dataCriacao',
      playerPieces: 'id, pedidoId, tamanho, ordem',
      orderHistory: 'id, pedidoId, tipo, data',
      settings: 'id',
    });

    this.version(3).stores({
      malharias: 'id, nome, ativo, arquivado, dataCadastro',
      teams: 'id, malhariaId, nome, arquivado, dataCadastro',
      serviceTypes: 'id, slug, ativo, ordem',
      orders:
        'id, codigoPedido, malhariaId, timeId, tipoServicoId, status, situacaoPagamento, dataPedido, arquivado, dataCriacao, pedidoOriginalId',
      playerPieces: 'id, pedidoId, tamanho, ordem',
      orderHistory: 'id, pedidoId, tipo, data',
      orderFiles: 'id, pedidoId, categoria, dataUpload',
      timeSessions: 'id, pedidoId, inicio',
      orderChecklist: 'id, pedidoId, key, ordem',
      malhariaPrices: 'id, malhariaId, tipoServicoId, [malhariaId+tipoServicoId]',
      settings: 'id',
    });

    this.version(4).stores({
      malharias: 'id, nome, ativo, arquivado, dataCadastro',
      teams: 'id, malhariaId, nome, arquivado, dataCadastro',
      serviceTypes: 'id, slug, ativo, ordem',
      serviceExtras: 'id, nome, ativo, ordem',
      orders:
        'id, codigoPedido, malhariaId, timeId, tipoServicoId, status, situacaoPagamento, dataPedido, arquivado, dataCriacao, pedidoOriginalId',
      playerPieces: 'id, pedidoId, tamanho, ordem',
      orderHistory: 'id, pedidoId, tipo, data',
      orderFiles: 'id, pedidoId, categoria, dataUpload',
      timeSessions: 'id, pedidoId, inicio',
      orderChecklist: 'id, pedidoId, key, ordem',
      orderExtras: 'id, pedidoId, ordem',
      malhariaPrices: 'id, malhariaId, tipoServicoId, [malhariaId+tipoServicoId]',
      settings: 'id',
    });
  }
}

export const db = new KitFlowDB();
