export interface FieldErrors {
  [field: string]: string | undefined;
}

export function required(value: string | number | undefined | null, message: string): string | undefined {
  if (value === undefined || value === null) return message;
  if (typeof value === 'string' && value.trim() === '') return message;
  return undefined;
}

export function positiveNumber(value: number, message: string): string | undefined {
  if (!Number.isFinite(value) || value <= 0) return message;
  return undefined;
}

export function hasErrors(errors: FieldErrors): boolean {
  return Object.values(errors).some(Boolean);
}
