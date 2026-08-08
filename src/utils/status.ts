import type { OrderStatus, PaymentStatus, Priority } from '@/types';

export function statusTone(status: OrderStatus): 'neutral' | 'brand' | 'success' | 'warning' | 'danger' {
  switch (status) {
    case 'entregue':
      return 'success';
    case 'cancelado':
      return 'danger';
    case 'aguardando_aprovacao':
    case 'ajustes_solicitados':
      return 'warning';
    case 'pronto_para_producao':
      return 'brand';
    default:
      return 'neutral';
  }
}

export function paymentTone(
  status: PaymentStatus,
): 'neutral' | 'brand' | 'success' | 'warning' | 'danger' {
  switch (status) {
    case 'pago':
      return 'success';
    case 'parcial':
      return 'warning';
    case 'cancelado':
      return 'danger';
    default:
      return 'neutral';
  }
}

export function priorityTone(priority: Priority): 'neutral' | 'warning' | 'danger' {
  switch (priority) {
    case 'urgente':
      return 'danger';
    case 'alta':
      return 'warning';
    default:
      return 'neutral';
  }
}
