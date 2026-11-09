import type { TimeSession, TimeSessionInput } from '@/types';
import type { TimeSessionRepository } from '../TimeSessionRepository';
import { apiJson, qs } from './client';

export class HttpTimeSessionRepository implements TimeSessionRepository {
  getByOrder(pedidoId: string): Promise<TimeSession[]> {
    return apiJson(`/time-sessions${qs({ pedidoId })}`);
  }

  async getOpenSession(pedidoId: string): Promise<TimeSession | undefined> {
    const open = await apiJson<TimeSession | null>(`/time-sessions/open${qs({ pedidoId })}`);
    return open ?? undefined;
  }

  start(pedidoId: string, observacao?: string): Promise<TimeSession> {
    return apiJson('/time-sessions/start', { method: 'POST', json: { pedidoId, observacao } });
  }

  stop(sessionId: string): Promise<TimeSession> {
    return apiJson(`/time-sessions/${sessionId}/stop`, { method: 'POST' });
  }

  create(input: TimeSessionInput): Promise<TimeSession> {
    return apiJson('/time-sessions', { method: 'POST', json: input });
  }

  async remove(id: string): Promise<void> {
    await apiJson(`/time-sessions/${id}`, { method: 'DELETE' });
  }

  async totalMinutes(pedidoId: string): Promise<number> {
    const result = await apiJson<{ total: number }>(`/time-sessions/total${qs({ pedidoId })}`);
    return result.total;
  }

  async sumAllMinutes(): Promise<number> {
    const result = await apiJson<{ total: number }>('/time-sessions/total');
    return result.total;
  }
}
