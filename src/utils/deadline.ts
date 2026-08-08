export function deadlineTone(prazo?: string | null): 'success' | 'warning' | 'danger' | 'neutral' {
  if (!prazo) return 'neutral';
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const due = new Date(prazo);
  due.setHours(0, 0, 0, 0);
  const diffDays = Math.ceil((due.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays < 0) return 'danger';
  if (diffDays <= 3) return 'warning';
  return 'success';
}

export function deadlineLabel(prazo?: string | null): string {
  if (!prazo) return 'Sem prazo';
  const tone = deadlineTone(prazo);
  if (tone === 'danger') return 'Atrasado';
  if (tone === 'warning') return '≤ 3 dias';
  return 'No prazo';
}
