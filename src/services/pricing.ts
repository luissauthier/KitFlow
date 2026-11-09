import type { OrderPricingSettings, QuantityPriceSchedule, ServiceType } from '@/types';
import { DEFAULT_ORDER_PRICING } from './orderPricingSettings';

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
  camisetasQty?: number;
  calcoesQty?: number;
  moldesAdicionaisQty?: number;
  moldesAdicionaisDescricao?: string;
  calcoesOnly?: boolean;
  isReposicao?: boolean;
  orderPricing?: OrderPricingSettings;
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

function calculateConfiguredAmount(service: ServiceType, qty: number): number {
  if (service.pricingMode === 'fixed') return service.fixedPrice ?? 0;
  if (qty <= 0) return 0;

  if (service.pricingMode === 'base_plus_extra') {
    const baseQty = service.baseQty ?? 0;
    return (service.basePrice ?? 0) + Math.max(0, qty - baseQty) * (service.extraUnitPrice ?? 0);
  }

  const tiers = [...(service.tiers ?? [])].sort(
    (left, right) => (left.maxQty ?? Number.POSITIVE_INFINITY) - (right.maxQty ?? Number.POSITIVE_INFINITY),
  );
  const matchingTier = tiers.find((tier) => tier.maxQty == null || qty <= tier.maxQty);
  if (matchingTier) return matchingTier.price;

  const lastTier = tiers.at(-1);
  const baseQty = service.baseQty ?? lastTier?.maxQty ?? 0;
  const basePrice = service.basePrice ?? lastTier?.price ?? 0;
  return basePrice + Math.max(0, qty - baseQty) * (service.extraUnitPrice ?? 0);
}

function calculateScheduleAmount(schedule: QuantityPriceSchedule, qty: number): number {
  const safeQty = Math.max(0, qty);
  if (safeQty === 0) return 0;

  const tiers = [...schedule.tiers].sort(
    (left, right) => (left.maxQty ?? Number.POSITIVE_INFINITY) - (right.maxQty ?? Number.POSITIVE_INFINITY),
  );
  const matchingTier = tiers.find((tier) => tier.maxQty == null || safeQty <= tier.maxQty);
  if (matchingTier) return matchingTier.price;

  return schedule.basePrice + Math.max(0, safeQty - schedule.baseQty) * schedule.extraUnitPrice;
}

function calculateBaseFromService(
  service: ServiceType,
  quantidade: number,
  adjustments: PriceAdjustments = {},
): { amount: number; lines: PriceBreakdownLine[] } {
  const qty = Math.max(0, quantidade);
  const requestedShirts = Math.max(0, Number(adjustments.camisetasQty ?? qty));
  const requestedShorts = Math.max(0, Number(adjustments.calcoesQty ?? 0));
  const additionalMoldes = Math.max(0, Number(adjustments.moldesAdicionaisQty ?? 0));
  const pricing = adjustments.orderPricing ?? DEFAULT_ORDER_PRICING;
  const isShortsOnly = Boolean(adjustments.calcoesOnly) || (requestedShirts === 0 && requestedShorts > 0);
  const isReposicao = Boolean(adjustments.isReposicao || service.slug === 'reposicao');

  if (isReposicao) {
    const shirtsAmount = calculateScheduleAmount(pricing.reposicaoCamisetas, requestedShirts);
    const shortsAmount = calculateScheduleAmount(pricing.reposicaoCalcoes, requestedShorts);
    const lines: PriceBreakdownLine[] = [];
    if (requestedShirts > 0) {
      lines.push({ label: `${requestedShirts} camiseta(s) de reposição`, amount: shirtsAmount });
    }
    if (requestedShorts > 0) {
      lines.push({ label: `${requestedShorts} calção(ões) de reposição`, amount: shortsAmount });
    }
    return { amount: shirtsAmount + shortsAmount, lines };
  }

  if (isShortsOnly) {
    const shortsSchedule = pricing.calcoesOnly[service.slug] ?? pricing.calcoesOnly.default;
    const amount = calculateScheduleAmount(shortsSchedule, requestedShorts || qty);
    return {
      amount,
      lines: [{ label: `Calções exclusivos (${requestedShorts || qty} un.)`, amount }],
    };
  }

  const baseAmount = calculateConfiguredAmount(service, requestedShirts);

  const lines: PriceBreakdownLine[] = [
    {
      label:
        service.slug === 'somente-arte'
          ? 'Somente criação da arte'
          : service.slug === 'arte-pronta'
            ? 'Arte pronta + personalização e graduação'
            : service.slug === 'adaptacao'
              ? 'Adaptação de arte existente'
              : service.slug === 'criacao-completa'
                ? 'Criação completa do uniforme'
                : 'Serviço principal',
      amount: baseAmount,
    },
  ];

  let amount = baseAmount;

  if (
    requestedShorts > 0 &&
    ['arte-pronta', 'adaptacao', 'criacao-completa'].includes(service.slug)
  ) {
    const comboAmount = calculateScheduleAmount(pricing.comboCalcoes, requestedShorts);
    lines.push({ label: `Calções + arte-base (${requestedShorts} un.)`, amount: comboAmount });
    amount += comboAmount;
  }

  if (additionalMoldes > 0) {
    const moldeAmount = additionalMoldes * pricing.moldeAdicional;
    const moldesDescription = adjustments.moldesAdicionaisDescricao?.trim();
    lines.push({
      label: `${additionalMoldes} modelagem(ns) adicional(is)${moldesDescription ? `: ${moldesDescription}` : ''}`,
      amount: moldeAmount,
    });
    amount += moldeAmount;
  }

  return { amount, lines };
}

export function calculateOrderPrice(
  service: ServiceType,
  quantidade: number,
  adjustments: PriceAdjustments = {},
): PriceCalculationResult {
  const { amount, lines } = calculateBaseFromService(service, quantidade, adjustments);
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
