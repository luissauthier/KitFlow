import { db } from '@/db';
import type { Team, TeamInput } from '@/types';
import { createId, nowIso } from '@/utils';
import type { TeamRepository } from '../TeamRepository';

export class IndexedDbTeamRepository implements TeamRepository {
  async getAll(includeArchived = false): Promise<Team[]> {
    const all = await db.teams.orderBy('nome').toArray();
    return includeArchived ? all : all.filter((item) => !item.arquivado);
  }

  async getByMalharia(malhariaId: string, includeArchived = false): Promise<Team[]> {
    const all = await db.teams.where('malhariaId').equals(malhariaId).sortBy('nome');
    return includeArchived ? all : all.filter((item) => !item.arquivado);
  }

  async getById(id: string): Promise<Team | undefined> {
    return db.teams.get(id);
  }

  async create(input: TeamInput): Promise<Team> {
    const entity: Team = {
      ...input,
      id: createId('team'),
      arquivado: input.arquivado ?? false,
      dataCadastro: nowIso(),
    };
    await db.teams.add(entity);
    return entity;
  }

  async update(id: string, input: Partial<TeamInput>): Promise<Team> {
    const existing = await db.teams.get(id);
    if (!existing) throw new Error('Time não encontrado.');
    const updated: Team = { ...existing, ...input, id };
    await db.teams.put(updated);
    return updated;
  }

  async archive(id: string): Promise<void> {
    await this.update(id, { arquivado: true });
  }

  async unarchive(id: string): Promise<void> {
    await this.update(id, { arquivado: false });
  }

  async remove(id: string): Promise<void> {
    const orders = await db.orders.where('timeId').equals(id).count();
    if (orders > 0) {
      throw new Error('Não é possível excluir um time com pedidos. Arquive-o.');
    }
    await db.teams.delete(id);
  }
}
