export type OrderStatus =
  | 'novo'
  | 'aguardando_arquivos'
  | 'em_criacao'
  | 'em_adaptacao'
  | 'aguardando_aprovacao'
  | 'ajustes_solicitados'
  | 'personalizacao'
  | 'graduacao'
  | 'pronto_para_producao'
  | 'entregue'
  | 'cancelado';

export type PaymentStatus = 'pendente' | 'parcial' | 'pago' | 'cancelado';

export type Priority = 'normal' | 'alta' | 'urgente';

export type PricingMode = 'fixed' | 'tiered' | 'base_plus_extra';

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  novo: 'Novo',
  aguardando_arquivos: 'Aguardando arquivos',
  em_criacao: 'Em criação',
  em_adaptacao: 'Em adaptação',
  aguardando_aprovacao: 'Aguardando aprovação',
  ajustes_solicitados: 'Ajustes solicitados',
  personalizacao: 'Personalização',
  graduacao: 'Graduação',
  pronto_para_producao: 'Pronto para produção',
  entregue: 'Entregue',
  cancelado: 'Cancelado',
};

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  pendente: 'Pendente',
  parcial: 'Parcial',
  pago: 'Pago',
  cancelado: 'Cancelado',
};

export const PRIORITY_LABELS: Record<Priority, string> = {
  normal: 'Normal',
  alta: 'Alta',
  urgente: 'Urgente',
};

export const ACTIVE_ORDER_STATUSES: OrderStatus[] = [
  'novo',
  'aguardando_arquivos',
  'em_criacao',
  'em_adaptacao',
  'aguardando_aprovacao',
  'ajustes_solicitados',
  'personalizacao',
  'graduacao',
  'pronto_para_producao',
];
