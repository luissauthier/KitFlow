import type { MalhariaRepository } from './MalhariaRepository';
import type { MalhariaPriceRepository } from './MalhariaPriceRepository';
import type { OrderChecklistRepository } from './OrderChecklistRepository';
import type { OrderExtraRepository, ServiceExtraRepository } from './ServiceExtraRepository';
import type { OrderFileRepository } from './OrderFileRepository';
import type { OrderHistoryRepository } from './OrderHistoryRepository';
import type { OrderRepository } from './OrderRepository';
import type { OrderRevisionRepository } from './OrderRevisionRepository';
import type { PlayerPieceRepository } from './PlayerPieceRepository';
import type { ServiceTypeRepository } from './ServiceTypeRepository';
import type { SettingsRepository } from './SettingsRepository';
import type { TeamRepository } from './TeamRepository';
import type { TimeSessionRepository } from './TimeSessionRepository';
import { IndexedDbMalhariaPriceRepository } from './indexeddb/IndexedDbMalhariaPriceRepository';
import { IndexedDbMalhariaRepository } from './indexeddb/IndexedDbMalhariaRepository';
import { IndexedDbOrderChecklistRepository } from './indexeddb/IndexedDbOrderChecklistRepository';
import { IndexedDbOrderExtraRepository } from './indexeddb/IndexedDbOrderExtraRepository';
import { IndexedDbOrderFileRepository } from './indexeddb/IndexedDbOrderFileRepository';
import { IndexedDbOrderHistoryRepository } from './indexeddb/IndexedDbOrderHistoryRepository';
import { IndexedDbOrderRepository } from './indexeddb/IndexedDbOrderRepository';
import { IndexedDbOrderRevisionRepository } from './indexeddb/IndexedDbOrderRevisionRepository';
import { IndexedDbPlayerPieceRepository } from './indexeddb/IndexedDbPlayerPieceRepository';
import { IndexedDbServiceExtraRepository } from './indexeddb/IndexedDbServiceExtraRepository';
import { IndexedDbServiceTypeRepository } from './indexeddb/IndexedDbServiceTypeRepository';
import { IndexedDbSettingsRepository } from './indexeddb/IndexedDbSettingsRepository';
import { IndexedDbTeamRepository } from './indexeddb/IndexedDbTeamRepository';
import { IndexedDbTimeSessionRepository } from './indexeddb/IndexedDbTimeSessionRepository';
import { HttpMalhariaPriceRepository } from './http/HttpMalhariaPriceRepository';
import { HttpMalhariaRepository } from './http/HttpMalhariaRepository';
import { HttpOrderChecklistRepository } from './http/HttpOrderChecklistRepository';
import { HttpOrderExtraRepository, HttpServiceExtraRepository } from './http/HttpServiceExtraRepository';
import { HttpOrderFileRepository } from './http/HttpOrderFileRepository';
import { HttpOrderHistoryRepository } from './http/HttpOrderHistoryRepository';
import { HttpOrderRepository } from './http/HttpOrderRepository';
import { HttpOrderRevisionRepository } from './http/HttpOrderRevisionRepository';
import { HttpPlayerPieceRepository } from './http/HttpPlayerPieceRepository';
import { HttpServiceTypeRepository } from './http/HttpServiceTypeRepository';
import { HttpSettingsRepository } from './http/HttpSettingsRepository';
import { HttpTeamRepository } from './http/HttpTeamRepository';
import { HttpTimeSessionRepository } from './http/HttpTimeSessionRepository';

export interface Repositories {
  malharias: MalhariaRepository;
  teams: TeamRepository;
  serviceTypes: ServiceTypeRepository;
  serviceExtras: ServiceExtraRepository;
  orders: OrderRepository;
  playerPieces: PlayerPieceRepository;
  orderHistory: OrderHistoryRepository;
  orderFiles: OrderFileRepository;
  timeSessions: TimeSessionRepository;
  orderChecklist: OrderChecklistRepository;
  orderExtras: OrderExtraRepository;
  orderRevisions: OrderRevisionRepository;
  malhariaPrices: MalhariaPriceRepository;
  settings: SettingsRepository;
}

export type DataBackend = 'http' | 'indexeddb';

export function resolveDataBackend(): DataBackend {
  const raw = (import.meta.env?.VITE_DATA_BACKEND as string | undefined)?.toLowerCase();
  if (raw === 'http' || raw === 'indexeddb') return raw;
  // Local Vite default: SQLite API. Pages/production build: IndexedDB.
  return import.meta.env?.DEV ? 'http' : 'indexeddb';
}

export const dataBackend = resolveDataBackend();

function createRepositories(backend: DataBackend): Repositories {
  if (backend === 'http') {
    return {
      malharias: new HttpMalhariaRepository(),
      teams: new HttpTeamRepository(),
      serviceTypes: new HttpServiceTypeRepository(),
      serviceExtras: new HttpServiceExtraRepository(),
      orders: new HttpOrderRepository(),
      playerPieces: new HttpPlayerPieceRepository(),
      orderHistory: new HttpOrderHistoryRepository(),
      orderFiles: new HttpOrderFileRepository(),
      timeSessions: new HttpTimeSessionRepository(),
      orderChecklist: new HttpOrderChecklistRepository(),
      orderExtras: new HttpOrderExtraRepository(),
      orderRevisions: new HttpOrderRevisionRepository(),
      malhariaPrices: new HttpMalhariaPriceRepository(),
      settings: new HttpSettingsRepository(),
    };
  }

  return {
    malharias: new IndexedDbMalhariaRepository(),
    teams: new IndexedDbTeamRepository(),
    serviceTypes: new IndexedDbServiceTypeRepository(),
    serviceExtras: new IndexedDbServiceExtraRepository(),
    orders: new IndexedDbOrderRepository(),
    playerPieces: new IndexedDbPlayerPieceRepository(),
    orderHistory: new IndexedDbOrderHistoryRepository(),
    orderFiles: new IndexedDbOrderFileRepository(),
    timeSessions: new IndexedDbTimeSessionRepository(),
    orderChecklist: new IndexedDbOrderChecklistRepository(),
    orderExtras: new IndexedDbOrderExtraRepository(),
    orderRevisions: new IndexedDbOrderRevisionRepository(),
    malhariaPrices: new IndexedDbMalhariaPriceRepository(),
    settings: new IndexedDbSettingsRepository(),
  };
}

export const repositories: Repositories = createRepositories(dataBackend);

export type { MalhariaRepository } from './MalhariaRepository';
export type { TeamRepository } from './TeamRepository';
export type { ServiceTypeRepository } from './ServiceTypeRepository';
export type { ServiceExtraRepository, OrderExtraRepository } from './ServiceExtraRepository';
export type { OrderRepository } from './OrderRepository';
export type { PlayerPieceRepository } from './PlayerPieceRepository';
export type { OrderHistoryRepository } from './OrderHistoryRepository';
export type { OrderFileRepository } from './OrderFileRepository';
export type { TimeSessionRepository } from './TimeSessionRepository';
export type { OrderChecklistRepository } from './OrderChecklistRepository';
export type { OrderRevisionRepository } from './OrderRevisionRepository';
export type { MalhariaPriceRepository } from './MalhariaPriceRepository';
export type { SettingsRepository } from './SettingsRepository';
