import { useEffect, useState } from 'react';
import { Button, Input, Modal, Select, useToast } from '@/components/ui';
import { repositories } from '@/repositories';
import { useServiceTypes } from '@/hooks';
import type { MalhariaPriceOverride, PricingMode, ServiceType } from '@/types';
import { formatCurrency } from '@/utils';

interface MalhariaPricesModalProps {
  open: boolean;
  malhariaId: string;
  malhariaNome: string;
  onClose: () => void;
}

export function MalhariaPricesModal({
  open,
  malhariaId,
  malhariaNome,
  onClose,
}: MalhariaPricesModalProps) {
  const toast = useToast();
  const { items: services } = useServiceTypes(false);
  const [overrides, setOverrides] = useState<MalhariaPriceOverride[]>([]);
  const [serviceId, setServiceId] = useState('');
  const [pricingMode, setPricingMode] = useState<PricingMode>('tiered');
  const [fixedPrice, setFixedPrice] = useState(80);
  const [tier10, setTier10] = useState(80);
  const [tier20, setTier20] = useState(110);
  const [baseQty, setBaseQty] = useState(20);
  const [basePrice, setBasePrice] = useState(110);
  const [extraUnitPrice, setExtraUnitPrice] = useState(4);
  const [saving, setSaving] = useState(false);

  const refresh = async () => {
    setOverrides(await repositories.malhariaPrices.getByMalharia(malhariaId));
  };

  useEffect(() => {
    if (!open) return;
    void refresh();
    if (services[0]) setServiceId(services[0].id);
  }, [open, malhariaId, services]);

  useEffect(() => {
    const service = services.find((s) => s.id === serviceId);
    const existing = overrides.find((o) => o.tipoServicoId === serviceId);
    if (existing) {
      setPricingMode(existing.pricingMode);
      setFixedPrice(existing.fixedPrice ?? 0);
      setTier10(existing.tiers?.find((t) => t.maxQty === 10)?.price ?? 0);
      setTier20(existing.tiers?.find((t) => t.maxQty === 20)?.price ?? 0);
      setBaseQty(existing.baseQty ?? 20);
      setBasePrice(existing.basePrice ?? 0);
      setExtraUnitPrice(existing.extraUnitPrice ?? 0);
      return;
    }
    if (service) loadFromService(service);
  }, [serviceId, overrides, services]);

  const loadFromService = (service: ServiceType) => {
    setPricingMode(service.pricingMode);
    setFixedPrice(service.fixedPrice ?? 0);
    setTier10(service.tiers?.find((t) => t.maxQty === 10)?.price ?? 0);
    setTier20(service.tiers?.find((t) => t.maxQty === 20)?.price ?? service.basePrice ?? 0);
    setBaseQty(service.baseQty ?? (service.pricingMode === 'base_plus_extra' ? 5 : 20));
    setBasePrice(service.basePrice ?? 0);
    setExtraUnitPrice(service.extraUnitPrice ?? 0);
  };

  const handleSave = async () => {
    if (!serviceId) return;
    setSaving(true);
    try {
      await repositories.malhariaPrices.upsert({
        malhariaId,
        tipoServicoId: serviceId,
        pricingMode,
        fixedPrice: pricingMode === 'fixed' ? fixedPrice : undefined,
        tiers:
          pricingMode === 'tiered'
            ? [
                { maxQty: 10, price: tier10 },
                { maxQty: 20, price: tier20 },
              ]
            : undefined,
        baseQty: pricingMode === 'fixed' ? undefined : baseQty,
        basePrice: pricingMode === 'fixed' ? undefined : pricingMode === 'tiered' ? tier20 : basePrice,
        extraUnitPrice: pricingMode === 'fixed' ? undefined : extraUnitPrice,
      });
      await refresh();
      toast.success('Preço personalizado salvo');
    } catch (error) {
      toast.error('Erro ao salvar', error instanceof Error ? error.message : undefined);
    } finally {
      setSaving(false);
    }
  };

  const handleRemove = async (id: string) => {
    await repositories.malhariaPrices.remove(id);
    await refresh();
    toast.success('Override removido — volta ao preço padrão');
  };

  return (
    <Modal
      open={open}
      title={`Preços · ${malhariaNome}`}
      description="Se não houver override, o sistema usa a tabela padrão do serviço."
      onClose={onClose}
      size="lg"
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            Fechar
          </Button>
          <Button loading={saving} onClick={() => void handleSave()}>
            Salvar override
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <Select
          label="Serviço"
          value={serviceId}
          options={services.map((s) => ({ value: s.id, label: s.nome }))}
          onChange={(e) => setServiceId(e.target.value)}
        />
        <Select
          label="Modo"
          value={pricingMode}
          options={[
            { value: 'fixed', label: 'Valor fixo' },
            { value: 'tiered', label: 'Faixas' },
            { value: 'base_plus_extra', label: 'Base + extras' },
          ]}
          onChange={(e) => setPricingMode(e.target.value as PricingMode)}
        />

        {pricingMode === 'fixed' ? (
          <Input
            label="Valor fixo"
            type="number"
            value={fixedPrice}
            onChange={(e) => setFixedPrice(Number(e.target.value))}
          />
        ) : null}

        {pricingMode === 'tiered' ? (
          <div className="grid gap-3 sm:grid-cols-3">
            <Input label="Até 10" type="number" value={tier10} onChange={(e) => setTier10(Number(e.target.value))} />
            <Input label="Até 20" type="number" value={tier20} onChange={(e) => setTier20(Number(e.target.value))} />
            <Input
              label="Extra / peça"
              type="number"
              value={extraUnitPrice}
              onChange={(e) => setExtraUnitPrice(Number(e.target.value))}
            />
          </div>
        ) : null}

        {pricingMode === 'base_plus_extra' ? (
          <div className="grid gap-3 sm:grid-cols-3">
            <Input label="Qtd base" type="number" value={baseQty} onChange={(e) => setBaseQty(Number(e.target.value))} />
            <Input
              label="Valor base"
              type="number"
              value={basePrice}
              onChange={(e) => setBasePrice(Number(e.target.value))}
            />
            <Input
              label="Extra / peça"
              type="number"
              value={extraUnitPrice}
              onChange={(e) => setExtraUnitPrice(Number(e.target.value))}
            />
          </div>
        ) : null}

        <div className="rounded-xl border border-ink-100 p-3">
          <p className="text-sm font-medium text-ink-800">Overrides ativos</p>
          {overrides.length === 0 ? (
            <p className="mt-2 text-sm text-ink-500">Nenhum. Usando preços padrão.</p>
          ) : (
            <ul className="mt-2 space-y-2">
              {overrides.map((item) => {
                const service = services.find((s) => s.id === item.tipoServicoId);
                return (
                  <li key={item.id} className="flex items-center justify-between text-sm">
                    <span>
                      {service?.nome ?? item.tipoServicoId} · {item.pricingMode}
                      {item.fixedPrice != null ? ` · ${formatCurrency(item.fixedPrice)}` : ''}
                    </span>
                    <Button variant="ghost" size="sm" onClick={() => void handleRemove(item.id)}>
                      Remover
                    </Button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </Modal>
  );
}
