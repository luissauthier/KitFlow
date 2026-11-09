import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import Database from 'better-sqlite3';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const DATA_DIR = process.env.KITFLOW_DATA_DIR
  ? path.resolve(process.env.KITFLOW_DATA_DIR)
  : path.resolve(__dirname, '../../data');
export const FILES_DIR = path.join(DATA_DIR, 'files');
export const DB_PATH = path.join(DATA_DIR, 'kitflow.sqlite');

export const SCHEMA_VERSION = 5;

fs.mkdirSync(FILES_DIR, { recursive: true });

export const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
  CREATE TABLE IF NOT EXISTS settings (
    id TEXT PRIMARY KEY,
    json TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS malharias (
    id TEXT PRIMARY KEY,
    json TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS teams (
    id TEXT PRIMARY KEY,
    malharia_id TEXT NOT NULL,
    json TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_teams_malharia ON teams(malharia_id);

  CREATE TABLE IF NOT EXISTS service_types (
    id TEXT PRIMARY KEY,
    json TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS service_extras (
    id TEXT PRIMARY KEY,
    json TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS malharia_prices (
    id TEXT PRIMARY KEY,
    malharia_id TEXT NOT NULL,
    tipo_servico_id TEXT NOT NULL,
    json TEXT NOT NULL,
    UNIQUE(malharia_id, tipo_servico_id)
  );
  CREATE INDEX IF NOT EXISTS idx_malharia_prices_malharia ON malharia_prices(malharia_id);

  CREATE TABLE IF NOT EXISTS orders (
    id TEXT PRIMARY KEY,
    codigo_pedido TEXT NOT NULL UNIQUE,
    json TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_orders_codigo ON orders(codigo_pedido);

  CREATE TABLE IF NOT EXISTS player_pieces (
    id TEXT PRIMARY KEY,
    pedido_id TEXT NOT NULL,
    json TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_player_pieces_pedido ON player_pieces(pedido_id);

  CREATE TABLE IF NOT EXISTS order_history (
    id TEXT PRIMARY KEY,
    pedido_id TEXT NOT NULL,
    json TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_order_history_pedido ON order_history(pedido_id);

  CREATE TABLE IF NOT EXISTS order_files (
    id TEXT PRIMARY KEY,
    pedido_id TEXT NOT NULL,
    storage_path TEXT NOT NULL,
    json TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_order_files_pedido ON order_files(pedido_id);

  CREATE TABLE IF NOT EXISTS time_sessions (
    id TEXT PRIMARY KEY,
    pedido_id TEXT NOT NULL,
    json TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_time_sessions_pedido ON time_sessions(pedido_id);

  CREATE TABLE IF NOT EXISTS order_checklist (
    id TEXT PRIMARY KEY,
    pedido_id TEXT NOT NULL,
    json TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_order_checklist_pedido ON order_checklist(pedido_id);

  CREATE TABLE IF NOT EXISTS order_extras (
    id TEXT PRIMARY KEY,
    pedido_id TEXT NOT NULL,
    json TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_order_extras_pedido ON order_extras(pedido_id);

  CREATE TABLE IF NOT EXISTS order_revisions (
    id TEXT PRIMARY KEY,
    pedido_id TEXT NOT NULL,
    json TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_order_revisions_pedido ON order_revisions(pedido_id);
`);

export function parseJson<T>(raw: string): T {
  return JSON.parse(raw) as T;
}

export function toJson(value: unknown): string {
  return JSON.stringify(value);
}

export function getAllJson<T>(table: string): T[] {
  const rows = db.prepare(`SELECT json FROM ${table}`).all() as Array<{ json: string }>;
  return rows.map((row) => parseJson<T>(row.json));
}

export function getByIdJson<T>(table: string, id: string): T | undefined {
  const row = db.prepare(`SELECT json FROM ${table} WHERE id = ?`).get(id) as
    | { json: string }
    | undefined;
  return row ? parseJson<T>(row.json) : undefined;
}

export function upsertJson(table: string, id: string, entity: unknown, extra?: Record<string, unknown>) {
  if (extra && Object.keys(extra).length > 0) {
    const cols = ['id', ...Object.keys(extra), 'json'];
    const placeholders = cols.map(() => '?').join(', ');
    const updates = cols
      .filter((c) => c !== 'id')
      .map((c) => `${c} = excluded.${c}`)
      .join(', ');
    const values = [id, ...Object.values(extra), toJson(entity)];
    db.prepare(
      `INSERT INTO ${table} (${cols.join(', ')}) VALUES (${placeholders})
       ON CONFLICT(id) DO UPDATE SET ${updates}`,
    ).run(...values);
    return;
  }
  db.prepare(
    `INSERT INTO ${table} (id, json) VALUES (?, ?)
     ON CONFLICT(id) DO UPDATE SET json = excluded.json`,
  ).run(id, toJson(entity));
}

export function deleteById(table: string, id: string): void {
  db.prepare(`DELETE FROM ${table} WHERE id = ?`).run(id);
}

export function deleteWhere(table: string, column: string, value: string): void {
  db.prepare(`DELETE FROM ${table} WHERE ${column} = ?`).run(value);
}

export function getWhereJson<T>(table: string, column: string, value: string): T[] {
  const rows = db.prepare(`SELECT json FROM ${table} WHERE ${column} = ?`).all(value) as Array<{
    json: string;
  }>;
  return rows.map((row) => parseJson<T>(row.json));
}

export function countWhere(table: string, column: string, value: string): number {
  const row = db.prepare(`SELECT COUNT(*) as c FROM ${table} WHERE ${column} = ?`).get(value) as {
    c: number;
  };
  return row.c;
}

export function countTable(table: string): number {
  const row = db.prepare(`SELECT COUNT(*) as c FROM ${table}`).get() as { c: number };
  return row.c;
}

export function clearAllTables(): void {
  const tables = [
    'order_revisions',
    'order_extras',
    'order_checklist',
    'time_sessions',
    'order_files',
    'order_history',
    'player_pieces',
    'orders',
    'malharia_prices',
    'service_extras',
    'service_types',
    'teams',
    'malharias',
    'settings',
  ];
  const tx = db.transaction(() => {
    for (const table of tables) {
      db.prepare(`DELETE FROM ${table}`).run();
    }
  });
  tx();
}
