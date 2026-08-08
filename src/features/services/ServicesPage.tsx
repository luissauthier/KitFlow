import { useMemo, useState } from 'react';
import { Pencil, Tags } from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  Modal,
  PageHeader,
  Select,
  Textarea,
  useToast,
} from '@/components/ui';
import { ExtrasAdminPanel } from '@/features/services/ExtrasAdminPanel';
import { useServiceTypes } from '@/hooks';
import { hasErrors, positiveNumber, required, type FieldErrors } from '@/services';
import type { PricingMode, ServiceType } from '@/types';
import { formatCurrency } from '@/utils';

interface ServiceFormState {
  nome: string;
  descricao: string;
  incluiText: string;
  naoIncluiText: string;
  revisoesIncluidas: number;
  ativo: boolean;
  ordem: number;
  pricingMode: PricingMode;
  fixedPrice: number;
  tier10: number;
  tier20: number;
  baseQty: number;
  basePrice: number;
  extraUnitPrice: number;
}

function toForm(service: ServiceType): ServiceFormState {
  const tier10 = service.tiers?.find((t) => t.maxQty === 10)?.price ?? service.basePrice ?? 0;
  const tier20 = service.tiers?.find((t) => t.maxQty === 20)?.price ?? service.basePrice ?? 0;

  return {
    nome: service.nome,
    descricao: service.descricao,
    incluiText: service.inclui.join('\n'),
    naoIncluiText: service.naoInclui.join('\n'),
    revisoesIncluidas: service.revisoesIncluidas,
    ativo: service.ativo,
    ordem: service.ordem,
    pricingMode: service.pricingMode,
    fixedPrice: service.fixedPrice ?? 0,
    tier10,
    tier20,
    baseQty: service.baseQty ?? (service.pricingMode === 'base_plus_extra' ? 5 : 20),
    basePrice: service.basePrice ?? tier20,
    extraUnitPrice: service.extraUnitPrice ?? 0,
  };
}

function summarizePricing(service: ServiceType): string {
  if (service.pricingMode === 'fixed') {
    return formatCurrency(service.fixedPrice ?? 0);
  }
  if (service.pricingMode === 'base_plus_extra') {
    return `Base ${formatCurrency(service.basePrice ?? 0)} até ${service.baseQty ?? 0} + ${formatCurrency(service.extraUnitPrice ?? 0)}/extra`;
  }
  const t10 = service.tiers?.find((t) => t.maxQty === 10)?.price;
  const t20 = service.tiers?.find((t) => t.maxQty === 20)?.price;
  return `≤10 ${formatCurrency(t10 ?? 0)} · ≤20 ${formatCurrency(t20 ?? 0)} · +${formatCurrency(service.extraUnitPrice ?? 0)}`;
}

export function ServicesPage() {
  const toast = useToast();
  const { items, loading, update } = useServiceTypes(true);
  const [editing, setEditing] = useState<ServiceType | null>(null);
  const [form, setForm] = useState<ServiceFormState | null>(null);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [saving, setSaving] = useState(false);

  const sorted = useMemo(() => [...items].sort((a, b) => a.ordem - b.ordem), [items]);

  const openEdit = (service: ServiceType) => {
    setEditing(service);
    setForm(toForm(service));
    setErrors({});
  };

  const validate = (): boolean => {
    if (!form) return false;
    const next: FieldErrors = {
      nome: required(form.nome, 'Informe o nome do serviço.'),
    };

    if (form.pricingMode === 'fixed') {
      next.fixedPrice = positiveNumber(form.fixedPrice, 'Informe um valor fixo válido.');
    } else if (form.pricingMode === 'base_plus_extra') {
      next.baseQty = positiveNumber(form.baseQty, 'Informe a quantidade base.');
      next.basePrice = positiveNumber(form.basePrice, 'Informe o valor base.');
      if (form.extraUnitPrice < 0) next.extraUnitPrice = 'Valor adicional inválido.';
    } else {
      next.tier10 = positiveNumber(form.tier10, 'Informe o preço até 10.');
      next.tier20 = positiveNumber(form.tier20, 'Informe o preço até 20.');
      if (form.extraUnitPrice < 0) next.extraUnitPrice = 'Valor adicional inválido.';
    }

    setErrors(next);
    return !hasErrors(next);
  };

  const handleSave = async () => {
    if (!editing || !form || !validate()) return;
    setSaving(true);
    try {
      const inclui = form.incluiText
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean);
      const naoInclui = form.naoIncluiText
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean);

      const payload =
        form.pricingMode === 'fixed'
          ? {
              nome: form.nome,
              descricao: form.descricao,
              inclui,
              naoInclui,
              revisoesIncluidas: form.revisoesIncluidas,
              ativo: form.ativo,
              ordem: form.ordem,
              pricingMode: form.pricingMode,
              fixedPrice: form.fixedPrice,
              tiers: undefined,
              baseQty: undefined,
              basePrice: undefined,
              extraUnitPrice: undefined,
            }
          : form.pricingMode === 'base_plus_extra'
            ? {
                nome: form.nome,
                descricao: form.descricao,
                inclui,
                naoInclui,
                revisoesIncluidas: form.revisoesIncluidas,
                ativo: form.ativo,
                ordem: form.ordem,
                pricingMode: form.pricingMode,
                fixedPrice: undefined,
                tiers: undefined,
                baseQty: form.baseQty,
                basePrice: form.basePrice,
                extraUnitPrice: form.extraUnitPrice,
              }
            : {
                nome: form.nome,
                descricao: form.descricao,
                inclui,
                naoInclui,
                revisoesIncluidas: form.revisoesIncluidas,
                ativo: form.ativo,
                ordem: form.ordem,
                pricingMode: form.pricingMode,
                fixedPrice: undefined,
                tiers: [
                  { maxQty: 10, price: form.tier10 },
                  { maxQty: 20, price: form.tier20 },
                ],
                baseQty: 20,
                basePrice: form.tier20,
                extraUnitPrice: form.extraUnitPrice,
              };

      await update(editing.id, payload);
      toast.success('Serviço atualizado', 'Os novos valores serão usados nos próximos pedidos.');
      setEditing(null);
      setForm(null);
    } catch (error) {
      toast.error('Erro ao salvar', error instanceof Error ? error.message : undefined);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Serviços e preços"
        description="Configure tipos de serviço e faixas de preço. Nenhum valor fica hardcoded na regra de cálculo."
      />

      {loading ? (
        <Card>
          <p className="text-sm text-ink-500">Carregando serviços...</p>
        </Card>
      ) : sorted.length === 0 ? (
        <EmptyState
          icon={<Tags className="h-10 w-10" />}
          title="Nenhum serviço encontrado"
          description="Os serviços padrão devem ser criados automaticamente no primeiro acesso."
        />
      ) : (
        <div className="grid gap-4">
          {sorted.map((service) => (
            <Card key={service.id}>
              <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base font-semibold text-ink-900">{service.nome}</h3>
                    <Badge tone={service.ativo ? 'success' : 'neutral'}>
                      {service.ativo ? 'Ativo' : 'Inativo'}
                    </Badge>
                  </div>
                  <p className="mt-1 text-sm text-ink-500">{service.descricao}</p>
                  <p className="mt-3 font-mono text-sm text-brand-800">
                    {summarizePricing(service)}
                  </p>
                  <p className="mt-1 text-xs text-ink-400">
                    Revisões incluídas: {service.revisoesIncluidas}
                  </p>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  leftIcon={<Pencil className="h-4 w-4" />}
                  onClick={() => openEdit(service)}
                >
                  Editar
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={Boolean(editing && form)}
        title="Editar serviço e preços"
        description="Alterações passam a valer imediatamente nos novos pedidos."
        onClose={() => {
          setEditing(null);
          setForm(null);
        }}
        size="lg"
        footer={
          <div className="flex justify-end gap-2">
            <Button
              variant="outline"
              onClick={() => {
                setEditing(null);
                setForm(null);
              }}
            >
              Cancelar
            </Button>
            <Button loading={saving} onClick={() => void handleSave()}>
              Salvar preços
            </Button>
          </div>
        }
      >
        {form ? (
          <div className="grid gap-3 sm:grid-cols-2">
            <Input
              label="Nome *"
              value={form.nome}
              error={errors.nome}
              onChange={(e) => setForm({ ...form, nome: e.target.value })}
            />
            <Select
              label="Modo de precificação"
              value={form.pricingMode}
              options={[
                { value: 'fixed', label: 'Valor fixo' },
                { value: 'tiered', label: 'Faixas (até 10 / até 20 / extras)' },
                { value: 'base_plus_extra', label: 'Base + extras' },
              ]}
              onChange={(e) =>
                setForm({ ...form, pricingMode: e.target.value as PricingMode })
              }
            />
            <div className="sm:col-span-2">
              <Textarea
                label="Descrição"
                value={form.descricao}
                onChange={(e) => setForm({ ...form, descricao: e.target.value })}
              />
            </div>

            {form.pricingMode === 'fixed' ? (
              <Input
                label="Valor fixo (R$) *"
                type="number"
                min={0}
                step="0.01"
                value={form.fixedPrice}
                error={errors.fixedPrice}
                onChange={(e) => setForm({ ...form, fixedPrice: Number(e.target.value) })}
              />
            ) : null}

            {form.pricingMode === 'tiered' ? (
              <>
                <Input
                  label="Preço até 10 *"
                  type="number"
                  min={0}
                  step="0.01"
                  value={form.tier10}
                  error={errors.tier10}
                  onChange={(e) => setForm({ ...form, tier10: Number(e.target.value) })}
                />
                <Input
                  label="Preço até 20 *"
                  type="number"
                  min={0}
                  step="0.01"
                  value={form.tier20}
                  error={errors.tier20}
                  onChange={(e) => setForm({ ...form, tier20: Number(e.target.value) })}
                />
                <Input
                  label="Valor por peça acima de 20"
                  type="number"
                  min={0}
                  step="0.01"
                  value={form.extraUnitPrice}
                  error={errors.extraUnitPrice}
                  onChange={(e) => setForm({ ...form, extraUnitPrice: Number(e.target.value) })}
                />
              </>
            ) : null}

            {form.pricingMode === 'base_plus_extra' ? (
              <>
                <Input
                  label="Quantidade base *"
                  type="number"
                  min={1}
                  value={form.baseQty}
                  error={errors.baseQty}
                  onChange={(e) => setForm({ ...form, baseQty: Number(e.target.value) })}
                />
                <Input
                  label="Valor base *"
                  type="number"
                  min={0}
                  step="0.01"
                  value={form.basePrice}
                  error={errors.basePrice}
                  onChange={(e) => setForm({ ...form, basePrice: Number(e.target.value) })}
                />
                <Input
                  label="Valor por peça adicional"
                  type="number"
                  min={0}
                  step="0.01"
                  value={form.extraUnitPrice}
                  error={errors.extraUnitPrice}
                  onChange={(e) => setForm({ ...form, extraUnitPrice: Number(e.target.value) })}
                />
              </>
            ) : null}

            <Input
              label="Revisões incluídas"
              type="number"
              min={0}
              value={form.revisoesIncluidas}
              onChange={(e) => setForm({ ...form, revisoesIncluidas: Number(e.target.value) })}
            />
            <Input
              label="Ordem de exibição"
              type="number"
              min={1}
              value={form.ordem}
              onChange={(e) => setForm({ ...form, ordem: Number(e.target.value) })}
            />
            <div className="sm:col-span-2">
              <Textarea
                label="Itens incluídos (um por linha)"
                value={form.incluiText}
                onChange={(e) => setForm({ ...form, incluiText: e.target.value })}
              />
            </div>
            <div className="sm:col-span-2">
              <Textarea
                label="Não inclui (um por linha)"
                value={form.naoIncluiText}
                onChange={(e) => setForm({ ...form, naoIncluiText: e.target.value })}
              />
            </div>
            <label className="flex items-center gap-2 text-sm text-ink-700">
              <input
                type="checkbox"
                checked={form.ativo}
                onChange={(e) => setForm({ ...form, ativo: e.target.checked })}
                className="h-4 w-4 rounded border-ink-300 text-brand-700"
              />
              Serviço ativo
            </label>
          </div>
        ) : null}
      </Modal>
      <ExtrasAdminPanel />
    </div>
  );
}
