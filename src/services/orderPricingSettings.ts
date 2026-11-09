import type { OrderPricingSettings, QuantityPriceSchedule } from '@/types';

function schedule(
  tiers: QuantityPriceSchedule['tiers'],
  baseQty: number,
  basePrice: number,
  extraUnitPrice: number,
): QuantityPriceSchedule {
  return { tiers, baseQty, basePrice, extraUnitPrice };
}

export const DEFAULT_ORDER_PRICING: OrderPricingSettings = {
  comboCalcoes: schedule(
    [
      { maxQty: 5, price: 25 },
      { maxQty: 10, price: 30 },
      { maxQty: 20, price: 40 },
    ],
    20,
    40,
    2,
  ),
  calcoesOnly: {
    'somente-arte': schedule([{ maxQty: 10, price: 80 }, { maxQty: 20, price: 80 }], 20, 80, 0),
    'arte-pronta': schedule([{ maxQty: 10, price: 60 }, { maxQty: 20, price: 90 }], 20, 90, 2),
    adaptacao: schedule([{ maxQty: 10, price: 105 }, { maxQty: 20, price: 130 }], 20, 130, 2),
    'criacao-completa': schedule([{ maxQty: 10, price: 120 }, { maxQty: 20, price: 140 }], 20, 140, 2),
    default: schedule([{ maxQty: 10, price: 80 }, { maxQty: 20, price: 80 }], 20, 80, 0),
  },
  reposicaoCamisetas: schedule(
    [
      { maxQty: 1, price: 8 },
      { maxQty: 2, price: 14 },
      { maxQty: 3, price: 18 },
      { maxQty: 4, price: 22 },
      { maxQty: 5, price: 25 },
    ],
    5,
    25,
    4,
  ),
  reposicaoCalcoes: schedule(
    [
      { maxQty: 1, price: 5 },
      { maxQty: 2, price: 8 },
      { maxQty: 3, price: 10 },
      { maxQty: 4, price: 12 },
      { maxQty: 5, price: 14 },
    ],
    5,
    14,
    2,
  ),
  moldeAdicional: 20,
};