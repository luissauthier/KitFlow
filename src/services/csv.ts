import Papa from 'papaparse';
import type { PlayerPiece, PlayerPieceInput } from '@/types';

export interface CsvPlayerRow {
  nome?: string;
  numero?: string;
  tamanho: string;
  quantidade?: number;
  observacao?: string;
}

export interface CsvParseResult {
  rows: CsvPlayerRow[];
  errors: string[];
}

function normalizeHeader(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, '');
}

const HEADER_MAP: Record<string, keyof CsvPlayerRow> = {
  nome: 'nome',
  nomes: 'nome',
  name: 'nome',
  numero: 'numero',
  number: 'numero',
  num: 'numero',
  tamanho: 'tamanho',
  size: 'tamanho',
  tam: 'tamanho',
  quantidade: 'quantidade',
  qty: 'quantidade',
  qtd: 'quantidade',
  observacao: 'observacao',
  obs: 'observacao',
};

export function parsePlayersCsv(csvText: string): CsvParseResult {
  const parsed = Papa.parse<Record<string, string>>(csvText, {
    header: true,
    skipEmptyLines: true,
  });

  const errors: string[] = [];
  if (parsed.errors.length > 0) {
    for (const err of parsed.errors.slice(0, 5)) {
      errors.push(`Linha ${err.row ?? '?'}: ${err.message}`);
    }
  }

  const rows: CsvPlayerRow[] = [];

  parsed.data.forEach((raw, index) => {
    const mapped: Partial<CsvPlayerRow> = {};
    for (const [key, value] of Object.entries(raw)) {
      const field = HEADER_MAP[normalizeHeader(key)];
      if (!field) continue;
      if (field === 'quantidade') {
        const qty = Number.parseInt(String(value).trim(), 10);
        mapped.quantidade = Number.isFinite(qty) && qty > 0 ? qty : 1;
      } else if (field === 'tamanho') {
        mapped.tamanho = String(value).trim().toUpperCase();
      } else {
        mapped[field] = String(value).trim();
      }
    }

    if (!mapped.tamanho) {
      errors.push(`Linha ${index + 2}: tamanho é obrigatório.`);
      return;
    }

    rows.push({
      nome: mapped.nome || undefined,
      numero: mapped.numero || undefined,
      tamanho: mapped.tamanho,
      quantidade: mapped.quantidade ?? 1,
      observacao: mapped.observacao || undefined,
    });
  });

  return { rows, errors };
}

export function toMoldesMasterCsv(pieces: PlayerPiece[]): string {
  const data = pieces.map((piece) => ({
    NOMES: piece.nome ?? '',
    NUM: piece.numero ?? '',
    TAM: piece.tamanho,
  }));
  return Papa.unparse(data, { quotes: false });
}

export function toFullPlayersCsv(
  pieces: PlayerPiece[],
  meta: { pedido: string; time: string },
): string {
  const data = pieces.map((piece) => ({
    pedido: meta.pedido,
    time: meta.time,
    nome: piece.nome ?? '',
    numero: piece.numero ?? '',
    tamanho: piece.tamanho,
    quantidade: piece.quantidade,
  }));
  return Papa.unparse(data);
}

export function downloadCsv(filename: string, content: string): void {
  const blob = new Blob([`\uFEFF${content}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

export function csvRowsToPieceInputs(
  pedidoId: string,
  rows: CsvPlayerRow[],
): PlayerPieceInput[] {
  return rows.map((row, index) => ({
    pedidoId,
    nome: row.nome,
    numero: row.numero,
    tamanho: row.tamanho,
    quantidade: row.quantidade ?? 1,
    observacao: row.observacao,
    ordem: index,
  }));
}

export function summarizeSizes(pieces: Array<{ tamanho: string; quantidade: number }>): {
  bySize: Record<string, number>;
  total: number;
} {
  const bySize: Record<string, number> = {};
  let total = 0;
  for (const piece of pieces) {
    const qty = Math.max(1, piece.quantidade || 1);
    bySize[piece.tamanho] = (bySize[piece.tamanho] ?? 0) + qty;
    total += qty;
  }
  return { bySize, total };
}

export function findDuplicateNumbers(pieces: Array<{ numero?: string }>): string[] {
  const counts = new Map<string, number>();
  for (const piece of pieces) {
    const num = piece.numero?.trim();
    if (!num) continue;
    counts.set(num, (counts.get(num) ?? 0) + 1);
  }
  return [...counts.entries()].filter(([, count]) => count > 1).map(([num]) => num);
}
