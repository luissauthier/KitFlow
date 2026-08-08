import type { MalhariaPriceOverride, ServiceType } from '@/types';
import { calculateOrderPrice, type PriceAdjustments, type PriceCalculationResult } from './pricing';

export function applyPriceOverride(
  service: ServiceType,
  override?: MalhariaPriceOverride | null,
): ServiceType {
  if (!override) return service;
  return {
    ...service,
    pricingMode: override.pricingMode,
    fixedPrice: override.fixedPrice,
    tiers: override.tiers,
    baseQty: override.baseQty,
    basePrice: override.basePrice,
    extraUnitPrice: override.extraUnitPrice,
  };
}

export function calculateOrderPriceForClient(
  service: ServiceType,
  quantidade: number,
  override?: MalhariaPriceOverride | null,
  adjustments: PriceAdjustments = {},
): PriceCalculationResult & { usedMalhariaOverride: boolean } {
  const effective = applyPriceOverride(service, override);
  const result = calculateOrderPrice(effective, quantidade, adjustments);
  return { ...result, usedMalhariaOverride: Boolean(override) };
}

export function formatMinutes(totalMinutes: number): string {
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours <= 0) return `${minutes}min`;
  return `${hours}h ${String(minutes).padStart(2, '0')}min`;
}

export function revenuePerHour(valorFinal: number, totalMinutes: number): number | null {
  if (totalMinutes <= 0) return null;
  return Math.round(((valorFinal / totalMinutes) * 60 + Number.EPSILON) * 100) / 100;
}
