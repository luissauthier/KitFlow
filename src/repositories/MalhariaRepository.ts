import type { Malharia, MalhariaInput } from '@/types';

export interface MalhariaRepository {
  getAll(includeArchived?: boolean): Promise<Malharia[]>;
  getById(id: string): Promise<Malharia | undefined>;
  create(input: MalhariaInput): Promise<Malharia>;
  update(id: string, input: Partial<MalhariaInput>): Promise<Malharia>;
  archive(id: string): Promise<void>;
  unarchive(id: string): Promise<void>;
  remove(id: string): Promise<void>;
}
