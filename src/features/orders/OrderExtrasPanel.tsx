import { useEffect, useState } from 'react';
import { Button, Input, Select, useToast } from '@/components/ui';
import { repositories } from '@/repositories';
import { calculateOrderPriceForClient } from '@/services';
import type { Order, OrderExtraLine, ServiceExtra } from '@/types';
import { formatCurrency } from '@/utils';

type DraftExtra = {
  extraId?: string;
  nome: string;
  valorUnitario: number;
  quantidade: number;
};

interface OrderExtrasPanelProps {
  order: Order;
  onUpdated: (order: Order) => void;
  onHistory?: (message: string) => void;
}

function toDraft(lines: OrderExtraLine[]): DraftExtra[] {
  return lines.map((line) => ({
    extraId: line.extraId,
    nome: line.nome,
    valorUnitario: line.valorUnitario,
    quantidade: line.quantidade,
  }));
}

export function OrderExtrasPanel({ order, onUpdated, onHistory }: OrderExtrasPanelProps) {
  const toast = useToast();
  const [catalog, setCatalog] = useState<ServiceExtra[]>([]);
  const [draft, setDraft] = useState<DraftExtra[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const refresh = async () => {
    setLoading(true);
    try {
      const [lines, extras] = await Promise.all([
        repositories.orderExtras.getByOrder(order.id),
        repositories.serviceExtras.getActive(),
      ]);
      setDraft(toDraft(lines));
      setCatalog(extras);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [order.id]);

  const addFromCatalog = (extraId: string) => {
    const item = catalog.find((row) => row.id === extraId);
    if (!item) return;
    setDraft((current) => [
      ...current,
      {
        extraId: item.id,
        nome: item.nome,
        valorUnitario: item.precoPadrao,
        quantidade: 1,
      },
    ]);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const cleaned = draft
        .filter((row) => row.nome.trim())
        .map((row, index) => ({
          extraId: row.extraId,
          nome: row.nome.trim(),
          valorUnitario: Math.max(0, row.valorUnitario || 0),
          quantidade: Math.max(1, row.quantidade || 1),
          ordem: index,
        }));

      await repositories.orderExtras.replaceForOrder(order.id, cleaned);

      const [service, override, appSettings] = await Promise.all([
        repositories.serviceTypes.getById(order.tipoServicoId),
        repositories.malhariaPrices.getOverride(order.malhariaId, order.tipoServicoId),
        repositories.settings.get(),
      ]);
      if (!service) throw new Error('Serviço do pedido não encontrado.');

      const calc = calculateOrderPriceForClient(service, order.quantidade, override, {
        camisetasQty: order.camisetasQty ?? order.quantidade,
        calcoesQty: order.calcoesQty ?? 0,
        moldesAdicionaisQty: order.moldesAdicionaisQty ?? 0,
        moldesAdicionaisDescricao: order.moldesAdicionaisDescricao,
        calcoesOnly: Boolean(order.calcoesOnly),
        isReposicao: Boolean(order.isReposicao || service.slug === 'reposicao'),
        descontoValor: order.descontoValor,
        descontoPercent: order.descontoPercent,
        acrescimos: order.acrescimos,
        valorManual: order.motivoAjuste ? order.valorFinal : null,
        extras: cleaned.map((item) => ({
          label: `${item.nome} × ${item.quantidade}`,
          amount: item.valorUnitario * item.quantidade,
        })),
        orderPricing: appSettings.orderPricing,
      });

      const updated = await repositories.orders.update(order.id, {
        valorCalculado: calc.valorCalculado,
        linhasPreco: calc.lines,
        valorFinal: calc.valorFinal,
      });

      onUpdated(updated);
      onHistory?.(
        cleaned.length
          ? `Extras atualizados (${cleaned.length} item(ns)). Valor: ${formatCurrency(updated.valorFinal)}.`
          : `Extras removidos. Valor: ${formatCurrency(updated.valorFinal)}.`,
      );
      toast.success('Extras salvos');
      setDraft(toDraft(await repositories.orderExtras.getByOrder(order.id)));
    } catch (error) {
      toast.error('Erro ao salvar extras', error instanceof Error ? error.message : undefined);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <p className="text-sm text-ink-500">Carregando extras...</p>;
  }

  const draftTotal = draft.reduce(
    (sum, row) => sum + Math.max(0, row.valorUnitario || 0) * Math.max(1, row.quantidade || 1),
    0,
  );

  return (
    <div className="space-y-3">
      <div>
        <h3 className="text-base font-semibold text-ink-900 dark:text-ink-50">Extras do pedido</h3>
        <p className="text-sm text-ink-500">
          Total dos extras: {formatCurrency(draftTotal)}. Salvar recalcula o valor do pedido.
        </p>
      </div>

      <Select
        label="Adicionar do catálogo"
        value=""
        placeholder="Selecione um extra"
        options={catalog.map((item) => ({
          value: item.id,
          label: `${item.nome} · ${formatCurrency(item.precoPadrao)}`,
        }))}
        onChange={(e) => {
          if (e.target.value) addFromCatalog(e.target.value);
        }}
      />

      {draft.length === 0 ? (
        <p className="text-sm text-ink-500">Nenhum extra neste pedido.</p>
      ) : (
        <div className="space-y-3">
          {draft.map((extra, index) => (
            <div key={index} className="grid gap-2 sm:grid-cols-4">
              <Input
                label="Nome"
                value={extra.nome}
                onChange={(e) =>
                  setDraft((rows) =>
                    rows.map((row, i) => (i === index ? { ...row, nome: e.target.value } : row)),
                  )
                }
              />
              <Input
                label="Valor"
                type="number"
                min={0}
                value={extra.valorUnitario}
                onChange={(e) =>
                  setDraft((rows) =>
                    rows.map((row, i) =>
                      i === index
                        ? { ...row, valorUnitario: Number(e.target.value) || 0 }
                        : row,
                    ),
                  )
                }
              />
              <Input
                label="Qtd"
                type="number"
                min={1}
                value={extra.quantidade}
                onChange={(e) =>
                  setDraft((rows) =>
                    rows.map((row, i) =>
                      i === index
                        ? { ...row, quantidade: Number(e.target.value) || 1 }
                        : row,
                    ),
                  )
                }
              />
              <div className="flex items-end">
                <Button
                  type="button"
                  variant="outline"
                  className="w-full"
                  onClick={() => setDraft((rows) => rows.filter((_, i) => i !== index))}
                >
                  Remover
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="flex justify-end gap-2">
        <Button variant="outline" size="sm" onClick={() => void refresh()} disabled={saving}>
          Descartar
        </Button>
        <Button size="sm" onClick={() => void handleSave()} loading={saving}>
          Salvar extras
        </Button>
      </div>
    </div>
  );
}
