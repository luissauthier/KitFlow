import type { Team, TeamInput } from '@/types';

export interface TeamRepository {
  getAll(includeArchived?: boolean): Promise<Team[]>;
  getByMalharia(malhariaId: string, includeArchived?: boolean): Promise<Team[]>;
  getById(id: string): Promise<Team | undefined>;
  create(input: TeamInput): Promise<Team>;
  update(id: string, input: Partial<TeamInput>): Promise<Team>;
  archive(id: string): Promise<void>;
  unarchive(id: string): Promise<void>;
  remove(id: string): Promise<void>;
}
