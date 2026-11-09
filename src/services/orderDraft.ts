import type { Priority } from '@/types';

const DRAFT_KEY = 'kitflow:new-order-draft';
const LEGACY_DRAFT_KEY = 'uniformflow:new-order-draft';

export interface NewOrderDraft {
  version: 1;
  savedAt: string;
  step: number;
  malhariaId: string;
  timeId: string;
  tipoServicoId: string;
  nomeProjeto: string;
  descricao: string;
  quantidade: number;
  camisetasQty?: number;
  calcoesQty?: number;
  moldesAdicionaisQty?: number;
  moldesAdicionaisDescricao?: string;
  calcoesOnly?: boolean;
  dataPedido: string;
  prazo: string;
  prioridade: Priority;
  descontoValor: number;
  descontoPercent: number;
  acrescimos: number;
  valorManual: string;
  motivoAjuste: string;
  observacoes: string;
  pedidoOriginalId?: string;
  players: Array<{
    nome: string;
    numero: string;
    tamanho: string;
    quantidade: number;
  }>;
  extras: Array<{
    extraId?: string;
    nome: string;
    valorUnitario: number;
    quantidade: number;
  }>;
}

export function loadNewOrderDraft(): NewOrderDraft | null {
  try {
    const raw = localStorage.getItem(DRAFT_KEY) ?? localStorage.getItem(LEGACY_DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as NewOrderDraft;
    if (parsed?.version !== 1) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveNewOrderDraft(draft: Omit<NewOrderDraft, 'version' | 'savedAt'>): NewOrderDraft {
  const payload: NewOrderDraft = {
    ...draft,
    version: 1,
    savedAt: new Date().toISOString(),
  };
  localStorage.setItem(DRAFT_KEY, JSON.stringify(payload));
  localStorage.removeItem(LEGACY_DRAFT_KEY);
  return payload;
}

export function clearNewOrderDraft(): void {
  localStorage.removeItem(DRAFT_KEY);
  localStorage.removeItem(LEGACY_DRAFT_KEY);
}

export function hasNewOrderDraft(): boolean {
  return loadNewOrderDraft() != null;
}
