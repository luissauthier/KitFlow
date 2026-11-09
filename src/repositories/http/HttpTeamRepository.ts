import type { Team, TeamInput } from '@/types';
import type { TeamRepository } from '../TeamRepository';
import { apiJson, qs } from './client';

export class HttpTeamRepository implements TeamRepository {
  getAll(includeArchived = false): Promise<Team[]> {
    return apiJson(`/teams${qs({ includeArchived })}`);
  }

  getByMalharia(malhariaId: string, includeArchived = false): Promise<Team[]> {
    return apiJson(`/teams${qs({ malhariaId, includeArchived })}`);
  }

  async getById(id: string): Promise<Team | undefined> {
    try {
      return await apiJson<Team>(`/teams/${id}`);
    } catch {
      return undefined;
    }
  }

  create(input: TeamInput): Promise<Team> {
    return apiJson('/teams', { method: 'POST', json: input });
  }

  update(id: string, input: Partial<TeamInput>): Promise<Team> {
    return apiJson(`/teams/${id}`, { method: 'PATCH', json: input });
  }

  async archive(id: string): Promise<void> {
    await apiJson(`/teams/${id}/archive`, { method: 'POST' });
  }

  async unarchive(id: string): Promise<void> {
    await apiJson(`/teams/${id}/unarchive`, { method: 'POST' });
  }

  async remove(id: string): Promise<void> {
    await apiJson(`/teams/${id}`, { method: 'DELETE' });
  }
}
