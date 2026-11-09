import type { OrderStatus, PaymentStatus, Priority, PricingMode } from './enums';

export interface Malharia {
  id: string;
  nome: string;
  nomeFantasia?: string;
  responsavel?: string;
  telefone?: string;
  whatsapp?: string;
  email?: string;
  cidade?: string;
  estado?: string;
  observacoes?: string;
  ativo: boolean;
  arquivado: boolean;
  dataCadastro: string;
}

export interface Team {
  id: string;
  malhariaId: string;
  nome: string;
  cidade?: string;
  responsavel?: string;
  telefone?: string;
  observacoes?: string;
  arquivado: boolean;
  dataCadastro: string;
}

export interface PriceTier {
  /** null = faixa aberta (acima do limite anterior) */
  maxQty: number | null;
  price: number;
}

export interface QuantityPriceSchedule {
  tiers: PriceTier[];
  baseQty: number;
  basePrice: number;
  extraUnitPrice: number;
}

export interface OrderPricingSettings {
  comboCalcoes: QuantityPriceSchedule;
  calcoesOnly: Record<string, QuantityPriceSchedule>;
  reposicaoCamisetas: QuantityPriceSchedule;
  reposicaoCalcoes: QuantityPriceSchedule;
  moldeAdicional: number;
}

export interface ServiceType {
  id: string;
  slug: string;
  nome: string;
  descricao: string;
  inclui: string[];
  naoInclui: string[];
  revisoesIncluidas: number;
  ativo: boolean;
  ordem: number;
  pricingMode: PricingMode;
  fixedPrice?: number;
  tiers?: PriceTier[];
  baseQty?: number;
  basePrice?: number;
  extraUnitPrice?: number;
}

/** Override de preço de um serviço para uma malharia específica */
export interface MalhariaPriceOverride {
  id: string;
  malhariaId: string;
  tipoServicoId: string;
  pricingMode: PricingMode;
  fixedPrice?: number;
  tiers?: PriceTier[];
  baseQty?: number;
  basePrice?: number;
  extraUnitPrice?: number;
}

export type FileCategory =
  | 'referencia'
  | 'arte_base'
  | 'escudo'
  | 'patrocinador'
  | 'planilha'
  | 'arte_aprovacao'
  | 'arte_final'
  | 'modelo_final'
  | 'outros';

export interface OrderFile {
  id: string;
  pedidoId: string;
  nome: string;
  categoria: FileCategory;
  mimeType: string;
  size: number;
  blob: Blob;
  dataUpload: string;
  observacao?: string;
}

export interface TimeSession {
  id: string;
  pedidoId: string;
  inicio: string;
  fim?: string;
  duracaoMinutos?: number;
  observacao?: string;
}

export interface ChecklistTemplateItem {
  key: string;
  label: string;
  obrigatorio: boolean;
}

export interface OrderChecklistItem {
  id: string;
  pedidoId: string;
  key: string;
  label: string;
  obrigatorio: boolean;
  concluido: boolean;
  dataConclusao?: string;
  ordem: number;
}

export interface Order {
  id: string;
  codigoPedido: string;
  malhariaId: string;
  timeId: string;
  nomeProjeto: string;
  descricao?: string;
  dataPedido: string;
  prazo?: string;
  quantidade: number;
  camisetasQty?: number;
  calcoesQty?: number;
  moldesAdicionaisQty?: number;
  moldesAdicionaisDescricao?: string;
  calcoesOnly?: boolean;
  isReposicao?: boolean;
  tipoServicoId: string;
  status: OrderStatus;
  prioridade: Priority;
  valorCalculado: number;
  linhasPreco?: Array<{ label: string; amount: number }>;
  descontoValor: number;
  descontoPercent: number;
  acrescimos: number;
  valorFinal: number;
  valorPago: number;
  situacaoPagamento: PaymentStatus;
  dataPagamento?: string;
  motivoAjuste?: string;
  observacoes?: string;
  pedidoOriginalId?: string;
  revisoesIncluidas: number;
  revisoesUtilizadas: number;
  arquivado: boolean;
  dataCriacao: string;
  dataAtualizacao: string;
}

export interface PlayerPiece {
  id: string;
  pedidoId: string;
  nome?: string;
  numero?: string;
  tamanho: string;
  quantidade: number;
  observacao?: string;
  ordem: number;
}

export type HistoryEventType =
  | 'created'
  | 'status_changed'
  | 'payment_changed'
  | 'comment'
  | 'players_updated'
  | 'file_added'
  | 'file_removed'
  | 'time_session'
  | 'checklist_updated'
  | 'revision_registered'
  | 'revision_updated'
  | 'revision_removed'
  | 'updated';

export interface OrderHistoryEvent {
  id: string;
  pedidoId: string;
  tipo: HistoryEventType;
  mensagem: string;
  de?: string;
  para?: string;
  data: string;
}

export interface OrderRevision {
  id: string;
  pedidoId: string;
  descricao: string;
  dataCriacao: string;
  dataAtualizacao: string;
}

export interface ProfileSettings {
  nome?: string;
  nomeComercial?: string;
  telefone?: string;
  email?: string;
  cidade?: string;
  observacoes?: string;
}

export interface AppSettings {
  id: string;
  schemaVersion: number;
  systemName: string;
  profile: ProfileSettings;
  sizes: string[];
  nextOrderSequence: number;
  checklistTemplate: ChecklistTemplateItem[];
  orderPricing: OrderPricingSettings;
  theme: 'light' | 'dark' | 'system';
}

export interface ServiceExtra {
  id: string;
  nome: string;
  descricao?: string;
  precoPadrao: number;
  ativo: boolean;
  ordem: number;
}

export interface OrderExtraLine {
  id: string;
  pedidoId: string;
  extraId?: string;
  nome: string;
  valorUnitario: number;
  quantidade: number;
  ordem: number;
}

export type ServiceExtraInput = Omit<ServiceExtra, 'id'>;
export type OrderExtraLineInput = Omit<OrderExtraLine, 'id'>;


export type MalhariaInput = Omit<Malharia, 'id' | 'dataCadastro' | 'arquivado'> & {
  arquivado?: boolean;
};

export type TeamInput = Omit<Team, 'id' | 'dataCadastro' | 'arquivado'> & {
  arquivado?: boolean;
};

export type ServiceTypeInput = Omit<ServiceType, 'id'>;

export type OrderInput = Omit<
  Order,
  'id' | 'codigoPedido' | 'dataCriacao' | 'dataAtualizacao' | 'arquivado'
> & {
  arquivado?: boolean;
  codigoPedido?: string;
};

export type PlayerPieceInput = Omit<PlayerPiece, 'id'>;

export type OrderHistoryInput = Omit<OrderHistoryEvent, 'id' | 'data'> & {
  data?: string;
};

export type MalhariaPriceOverrideInput = Omit<MalhariaPriceOverride, 'id'>;

export type OrderFileInput = Omit<OrderFile, 'id' | 'dataUpload'> & {
  dataUpload?: string;
};

export type TimeSessionInput = Omit<TimeSession, 'id'>;

export type OrderChecklistItemInput = Omit<OrderChecklistItem, 'id'>;

export type OrderRevisionInput = Omit<OrderRevision, 'id' | 'dataCriacao' | 'dataAtualizacao'> & {
  dataCriacao?: string;
  dataAtualizacao?: string;
};
