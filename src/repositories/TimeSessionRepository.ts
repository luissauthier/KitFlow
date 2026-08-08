import type { TimeSession, TimeSessionInput } from '@/types';

export interface TimeSessionRepository {
  getByOrder(pedidoId: string): Promise<TimeSession[]>;
  getOpenSession(pedidoId: string): Promise<TimeSession | undefined>;
  start(pedidoId: string, observacao?: string): Promise<TimeSession>;
  stop(sessionId: string): Promise<TimeSession>;
  create(input: TimeSessionInput): Promise<TimeSession>;
  remove(id: string): Promise<void>;
  totalMinutes(pedidoId: string): Promise<number>;
  sumAllMinutes(): Promise<number>;
}
