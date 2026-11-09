import { randomUUID } from 'node:crypto';

export function createId(prefix = 'id'): string {
  return `${prefix}_${randomUUID()}`;
}

export function nowIso(): string {
  return new Date().toISOString();
}

export function formatOrderCode(sequence: number): string {
  return `PED-${String(sequence).padStart(4, '0')}`;
}

export function minutesBetween(inicio: string, fim: string): number {
  const ms = new Date(fim).getTime() - new Date(inicio).getTime();
  return Math.max(0, Math.round(ms / 60000));
}
