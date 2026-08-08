import { format, formatDistanceToNow, isValid, parseISO } from 'date-fns';
import { ptBR } from 'date-fns/locale';

export function formatDate(value?: string | null, pattern = 'dd/MM/yyyy'): string {
  if (!value) return '—';
  const date = parseISO(value);
  if (!isValid(date)) return '—';
  return format(date, pattern, { locale: ptBR });
}

export function formatDateTime(value?: string | null): string {
  return formatDate(value, "dd/MM/yyyy 'às' HH:mm");
}

export function formatRelative(value?: string | null): string {
  if (!value) return '—';
  const date = parseISO(value);
  if (!isValid(date)) return '—';
  return formatDistanceToNow(date, { addSuffix: true, locale: ptBR });
}
