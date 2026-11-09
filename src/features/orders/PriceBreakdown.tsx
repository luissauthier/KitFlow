import { formatCurrency } from '@/utils';
import type { PriceCalculationResult } from '@/services';
import { Card } from '@/components/ui';

interface PriceBreakdownProps {
  calculation: PriceCalculationResult;
  serviceName?: string;
  quantidade: number;
  camisetasQty?: number;
  calcoesQty?: number;
  moldesAdicionaisQty?: number;
  calcoesOnly?: boolean;
}

export function PriceBreakdown({
  calculation,
  serviceName,
  quantidade,
  camisetasQty,
  calcoesQty,
  moldesAdicionaisQty,
  calcoesOnly,
}: PriceBreakdownProps) {
  const shirts = Number.isFinite(camisetasQty) ? Number(camisetasQty) : Math.max(0, quantidade);
  const shorts = Number.isFinite(calcoesQty) ? Number(calcoesQty) : 0;
  const molds = Number.isFinite(moldesAdicionaisQty) ? Number(moldesAdicionaisQty) : 0;
  const summary = calcoesOnly
    ? `Calções exclusivos · ${shorts} un.`
    : shirts > 0 && shorts > 0
      ? `Camisetas ${shirts} · Calções ${shorts}`
      : `Camisetas ${shirts} un.`;

  return (
    <Card className="bg-gradient-to-br from-brand-50 to-white">
      <p className="text-xs font-medium tracking-wide text-brand-700 uppercase">Cálculo automático</p>
      <h3 className="mt-1 text-lg font-semibold text-ink-900">
        {serviceName ?? 'Serviço'} · {summary}
        {molds > 0 ? ` · ${molds} modelagem(ns)` : ''}
      </h3>
      <div className="mt-4 space-y-2">
        {calculation.lines.map((line) => (
          <div key={line.label} className="flex items-center justify-between text-sm">
            <span className="text-ink-600">{line.label}</span>
            <span className="font-medium text-ink-900">{formatCurrency(line.amount)}</span>
          </div>
        ))}
        {calculation.descontoAplicado > 0 ? (
          <div className="flex items-center justify-between text-sm text-emerald-700">
            <span>Descontos</span>
            <span>-{formatCurrency(calculation.descontoAplicado)}</span>
          </div>
        ) : null}
        {calculation.acrescimos > 0 ? (
          <div className="flex items-center justify-between text-sm">
            <span className="text-ink-600">Acréscimos</span>
            <span className="font-medium text-ink-900">
              +{formatCurrency(calculation.acrescimos)}
            </span>
          </div>
        ) : null}
        {calculation.usedManualOverride ? (
          <p className="text-xs text-amber-700">Valor ajustado manualmente</p>
        ) : null}
      </div>
      <div className="mt-4 flex items-end justify-between border-t border-brand-100 pt-4">
        <span className="text-sm font-medium text-ink-600">Total</span>
        <span className="font-mono text-2xl font-semibold text-brand-800">
          {formatCurrency(calculation.valorFinal)}
        </span>
      </div>
    </Card>
  );
}
