import { useEffect, useMemo, useState } from 'react';
import { Pencil, Save, Tags } from 'lucide-react';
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
import { useServiceTypes, useSettings } from '@/hooks';
import { hasErrors, positiveNumber, required, type FieldErrors } from '@/services';
import { DEFAULT_ORDER_PRICING } from '@/services/orderPricingSettings';
import type { OrderPricingSettings, PriceTier, PricingMode, QuantityPriceSchedule, ServiceType } from '@/types';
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
  limit10: number;
  limit20: number;
  tier10: number;
  tier20: number;
  baseQty: number;
  basePrice: number;
  extraUnitPrice: number;
}

const MAIN_SERVICE_SLUGS = [
  'somente-arte',
  'arte-pronta',
  'adaptacao',
  'criacao-completa',
] as const;

type ScheduleTarget =
  | { type: 'combo' }
  | { type: 'shortsOnly'; slug: string }
  | { type: 'replacement'; item: 'camisetas' | 'calcoes' };

function toForm(service: ServiceType): ServiceFormState {
  const tiers = [...(service.tiers ?? [])].sort(
    (left, right) => (left.maxQty ?? Number.POSITIVE_INFINITY) - (right.maxQty ?? Number.POSITIVE_INFINITY),
  );
  const firstTier = tiers[0];
  const secondTier = tiers[1];
  const tier10 = firstTier?.price ?? service.basePrice ?? 0;
  const tier20 = secondTier?.price ?? service.basePrice ?? tier10;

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
    limit10: firstTier?.maxQty ?? 10,
    limit20: secondTier?.maxQty ?? 20,
    tier10,
    tier20,
    baseQty: service.baseQty ?? (service.pricingMode === 'base_plus_extra' ? 5 : 20),
    basePrice: service.basePrice ?? tier20,
    extraUnitPrice: service.extraUnitPrice ?? 0,
  };
}

type PriceSummaryItem = { label: string; value: string };

function rangeLabel(tiers: PriceTier[], index: number, unit: 'peça' | 'calção'): string {
  const tier = tiers[index];
  if (tier.maxQty == null) {
    const previous = tiers[index - 1]?.maxQty;
    return previous == null ? `Todas as quantidades` : `Acima de ${previous} ${unit}s`;
  }
  if (tiers.every((item, tierIndex) => item.maxQty === tierIndex + 1)) {
    const plural = unit === 'peça' ? 'peças' : 'calções';
    return `${tier.maxQty} ${tier.maxQty === 1 ? unit : plural}`;
  }
  const plural = unit === 'peça' ? 'peças' : 'calções';
  if (index === 0) return `Até ${tier.maxQty} ${plural}`;
  const previous = tiers[index - 1]?.maxQty;
  return previous == null
    ? `Até ${tier.maxQty} ${plural}`
    : `De ${previous + 1} a ${tier.maxQty} ${plural}`;
}

function summarizePricing(service: ServiceType): PriceSummaryItem[] {
  if (service.pricingMode === 'fixed') {
    return [{ label: 'Preço fixo', value: formatCurrency(service.fixedPrice ?? 0) }];
  }
  if (service.pricingMode === 'base_plus_extra') {
    return [
      { label: `Até ${service.baseQty ?? 0} peças`, value: formatCurrency(service.basePrice ?? 0) },
      { label: `Acima de ${service.baseQty ?? 0}`, value: `+${formatCurrency(service.extraUnitPrice ?? 0)}/un.` },
    ];
  }
  const tiers = [...(service.tiers ?? [])].sort(
    (left, right) => (left.maxQty ?? Number.POSITIVE_INFINITY) - (right.maxQty ?? Number.POSITIVE_INFINITY),
  );
  return [
    ...tiers.map((tier, index) => ({
      label: rangeLabel(tiers, index, 'peça'),
      value: formatCurrency(tier.price),
    })),
    { label: `Acima de ${service.baseQty ?? tiers.at(-1)?.maxQty ?? 0}`, value: `+${formatCurrency(service.extraUnitPrice ?? 0)}/un.` },
  ];
}

function PricingScheduleEditor({
  title,
  schedule,
  onChange,
}: {
  title: string;
  schedule: QuantityPriceSchedule;
  onChange: (schedule: QuantityPriceSchedule) => void;
}) {
  return (
    <div className="space-y-3">
      <h4 className="text-sm font-semibold text-ink-800">{title}</h4>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {schedule.tiers.map((tier, index) => (
          <div key={`${title}-${index}`} className="grid grid-cols-2 gap-2">
            <Input
              label={`Faixa ${index + 1} até (un.)`}
              type="number"
              min={1}
              value={tier.maxQty ?? ''}
              onChange={(event) => {
                const tiers = schedule.tiers.map((current, tierIndex) =>
                  tierIndex === index
                    ? { ...current, maxQty: Math.max(1, Number(event.target.value) || 1) }
                    : current,
                );
                const lastTier = tiers.at(-1);
                onChange({
                  ...schedule,
                  tiers,
                  ...(index === tiers.length - 1 && lastTier
                    ? { baseQty: lastTier.maxQty ?? schedule.baseQty }
                    : {}),
                });
              }}
            />
            <Input
              label={`Preço da faixa ${index + 1} (R$)`}
              type="number"
              min={0}
              step="0.01"
              value={tier.price}
              onChange={(event) => {
                const tiers = schedule.tiers.map((current, tierIndex) =>
                  tierIndex === index
                    ? { ...current, price: Math.max(0, Number(event.target.value) || 0) }
                    : current,
                );
                const lastTier = tiers.at(-1);
                onChange({
                  ...schedule,
                  tiers,
                  ...(index === tiers.length - 1 && lastTier
                    ? { basePrice: lastTier.price }
                    : {}),
                });
              }}
            />
          </div>
        ))}
        <Input
          label={`Adicional por unidade acima de ${schedule.baseQty} (R$)`}
          type="number"
          min={0}
          step="0.01"
          value={schedule.extraUnitPrice}
          onChange={(event) =>
            onChange({ ...schedule, extraUnitPrice: Math.max(0, Number(event.target.value) || 0) })
          }
        />
      </div>
    </div>
  );
}

function summarizeSchedule(schedule: QuantityPriceSchedule): PriceSummaryItem[] {
  const tiers = [...schedule.tiers].sort(
    (left, right) => (left.maxQty ?? Number.POSITIVE_INFINITY) - (right.maxQty ?? Number.POSITIVE_INFINITY),
  );
  return [
    ...tiers.map((tier, index) => ({
      label: rangeLabel(tiers, index, 'calção'),
      value: formatCurrency(tier.price),
    })),
    { label: `Acima de ${schedule.baseQty} calções`, value: `+${formatCurrency(schedule.extraUnitPrice)}/un.` },
  ];
}

function PriceSummary({ items }: { items: PriceSummaryItem[] }) {
  return (
    <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
      {items.map((item) => (
        <div key={item.label} className="min-w-0 rounded-md border border-ink-100 bg-ink-50/70 px-3 py-2">
          <p className="text-xs text-ink-500">{item.label}</p>
          <p className="mt-0.5 truncate font-mono text-sm font-medium text-brand-800">{item.value}</p>
        </div>
      ))}
    </div>
  );
}

function PricingScheduleCard({
  title,
  description,
  schedule,
  onEdit,
}: {
  title: string;
  description?: string;
  schedule: QuantityPriceSchedule;
  onEdit: () => void;
}) {
  return (
    <Card className="h-full">
      <div className="flex h-full flex-col justify-between gap-4 sm:flex-row sm:items-start">
        <div className="min-w-0 flex-1">
          <h3 className="font-semibold leading-5 text-ink-900">{title}</h3>
          {description ? <p className="mt-1 text-sm text-ink-500">{description}</p> : null}
          <PriceSummary items={summarizeSchedule(schedule)} />
        </div>
        <Button
          variant="outline"
          size="sm"
          leftIcon={<Pencil className="h-4 w-4" />}
          onClick={onEdit}
        >
          Editar
        </Button>
      </div>
    </Card>
  );
}

function ServiceCard({ service, onEdit }: { service: ServiceType; onEdit: () => void }) {
  return (
    <Card>
      <div className="flex h-full flex-col justify-between gap-4 sm:flex-row sm:items-start">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base font-semibold text-ink-900">{service.nome}</h3>
            <Badge tone={service.ativo ? 'success' : 'neutral'}>
              {service.ativo ? 'Ativo' : 'Inativo'}
            </Badge>
          </div>
          <p className="mt-1 text-sm text-ink-500">{service.descricao}</p>
          <PriceSummary items={summarizePricing(service)} />
          <p className="mt-1 text-xs text-ink-400">Revisões incluídas: {service.revisoesIncluidas}</p>
        </div>
        <Button
          variant="outline"
          size="sm"
          leftIcon={<Pencil className="h-4 w-4" />}
          onClick={onEdit}
        >
          Editar
        </Button>
      </div>
    </Card>
  );
}

export function ServicesPage() {
  const toast = useToast();
  const { items, loading, update } = useServiceTypes(true);
  const { settings, update: updateSettings } = useSettings();
  const [editing, setEditing] = useState<ServiceType | null>(null);
  const [form, setForm] = useState<ServiceFormState | null>(null);
  const [orderPricing, setOrderPricing] = useState<OrderPricingSettings>(DEFAULT_ORDER_PRICING);
  const [scheduleTarget, setScheduleTarget] = useState<ScheduleTarget | null>(null);
  const [scheduleTitle, setScheduleTitle] = useState('');
  const [scheduleDraft, setScheduleDraft] = useState<QuantityPriceSchedule | null>(null);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [saving, setSaving] = useState(false);
  const [savingOrderPricing, setSavingOrderPricing] = useState(false);
  const [editingMoldPrice, setEditingMoldPrice] = useState(false);
  const [moldPriceDraft, setMoldPriceDraft] = useState(0);

  useEffect(() => {
    if (settings?.orderPricing) setOrderPricing(settings.orderPricing);
  }, [settings?.orderPricing]);

  const sorted = useMemo(() => [...items].sort((a, b) => a.ordem - b.ordem), [items]);

  const mainServices = MAIN_SERVICE_SLUGS.flatMap((slug) => {
    const service = sorted.find((item) => item.slug === slug);
    return service ? [service] : [];
  });
  const replacementService = sorted.find((service) => service.slug === 'reposicao');
  const otherServices = sorted.filter(
    (service) => service.slug !== 'reposicao' && !MAIN_SERVICE_SLUGS.includes(service.slug as typeof MAIN_SERVICE_SLUGS[number]),
  );

  const openScheduleEditor = (title: string, target: ScheduleTarget, schedule: QuantityPriceSchedule) => {
    setScheduleTitle(title);
    setScheduleTarget(target);
    setScheduleDraft({ ...schedule, tiers: schedule.tiers.map((tier) => ({ ...tier })) });
  };

  const closeScheduleEditor = () => {
    setScheduleTarget(null);
    setScheduleDraft(null);
  };

  const saveSchedule = async () => {
    if (!scheduleTarget || !scheduleDraft) return;
    if (
      scheduleDraft.tiers.length === 0 ||
      scheduleDraft.tiers.some((tier, index) =>
        !Number.isInteger(tier.maxQty) ||
        Number(tier.maxQty) < 1 ||
        !Number.isFinite(tier.price) ||
        tier.price < 0 ||
        (index > 0 && Number(tier.maxQty) <= Number(scheduleDraft.tiers[index - 1].maxQty)),
      ) ||
      !Number.isInteger(scheduleDraft.baseQty) ||
      scheduleDraft.baseQty !== scheduleDraft.tiers.at(-1)?.maxQty ||
      !Number.isFinite(scheduleDraft.basePrice) ||
      scheduleDraft.basePrice < 0 ||
      !Number.isFinite(scheduleDraft.extraUnitPrice) ||
      scheduleDraft.extraUnitPrice < 0
    ) {
      toast.error('Confira as faixas', 'Os limites devem ser inteiros, positivos e crescentes; preços não podem ser negativos.');
      return;
    }

    const next: OrderPricingSettings =
      scheduleTarget.type === 'combo'
        ? { ...orderPricing, comboCalcoes: scheduleDraft }
        : scheduleTarget.type === 'shortsOnly'
          ? {
              ...orderPricing,
              calcoesOnly: { ...orderPricing.calcoesOnly, [scheduleTarget.slug]: scheduleDraft },
            }
          : {
              ...orderPricing,
              [scheduleTarget.item === 'camisetas' ? 'reposicaoCamisetas' : 'reposicaoCalcoes']:
                scheduleDraft,
            };

    setSavingOrderPricing(true);
    try {
      await updateSettings({ orderPricing: next });
      setOrderPricing(next);
      closeScheduleEditor();
      toast.success('Tabela salva', 'Os novos valores serão usados nos próximos pedidos.');
    } catch (error) {
      toast.error('Erro ao salvar tabela', error instanceof Error ? error.message : undefined);
    } finally {
      setSavingOrderPricing(false);
    }
  };

  const saveMoldPrice = async () => {
    if (!Number.isFinite(moldPriceDraft) || moldPriceDraft < 0) {
      toast.error('Valor inválido', 'Informe um preço maior ou igual a zero.');
      return;
    }
    const next = { ...orderPricing, moldeAdicional: moldPriceDraft };
    setSavingOrderPricing(true);
    try {
      await updateSettings({ orderPricing: next });
      setOrderPricing(next);
      setEditingMoldPrice(false);
      toast.success('Preço salvo', 'O novo valor será usado nos próximos pedidos.');
    } catch (error) {
      toast.error('Erro ao salvar preço', error instanceof Error ? error.message : undefined);
    } finally {
      setSavingOrderPricing(false);
    }
  };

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

    if (editing?.slug !== 'reposicao' && form.pricingMode === 'fixed') {
      next.fixedPrice = positiveNumber(form.fixedPrice, 'Informe um valor fixo válido.');
    } else if (editing?.slug !== 'reposicao' && form.pricingMode === 'base_plus_extra') {
      next.baseQty = positiveNumber(form.baseQty, 'Informe a quantidade base.');
      next.basePrice = positiveNumber(form.basePrice, 'Informe o valor base.');
      if (form.extraUnitPrice < 0) next.extraUnitPrice = 'Valor adicional inválido.';
    } else if (editing?.slug !== 'reposicao') {
      next.tier10 = positiveNumber(form.tier10, 'Informe o preço até 10.');
      next.tier20 = positiveNumber(form.tier20, 'Informe o preço até 20.');
      if (!Number.isInteger(form.limit10) || form.limit10 < 1) {
        next.limit10 = 'Informe um limite inteiro positivo.';
      }
      if (!Number.isInteger(form.limit20) || form.limit20 <= form.limit10) {
        next.limit20 = 'O segundo limite deve ser inteiro e maior que o primeiro.';
      }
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
        editing.slug === 'reposicao'
          ? {
              nome: form.nome,
              descricao: form.descricao,
              inclui,
              naoInclui,
              revisoesIncluidas: form.revisoesIncluidas,
              ativo: form.ativo,
              ordem: form.ordem,
            }
          : form.pricingMode === 'fixed'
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
                  { maxQty: form.limit10, price: form.tier10 },
                  { maxQty: form.limit20, price: form.tier20 },
                ],
                baseQty: form.limit20,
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
        description="Gerencie preços dos serviços, calções, reposições e modelagens em um só lugar."
      />

      {loading ? (
        <Card>
          <p className="text-sm text-ink-500">Carregando serviços...</p>
        </Card>
      ) : (
        <>
          {mainServices.length ? (
            <section className="mt-6 space-y-3">
              <div>
                <h2 className="text-lg font-semibold text-ink-900">Serviços principais</h2>
                <p className="text-sm text-ink-500">Valores baseados na quantidade de camisetas.</p>
              </div>
              <div className="grid gap-3 xl:grid-cols-2">
                {mainServices.map((service) => (
                  <ServiceCard key={service.id} service={service} onEdit={() => openEdit(service)} />
                ))}
              </div>
            </section>
          ) : (
            <EmptyState
              icon={<Tags className="h-10 w-10" />}
              title="Nenhum serviço principal encontrado"
              description="Os serviços padrão devem ser criados automaticamente no primeiro acesso."
            />
          )}

          {otherServices.length ? (
            <section className="mt-8 space-y-3">
              <h2 className="text-lg font-semibold text-ink-900">Outros serviços</h2>
              <div className="grid gap-3 xl:grid-cols-2">
                {otherServices.map((service) => (
                  <ServiceCard key={service.id} service={service} onEdit={() => openEdit(service)} />
                ))}
              </div>
            </section>
          ) : null}
        </>
      )}

      <section className="mt-8 space-y-3">
        <div>
          <h2 className="text-lg font-semibold text-ink-900">Calções</h2>
          <p className="text-sm text-ink-500">
            Combo aproveita a arte-base e não se aplica automaticamente a Somente Arte. Pedidos sem camisetas usam tabela exclusiva e não somam o adicional de combo.
          </p>
        </div>
        <PricingScheduleCard
          title="Calções em combo"
          description="Para pedidos com camisetas e calções que aproveitam a mesma arte-base."
          schedule={orderPricing.comboCalcoes}
          onEdit={() => openScheduleEditor('Calções em combo', { type: 'combo' }, orderPricing.comboCalcoes)}
        />
        <div className="grid gap-3 xl:grid-cols-2">
          {[
            ['somente-arte', 'Somente Arte'],
            ['arte-pronta', 'Arte Pronta + Personalização e Graduação'],
            ['adaptacao', 'Adaptação de Arte Existente'],
            ['criacao-completa', 'Criação Completa'],
          ].map(([slug, label]) => (
            <PricingScheduleCard
              key={slug}
              title={`Calções exclusivos · ${label}`}
              schedule={orderPricing.calcoesOnly[slug] ?? DEFAULT_ORDER_PRICING.calcoesOnly.default}
              onEdit={() =>
                openScheduleEditor(
                  `Calções exclusivos · ${label}`,
                  { type: 'shortsOnly', slug },
                  orderPricing.calcoesOnly[slug] ?? DEFAULT_ORDER_PRICING.calcoesOnly.default,
                )
              }
            />
          ))}
        </div>
      </section>

      <section className="mt-8 space-y-3">
        <div>
          <h2 className="text-lg font-semibold text-ink-900">Reposições</h2>
          <p className="text-sm text-ink-500">
            Solicitações após a entrega; camisetas e calções são cobrados separadamente.
          </p>
        </div>
        {replacementService ? (
          <Card className="border-dashed">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-semibold text-ink-900">{replacementService.nome}</h3>
                  <Badge tone={replacementService.ativo ? 'success' : 'neutral'}>
                    {replacementService.ativo ? 'Ativo' : 'Inativo'}
                  </Badge>
                </div>
                <p className="mt-1 text-sm text-ink-500">
                  Cadastro do serviço · {replacementService.revisoesIncluidas} revisões incluídas
                </p>
              </div>
              <Button variant="outline" size="sm" onClick={() => openEdit(replacementService)}>
                Configurar
              </Button>
            </div>
          </Card>
        ) : null}
        <div className="grid gap-3 xl:grid-cols-2">
          <PricingScheduleCard
            title="Reposição de camisetas"
            description="Valores individuais por quantidade e adicional acima da última faixa."
            schedule={orderPricing.reposicaoCamisetas}
            onEdit={() =>
              openScheduleEditor('Reposição de camisetas', { type: 'replacement', item: 'camisetas' }, orderPricing.reposicaoCamisetas)
            }
          />
          <PricingScheduleCard
            title="Reposição de calções"
            description="Valores individuais por quantidade e adicional acima da última faixa."
            schedule={orderPricing.reposicaoCalcoes}
            onEdit={() =>
              openScheduleEditor('Reposição de calções', { type: 'replacement', item: 'calcoes' }, orderPricing.reposicaoCalcoes)
            }
          />
        </div>
      </section>

      <Card className="mt-8">
        <div className="grid gap-5 md:grid-cols-[minmax(0,1fr)_minmax(260px,0.8fr)] md:items-center">
          <div>
            <h2 className="font-semibold text-ink-900">Modelagens e condições</h2>
            <p className="mt-1 text-sm text-ink-500">
              O adicional é por modelagem distinta, não por peça.
            </p>
            <ul className="mt-3 space-y-1 text-sm text-ink-600">
              <li>Variações simples de cor usando a mesma arte-base não geram cobrança.</li>
              <li>Tamanhos infantis no mesmo arquivo e processo de graduação não geram modelagem adicional.</li>
            </ul>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-ink-100 bg-ink-50/70 px-4 py-3">
            <div>
              <p className="text-xs text-ink-500">Por modelagem adicional distinta</p>
              <p className="mt-0.5 font-mono text-lg font-semibold text-brand-800">
                {formatCurrency(orderPricing.moldeAdicional)}
              </p>
            </div>
            <Button
              variant="outline"
              leftIcon={<Pencil className="h-4 w-4" />}
              onClick={() => {
                setMoldPriceDraft(orderPricing.moldeAdicional);
                setEditingMoldPrice(true);
              }}
            >
              Editar
            </Button>
          </div>
        </div>
      </Card>

      <Modal
        open={editingMoldPrice}
        title="Preço por modelagem adicional"
        description="Cobrança por modelagem distinta, não por quantidade de peças."
        onClose={() => setEditingMoldPrice(false)}
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setEditingMoldPrice(false)}>
              Cancelar
            </Button>
            <Button
              leftIcon={<Save className="h-4 w-4" />}
              loading={savingOrderPricing}
              onClick={() => void saveMoldPrice()}
            >
              Salvar
            </Button>
          </div>
        }
      >
        <Input
          label="Valor por modelagem (R$)"
          type="number"
          min={0}
          step="0.01"
          value={moldPriceDraft}
          onChange={(event) => setMoldPriceDraft(Number(event.target.value))}
        />
      </Modal>

      <Modal
        open={Boolean(scheduleTarget && scheduleDraft)}
        title={`Editar ${scheduleTitle}`}
        description="As alterações são salvas nesta tabela e aplicadas aos próximos pedidos."
        onClose={closeScheduleEditor}
        size="lg"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={closeScheduleEditor}>
              Cancelar
            </Button>
            <Button
              leftIcon={<Save className="h-4 w-4" />}
              loading={savingOrderPricing}
              onClick={() => void saveSchedule()}
            >
              Salvar tabela
            </Button>
          </div>
        }
      >
        {scheduleDraft ? (
          <PricingScheduleEditor
            title={scheduleTitle}
            schedule={scheduleDraft}
            onChange={setScheduleDraft}
          />
        ) : null}
      </Modal>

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
            {editing?.slug !== 'reposicao' ? (
              <Select
                label="Modo de precificação"
                value={form.pricingMode}
                options={[
                  { value: 'fixed', label: 'Valor fixo' },
                  { value: 'tiered', label: 'Faixas configuráveis + excedente' },
                  { value: 'base_plus_extra', label: 'Base + extras' },
                ]}
                onChange={(e) =>
                  setForm({ ...form, pricingMode: e.target.value as PricingMode })
                }
              />
            ) : null}
            <div className="sm:col-span-2">
              <Textarea
                label="Descrição"
                value={form.descricao}
                onChange={(e) => setForm({ ...form, descricao: e.target.value })}
              />
            </div>

            {editing?.slug === 'reposicao' ? (
              <p className="sm:col-span-2 rounded-md bg-ink-50 p-3 text-sm text-ink-600">
                Os valores da reposição são configurados nas tabelas desta seção. Este cadastro mantém apenas os dados do serviço técnico.
              </p>
            ) : null}

            {editing?.slug !== 'reposicao' && form.pricingMode === 'fixed' ? (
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

            {editing?.slug !== 'reposicao' && form.pricingMode === 'tiered' ? (
              <>
                <Input
                  label="Limite da primeira faixa (un.) *"
                  type="number"
                  min={1}
                  step={1}
                  value={form.limit10}
                  error={errors.limit10}
                  onChange={(e) => setForm({ ...form, limit10: Number(e.target.value) })}
                />
                <Input
                  label={`Preço até ${form.limit10} *`}
                  type="number"
                  min={0}
                  step="0.01"
                  value={form.tier10}
                  error={errors.tier10}
                  onChange={(e) => setForm({ ...form, tier10: Number(e.target.value) })}
                />
                <Input
                  label="Limite da segunda faixa (un.) *"
                  type="number"
                  min={1}
                  step={1}
                  value={form.limit20}
                  error={errors.limit20}
                  onChange={(e) => setForm({ ...form, limit20: Number(e.target.value) })}
                />
                <Input
                  label={`Preço até ${form.limit20} *`}
                  type="number"
                  min={0}
                  step="0.01"
                  value={form.tier20}
                  error={errors.tier20}
                  onChange={(e) => setForm({ ...form, tier20: Number(e.target.value) })}
                />
                <Input
                  label={`Valor por peça acima de ${form.limit20}`}
                  type="number"
                  min={0}
                  step="0.01"
                  value={form.extraUnitPrice}
                  error={errors.extraUnitPrice}
                  onChange={(e) => setForm({ ...form, extraUnitPrice: Number(e.target.value) })}
                />
              </>
            ) : null}

            {editing?.slug !== 'reposicao' && form.pricingMode === 'base_plus_extra' ? (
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
