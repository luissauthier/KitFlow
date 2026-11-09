export type {
  Malharia,
  Team,
  PriceTier,
  QuantityPriceSchedule,
  OrderPricingSettings,
  ServiceType,
  MalhariaPriceOverride,
  FileCategory,
  OrderFile,
  TimeSession,
  ChecklistTemplateItem,
  OrderChecklistItem,
  Order,
  PlayerPiece,
  OrderHistoryEvent,
  OrderRevision,
  HistoryEventType,
  ProfileSettings,
  AppSettings,
  ServiceExtra,
  OrderExtraLine,
  MalhariaInput,
  TeamInput,
  ServiceTypeInput,
  OrderInput,
  PlayerPieceInput,
  OrderHistoryInput,
  MalhariaPriceOverrideInput,
  OrderFileInput,
  TimeSessionInput,
  OrderChecklistItemInput,
  ServiceExtraInput,
  OrderExtraLineInput,
  OrderRevisionInput,
} from './entities';

export type { OrderStatus, PaymentStatus, Priority, PricingMode } from './enums';

export {
  ORDER_STATUS_LABELS,
  PAYMENT_STATUS_LABELS,
  PRIORITY_LABELS,
  ACTIVE_ORDER_STATUSES,
} from './enums';

export const FILE_CATEGORY_LABELS: Record<
  import('./entities').FileCategory,
  string
> = {
  referencia: 'Referência',
  arte_base: 'Arte-base',
  escudo: 'Escudo',
  patrocinador: 'Patrocinador',
  planilha: 'Planilha',
  arte_aprovacao: 'Arte para aprovação',
  arte_final: 'Arte final',
  modelo_final: 'Modelo final',
  outros: 'Outros',
};

export const DEFAULT_CHECKLIST_TEMPLATE: import('./entities').ChecklistTemplateItem[] = [
  { key: 'arte_base', label: 'Arte-base recebida', obrigatorio: true },
  { key: 'escudo', label: 'Escudo recebido', obrigatorio: false },
  { key: 'patrocinadores', label: 'Patrocinadores recebidos', obrigatorio: false },
  { key: 'lista_jogadores', label: 'Lista de jogadores recebida', obrigatorio: true },
  { key: 'arte_aprovada', label: 'Arte aprovada', obrigatorio: true },
  { key: 'nomes', label: 'Nomes conferidos', obrigatorio: false },
  { key: 'numeros', label: 'Números conferidos', obrigatorio: false },
  { key: 'tamanhos', label: 'Tamanhos conferidos', obrigatorio: true },
  { key: 'graduacao', label: 'Graduação concluída', obrigatorio: true },
  { key: 'arquivos_exportados', label: 'Arquivos exportados', obrigatorio: true },
  { key: 'arquivos_enviados', label: 'Arquivos enviados', obrigatorio: true },
];

export const DEFAULT_SERVICE_EXTRAS: import('./entities').ServiceExtra[] = [
  {
    id: 'extra-vetorizacao',
    nome: 'Vetorização de escudo',
    descricao: 'Vetorização de escudo fornecido em bitmap.',
    precoPadrao: 20,
    ativo: true,
    ordem: 1,
  },
  {
    id: 'extra-reconstrucao',
    nome: 'Reconstrução de patrocinador',
    precoPadrao: 15,
    ativo: true,
    ordem: 2,
  },
  {
    id: 'extra-alteracao',
    nome: 'Alteração adicional',
    precoPadrao: 10,
    ativo: true,
    ordem: 3,
  },
  {
    id: 'extra-escudo',
    nome: 'Criação de escudo',
    precoPadrao: 40,
    ativo: true,
    ordem: 4,
  },
  {
    id: 'extra-tratamento',
    nome: 'Tratamento de imagem',
    precoPadrao: 15,
    ativo: true,
    ordem: 5,
  },
  {
    id: 'extra-elemento',
    nome: 'Elemento exclusivo',
    precoPadrao: 25,
    ativo: true,
    ordem: 6,
  },
];
