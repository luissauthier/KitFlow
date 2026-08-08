import type { MalhariaRepository } from './MalhariaRepository';
import type { MalhariaPriceRepository } from './MalhariaPriceRepository';
import type { OrderChecklistRepository } from './OrderChecklistRepository';
import type { OrderExtraRepository, ServiceExtraRepository } from './ServiceExtraRepository';
import type { OrderFileRepository } from './OrderFileRepository';
import type { OrderHistoryRepository } from './OrderHistoryRepository';
import type { OrderRepository } from './OrderRepository';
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
import { IndexedDbPlayerPieceRepository } from './indexeddb/IndexedDbPlayerPieceRepository';
import { IndexedDbServiceExtraRepository } from './indexeddb/IndexedDbServiceExtraRepository';
import { IndexedDbServiceTypeRepository } from './indexeddb/IndexedDbServiceTypeRepository';
import { IndexedDbSettingsRepository } from './indexeddb/IndexedDbSettingsRepository';
import { IndexedDbTeamRepository } from './indexeddb/IndexedDbTeamRepository';
import { IndexedDbTimeSessionRepository } from './indexeddb/IndexedDbTimeSessionRepository';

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
  malhariaPrices: MalhariaPriceRepository;
  settings: SettingsRepository;
}

export const repositories: Repositories = {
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
  malhariaPrices: new IndexedDbMalhariaPriceRepository(),
  settings: new IndexedDbSettingsRepository(),
};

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
export type { MalhariaPriceRepository } from './MalhariaPriceRepository';
export type { SettingsRepository } from './SettingsRepository';
