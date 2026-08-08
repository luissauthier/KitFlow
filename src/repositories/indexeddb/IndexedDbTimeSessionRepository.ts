import { db } from '@/db';
import type { TimeSession, TimeSessionInput } from '@/types';
import { createId, nowIso } from '@/utils';
import type { TimeSessionRepository } from '../TimeSessionRepository';

function minutesBetween(inicio: string, fim: string): number {
  const ms = new Date(fim).getTime() - new Date(inicio).getTime();
  return Math.max(0, Math.round(ms / 60000));
}

export class IndexedDbTimeSessionRepository implements TimeSessionRepository {
  async getByOrder(pedidoId: string): Promise<TimeSession[]> {
    const items = await db.timeSessions.where('pedidoId').equals(pedidoId).toArray();
    return items.sort((a, b) => b.inicio.localeCompare(a.inicio));
  }

  async getOpenSession(pedidoId: string): Promise<TimeSession | undefined> {
    const items = await this.getByOrder(pedidoId);
    return items.find((item) => !item.fim);
  }

  async start(pedidoId: string, observacao?: string): Promise<TimeSession> {
    const open = await this.getOpenSession(pedidoId);
    if (open) throw new Error('Já existe uma sessão em andamento neste pedido.');
    return this.create({
      pedidoId,
      inicio: nowIso(),
      observacao,
    });
  }

  async stop(sessionId: string): Promise<TimeSession> {
    const existing = await db.timeSessions.get(sessionId);
    if (!existing) throw new Error('Sessão não encontrada.');
    if (existing.fim) return existing;
    const fim = nowIso();
    const updated: TimeSession = {
      ...existing,
      fim,
      duracaoMinutos: minutesBetween(existing.inicio, fim),
    };
    await db.timeSessions.put(updated);
    return updated;
  }

  async create(input: TimeSessionInput): Promise<TimeSession> {
    const entity: TimeSession = {
      ...input,
      id: createId('time'),
      duracaoMinutos:
        input.duracaoMinutos ??
        (input.fim ? minutesBetween(input.inicio, input.fim) : undefined),
    };
    await db.timeSessions.add(entity);
    return entity;
  }

  async remove(id: string): Promise<void> {
    await db.timeSessions.delete(id);
  }

  async totalMinutes(pedidoId: string): Promise<number> {
    const sessions = await this.getByOrder(pedidoId);
    return sessions.reduce((sum, session) => {
      if (session.duracaoMinutos != null) return sum + session.duracaoMinutos;
      if (!session.fim) return sum + minutesBetween(session.inicio, nowIso());
      return sum;
    }, 0);
  }

  async sumAllMinutes(): Promise<number> {
    const sessions = await db.timeSessions.toArray();
    return sessions.reduce((sum, session) => {
      if (session.duracaoMinutos != null) return sum + session.duracaoMinutos;
      if (!session.fim) return sum + minutesBetween(session.inicio, nowIso());
      return sum;
    }, 0);
  }
}
