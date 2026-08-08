import type { ServiceType } from '@/types';

export interface PriceBreakdownLine {
  label: string;
  amount: number;
}

export interface PriceAdjustments {
  descontoValor?: number;
  descontoPercent?: number;
  acrescimos?: number;
  valorManual?: number | null;
  extras?: Array<{ label: string; amount: number }>;
}

export interface PriceCalculationResult {
  baseAmount: number;
  lines: PriceBreakdownLine[];
  descontoValor: number;
  descontoPercent: number;
  descontoAplicado: number;
  acrescimos: number;
  valorCalculado: number;
  valorFinal: number;
  usedManualOverride: boolean;
}

function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function calculateBaseFromService(
  service: ServiceType,
  quantidade: number,
): { amount: number; lines: PriceBreakdownLine[] } {
  const qty = Math.max(0, quantidade);

  if (service.pricingMode === 'fixed') {
    const amount = service.fixedPrice ?? 0;
    return {
      amount,
      lines: [{ label: 'Valor fixo do serviço', amount }],
    };
  }

  if (service.pricingMode === 'base_plus_extra') {
    const baseQty = service.baseQty ?? 0;
    const basePrice = service.basePrice ?? 0;
    const extraUnit = service.extraUnitPrice ?? 0;
    const lines: PriceBreakdownLine[] = [
      { label: `Base até ${baseQty} peça(s)`, amount: basePrice },
    ];

    if (qty > baseQty) {
      const extras = qty - baseQty;
      const extraAmount = extras * extraUnit;
      lines.push({
        label: `${extras} adicional(is) × ${extraUnit.toFixed(2)}`,
        amount: extraAmount,
      });
      return { amount: basePrice + extraAmount, lines };
    }

    return { amount: basePrice, lines };
  }

  // tiered
  const tiers = [...(service.tiers ?? [])].sort((a, b) => {
    if (a.maxQty === null) return 1;
    if (b.maxQty === null) return -1;
    return a.maxQty - b.maxQty;
  });

  for (const tier of tiers) {
    if (tier.maxQty !== null && qty <= tier.maxQty) {
      return {
        amount: tier.price,
        lines: [{ label: `Faixa até ${tier.maxQty} peça(s)`, amount: tier.price }],
      };
    }
  }

  const baseQty = service.baseQty ?? tiers.at(-1)?.maxQty ?? 0;
  const basePrice = service.basePrice ?? tiers.at(-1)?.price ?? 0;
  const extraUnit = service.extraUnitPrice ?? 0;
  const lines: PriceBreakdownLine[] = [
    { label: `Base até ${baseQty} peça(s)`, amount: basePrice },
  ];

  if (qty > baseQty) {
    const extras = qty - baseQty;
    const extraAmount = extras * extraUnit;
    lines.push({
      label: `${extras} adicional(is) × ${extraUnit.toFixed(2)}`,
      amount: extraAmount,
    });
    return { amount: basePrice + extraAmount, lines };
  }

  return { amount: basePrice, lines };
}

export function calculateOrderPrice(
  service: ServiceType,
  quantidade: number,
  adjustments: PriceAdjustments = {},
): PriceCalculationResult {
  const { amount, lines } = calculateBaseFromService(service, quantidade);
  const valorCalculado = roundMoney(amount);

  const descontoValor = Math.max(0, adjustments.descontoValor ?? 0);
  const descontoPercent = Math.max(0, adjustments.descontoPercent ?? 0);
  const acrescimos = Math.max(0, adjustments.acrescimos ?? 0);
  const extras = adjustments.extras ?? [];
  const extrasTotal = roundMoney(extras.reduce((sum, item) => sum + item.amount, 0));

  const allLines = [
    ...lines,
    ...extras.map((item) => ({ label: item.label, amount: item.amount })),
  ];

  const descontoPorPercent = roundMoney((valorCalculado * descontoPercent) / 100);
  const descontoAplicado = roundMoney(descontoValor + descontoPorPercent);

  let valorFinal = roundMoney(valorCalculado + extrasTotal - descontoAplicado + acrescimos);
  let usedManualOverride = false;

  if (adjustments.valorManual != null && Number.isFinite(adjustments.valorManual)) {
    valorFinal = roundMoney(adjustments.valorManual);
    usedManualOverride = true;
  }

  if (valorFinal < 0) valorFinal = 0;

  return {
    baseAmount: valorCalculado,
    lines: allLines,
    descontoValor,
    descontoPercent,
    descontoAplicado,
    acrescimos,
    valorCalculado: roundMoney(valorCalculado + extrasTotal),
    valorFinal,
    usedManualOverride,
  };
}
