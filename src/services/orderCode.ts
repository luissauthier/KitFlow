export function formatOrderCode(sequence: number): string {
  return `PED-${String(sequence).padStart(4, '0')}`;
}
