import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check } from 'lucide-react';
import {
  Button,
  Input,
  PageHeader,
  Select,
  Textarea,
  useToast,
} from '@/components/ui';
import { OrderOriginalPicker } from '@/features/orders/OrderOriginalPicker';
import { PriceBreakdown } from '@/features/orders/PriceBreakdown';
import { useMalharias, useOrders, useServiceTypes, useSettings, useTeams } from '@/hooks';
import { repositories } from '@/repositories';
import {
  buildPricingAdjustments,
  buildReposicaoSuggestions,
  canCreateReplacement,
  calculateOrderPriceForClient,
  clearNewOrderDraft,
  hasErrors,
  loadNewOrderDraft,
  required,
  saveNewOrderDraft,
  type FieldErrors,
} from '@/services';
import type { MalhariaPriceOverride, Order, Priority, ServiceExtra } from '@/types';
import { cn, formatDateTime, todayDateInput } from '@/utils';

const STEPS = [
  'Malharia e time',
  'Serviço e quantidade',
  'Jogadores',
  'Extras e observações',
  'Resumo e preço',
];

interface DraftPlayer {
  nome: string;
  numero: string;
  tamanho: string;
  quantidade: number;
}

interface DraftExtra {
  extraId?: string;
  nome: string;
  valorUnitario: number;
  quantidade: number;
}

export function NewOrderPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const { create } = useOrders();
  const { items: malharias } = useMalharias();
  const { items: allTeams } = useTeams();
  const { items: services } = useServiceTypes(false);
  const { settings: appSettings } = useSettings();

  const [step, setStep] = useState(0);
  const [malhariaId, setMalhariaId] = useState('');
  const [timeId, setTimeId] = useState('');
  const [tipoServicoId, setTipoServicoId] = useState('');
  const [nomeProjeto, setNomeProjeto] = useState('');
  const [descricao, setDescricao] = useState('');
  const [quantidade, setQuantidade] = useState(10);
  const [tipoPedido, setTipoPedido] = useState<'camisetas' | 'combo' | 'calcoes'>('camisetas');
  const [camisetasQty, setCamisetasQty] = useState(10);
  const [calcoesQty, setCalcoesQty] = useState(0);
  const [moldesAdicionaisQty, setMoldesAdicionaisQty] = useState(0);
  const [moldesAdicionaisDescricao, setMoldesAdicionaisDescricao] = useState('');
  const [dataPedido, setDataPedido] = useState(todayDateInput());
  const [prazo, setPrazo] = useState('');
  const [prioridade, setPrioridade] = useState<Priority>('normal');
  const [descontoValor, setDescontoValor] = useState(0);
  const [descontoPercent, setDescontoPercent] = useState(0);
  const [acrescimos, setAcrescimos] = useState(0);
  const [valorManual, setValorManual] = useState('');
  const [motivoAjuste, setMotivoAjuste] = useState('');
  const [observacoes, setObservacoes] = useState('');
  const [players, setPlayers] = useState<DraftPlayer[]>([]);
  const [extrasCatalog, setExtrasCatalog] = useState<ServiceExtra[]>([]);
  const [extras, setExtras] = useState<DraftExtra[]>([]);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [saving, setSaving] = useState(false);
  const [savingDraft, setSavingDraft] = useState(false);
  const [draftSavedAt, setDraftSavedAt] = useState<string | null>(null);
  const [override, setOverride] = useState<MalhariaPriceOverride | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const [hadDraft, setHadDraft] = useState(false);
  const [blockCreate, setBlockCreate] = useState(false);
  const [pedidoOriginalId, setPedidoOriginalId] = useState<string | undefined>();
  const justAdvancedRef = useRef(false);

  useEffect(() => {
    const draft = loadNewOrderDraft();
    if (draft) {
      setHadDraft(true);
      setStep(draft.step);
      setMalhariaId(draft.malhariaId);
      setTimeId(draft.timeId);
      setTipoServicoId(draft.tipoServicoId);
      setNomeProjeto(draft.nomeProjeto);
      setDescricao(draft.descricao);
      const restoredShirtsQty = draft.camisetasQty ?? draft.quantidade ?? 10;
      const restoredShortsQty = draft.calcoesQty ?? 0;
      const restoredType = draft.calcoesOnly || (restoredShirtsQty === 0 && restoredShortsQty > 0)
        ? 'calcoes'
        : restoredShortsQty > 0
          ? 'combo'
          : 'camisetas';
      setQuantidade(restoredShirtsQty);
      setTipoPedido(restoredType);
      setCamisetasQty(restoredShirtsQty);
      setCalcoesQty(restoredShortsQty);
      setMoldesAdicionaisQty(draft.moldesAdicionaisQty ?? 0);
      setMoldesAdicionaisDescricao(draft.moldesAdicionaisDescricao ?? '');
      setDataPedido(draft.dataPedido);
      setPrazo(draft.prazo);
      setPrioridade(draft.prioridade);
      setDescontoValor(draft.descontoValor);
      setDescontoPercent(draft.descontoPercent);
      setAcrescimos(draft.acrescimos);
      setValorManual(draft.valorManual);
      setMotivoAjuste(draft.motivoAjuste);
      setObservacoes(draft.observacoes);
      setPlayers(draft.players);
      setExtras(draft.extras);
      setPedidoOriginalId(draft.pedidoOriginalId);
      setDraftSavedAt(draft.savedAt);
      toast.info('Rascunho restaurado', 'Continue de onde parou.');
    }
    setHydrated(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    void repositories.serviceExtras.getActive().then(setExtrasCatalog);
  }, []);

  useEffect(() => {
    if (!hydrated || hadDraft) return;
    if (!malhariaId && malharias[0]) setMalhariaId(malharias[0].id);
  }, [malharias, malhariaId, hydrated, hadDraft]);

  useEffect(() => {
    if (!hydrated || hadDraft) return;
    if (!tipoServicoId && services[0]) setTipoServicoId(services[0].id);
  }, [services, tipoServicoId, hydrated, hadDraft]);

  useEffect(() => {
    if (!malhariaId || !tipoServicoId) {
      setOverride(null);
      return;
    }
    void repositories.malhariaPrices
      .getOverride(malhariaId, tipoServicoId)
      .then((item) => setOverride(item ?? null));
  }, [malhariaId, tipoServicoId]);

  const teams = useMemo(
    () => allTeams.filter((team) => team.malhariaId === malhariaId),
    [allTeams, malhariaId],
  );

  useEffect(() => {
    if (!teams.some((team) => team.id === timeId)) {
      setTimeId(teams[0]?.id ?? '');
    }
  }, [teams, timeId]);

  const selectedService = services.find((service) => service.id === tipoServicoId);
  const manualValue =
    valorManual.trim() === '' ? null : Number.parseFloat(valorManual.replace(',', '.'));

  useEffect(() => {
    if (tipoPedido === 'camisetas' && calcoesQty !== 0) {
      setCalcoesQty(0);
    }
    if (tipoPedido === 'calcoes' && camisetasQty !== 0) {
      setCamisetasQty(0);
    }
    setQuantidade(camisetasQty);
  }, [tipoPedido, camisetasQty, calcoesQty]);

  const effectiveShirtsQty = tipoPedido === 'calcoes' ? 0 : camisetasQty;
  const effectiveShortsQty = tipoPedido === 'camisetas' ? 0 : calcoesQty;
  const pricingAdjustments = useMemo(
    () =>
      buildPricingAdjustments({
        quantidade,
        camisetasQty: effectiveShirtsQty,
        calcoesQty: effectiveShortsQty,
        moldesAdicionaisQty,
        moldesAdicionaisDescricao,
        calcoesOnly: tipoPedido === 'calcoes',
        isReposicao: Boolean(pedidoOriginalId) || selectedService?.slug === 'reposicao',
      }),
    [quantidade, effectiveShirtsQty, effectiveShortsQty, moldesAdicionaisQty, moldesAdicionaisDescricao, tipoPedido, pedidoOriginalId, selectedService],
  );

  const calculation = useMemo(() => {
    if (!selectedService) return null;
    const extrasLines = extras.map((item) => ({
      label: `${item.nome} × ${item.quantidade}`,
      amount: item.valorUnitario * item.quantidade,
    }));
    return calculateOrderPriceForClient(selectedService, quantidade, override, {
      ...pricingAdjustments,
      descontoValor,
      descontoPercent,
      acrescimos,
      valorManual: Number.isFinite(manualValue) ? manualValue : null,
      extras: extrasLines,
        orderPricing: appSettings?.orderPricing,
    });
      }, [selectedService, quantidade, override, pricingAdjustments, descontoValor, descontoPercent, acrescimos, manualValue, extras, appSettings?.orderPricing]);

  const playersTotal = players.reduce((sum, p) => sum + Math.max(1, p.quantidade || 1), 0);
  const playersExpectedQty = effectiveShirtsQty > 0 ? effectiveShirtsQty : effectiveShortsQty;

  const validateStep = (current: number): boolean => {
    const next: FieldErrors = {};
    if (current === 0) {
      next.malhariaId = required(malhariaId, 'Selecione a malharia.');
      next.timeId = required(timeId, 'Selecione o time.');
      next.nomeProjeto = required(nomeProjeto, 'Informe o nome do projeto.');
    }
    if (current === 1) {
      next.tipoServicoId = required(tipoServicoId, 'Selecione o tipo de serviço.');
      if ((effectiveShirtsQty <= 0 && effectiveShortsQty <= 0) || (!Number.isFinite(quantidade) || quantidade < 0)) {
        next.quantidade = 'Informe ao menos uma camiseta ou calção.';
      }
      next.dataPedido = required(dataPedido, 'Informe a data do pedido.');
    }
    if (current === 4) {
      if (manualValue != null && Number.isFinite(manualValue) && !motivoAjuste.trim()) {
        next.motivoAjuste = 'Informe o motivo do ajuste manual.';
      }
    }
    setErrors(next);
    return !hasErrors(next);
  };

  const goNext = () => {
    if (!validateStep(step)) return;
    // Avoid the Continuar → Criar swap catching the same click/Enter.
    justAdvancedRef.current = true;
    setBlockCreate(true);
    window.setTimeout(() => {
      justAdvancedRef.current = false;
      setBlockCreate(false);
    }, 500);
    setStep((s) => Math.min(STEPS.length - 1, s + 1));
  };

  const goBack = () => setStep((s) => Math.max(0, s - 1));

  const addPlayer = () => {
    setPlayers((current) => [
      ...current,
      { nome: '', numero: '', tamanho: 'M', quantidade: 1 },
    ]);
  };

  const addExtraFromCatalog = (extraId: string) => {
    const catalog = extrasCatalog.find((item) => item.id === extraId);
    if (!catalog) return;
    setExtras((current) => [
      ...current,
      {
        extraId: catalog.id,
        nome: catalog.nome,
        valorUnitario: catalog.precoPadrao,
        quantidade: 1,
      },
    ]);
  };

  const handleSaveDraft = () => {
    setSavingDraft(true);
    try {
      const saved = saveNewOrderDraft({
        step,
        malhariaId,
        timeId,
        tipoServicoId,
        nomeProjeto,
        descricao,
        quantidade,
        camisetasQty: effectiveShirtsQty,
        calcoesQty: effectiveShortsQty,
        moldesAdicionaisQty,
        moldesAdicionaisDescricao,
        calcoesOnly: tipoPedido === 'calcoes',
        dataPedido,
        prazo,
        prioridade,
        descontoValor,
        descontoPercent,
        acrescimos,
        valorManual,
        motivoAjuste,
        observacoes,
        pedidoOriginalId,
        players,
        extras,
      });
      setDraftSavedAt(saved.savedAt);
      setHadDraft(true);
      toast.success('Rascunho salvo', 'Fica neste navegador até você criar o pedido.');
    } finally {
      setSavingDraft(false);
    }
  };

  const handleDiscardDraft = () => {
    clearNewOrderDraft();
    setDraftSavedAt(null);
    toast.success('Rascunho descartado');
  };

  const handleSubmit = async (event?: FormEvent) => {
    event?.preventDefault();
    if (step !== STEPS.length - 1 || justAdvancedRef.current) return;
    if (!validateStep(0) || !validateStep(1) || !validateStep(4)) {
      setStep(!malhariaId || !timeId || !nomeProjeto ? 0 : !tipoServicoId ? 1 : 4);
      return;
    }
    if (!calculation || !selectedService) return;

    setSaving(true);
    try {
      if (selectedService.slug === 'reposicao' && !pedidoOriginalId) {
        throw new Error('Selecione o pedido original entregue para esta reposição.');
      }
      if (pedidoOriginalId) {
        const original = await repositories.orders.getById(pedidoOriginalId);
        if (!original || !canCreateReplacement(original)) {
          throw new Error('Uma reposição só pode ser criada após a entrega do pedido original.');
        }
      }

      const order = await create({
        malhariaId,
        timeId,
        nomeProjeto: nomeProjeto.trim(),
        descricao: descricao.trim() || undefined,
        dataPedido,
        prazo: prazo || undefined,
        quantidade: effectiveShirtsQty,
        camisetasQty: effectiveShirtsQty,
        calcoesQty: effectiveShortsQty,
        moldesAdicionaisQty,
        moldesAdicionaisDescricao,
        calcoesOnly: tipoPedido === 'calcoes',
        isReposicao: Boolean(pedidoOriginalId) || selectedService.slug === 'reposicao',
        tipoServicoId,
        status: 'novo',
        prioridade,
        valorCalculado: calculation.valorCalculado,
        linhasPreco: calculation.lines,
        descontoValor,
        descontoPercent,
        acrescimos,
        valorFinal: calculation.valorFinal,
        valorPago: 0,
        situacaoPagamento: 'pendente',
        motivoAjuste: calculation.usedManualOverride ? motivoAjuste.trim() : undefined,
        observacoes: observacoes.trim() || undefined,
        pedidoOriginalId,
        revisoesIncluidas: selectedService.revisoesIncluidas,
        revisoesUtilizadas: 0,
      });

      await repositories.orderChecklist.ensureForOrder(order.id);

      if (players.length > 0) {
        await repositories.playerPieces.replaceForOrder(
          order.id,
          players.map((player, index) => ({
            nome: player.nome || undefined,
            numero: player.numero || undefined,
            tamanho: player.tamanho,
            quantidade: Math.max(1, player.quantidade || 1),
            ordem: index,
          })),
        );
      }

      if (extras.length > 0) {
        await repositories.orderExtras.replaceForOrder(
          order.id,
          extras.map((extra, index) => ({
            extraId: extra.extraId,
            nome: extra.nome,
            valorUnitario: extra.valorUnitario,
            quantidade: Math.max(1, extra.quantidade || 1),
            ordem: index,
          })),
        );
      }

      await repositories.orderHistory.add({
        pedidoId: order.id,
        tipo: 'created',
        mensagem: `Pedido ${order.codigoPedido} criado.`,
      });

      toast.success('Pedido criado', order.codigoPedido);
      clearNewOrderDraft();
      setDraftSavedAt(null);
      navigate(`/orders/${order.id}`);
    } catch (error) {
      toast.error('Erro ao criar pedido', error instanceof Error ? error.message : undefined);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Novo pedido"
        description="Wizard em 5 etapas — salve rascunho a qualquer momento ou finalize no fim."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {draftSavedAt ? (
              <span className="text-xs text-ink-500">
                Rascunho: {formatDateTime(draftSavedAt)}
              </span>
            ) : null}
            {draftSavedAt ? (
              <Button type="button" variant="ghost" size="sm" onClick={handleDiscardDraft}>
                Descartar rascunho
              </Button>
            ) : null}
            <Button
              type="button"
              variant="outline"
              size="sm"
              loading={savingDraft}
              onClick={handleSaveDraft}
            >
              Salvar rascunho
            </Button>
          </div>
        }
      />

      <div className="mb-6 flex flex-wrap gap-2">
        {STEPS.map((label, index) => (
          <button
            key={label}
            type="button"
            onClick={() => {
              if (index < step || validateStep(step)) setStep(index);
            }}
            className={cn(
              'inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium transition',
              index === step
                ? 'border-brand-600 bg-brand-50 text-brand-800'
                : index < step
                  ? 'border-ink-200 bg-white text-ink-700'
                  : 'border-ink-100 bg-ink-50 text-ink-400',
            )}
          >
            <span
              className={cn(
                'flex h-5 w-5 items-center justify-center rounded-full text-[10px]',
                index <= step ? 'bg-brand-700 text-white' : 'bg-ink-200 text-ink-500',
              )}
            >
              {index < step ? <Check className="h-3 w-3" /> : index + 1}
            </span>
            {label}
          </button>
        ))}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (step < STEPS.length - 1) {
            goNext();
            return;
          }
          void handleSubmit(e);
        }}
        className="grid gap-6 lg:grid-cols-[1.4fr_0.9fr]"
      >
        <div className="space-y-4 rounded-2xl border border-ink-200 bg-white p-5 dark:border-ink-700 dark:bg-ink-900">
          {step === 0 ? (
            <div className="grid gap-3 sm:grid-cols-2">
              <OrderOriginalPicker
                valueId={pedidoOriginalId}
                onSelect={(original: Order | null) => {
                  if (!original) {
                    setPedidoOriginalId(undefined);
                    return;
                  }
                  setPedidoOriginalId(original.id);
                  const suggestions = buildReposicaoSuggestions(original, services);
                  setNomeProjeto(suggestions.nomeProjeto);
                  setDescricao(suggestions.descricao);
                  setQuantidade(suggestions.quantidade);
                  if (suggestions.tipoServicoId) setTipoServicoId(suggestions.tipoServicoId);
                }}
              />
              <Select
                label="Malharia *"
                value={malhariaId}
                error={errors.malhariaId}
                options={malharias.map((m) => ({ value: m.id, label: m.nome }))}
                onChange={(e) => setMalhariaId(e.target.value)}
              />
              <Select
                label="Time *"
                value={timeId}
                error={errors.timeId}
                options={teams.map((t) => ({ value: t.id, label: t.nome }))}
                onChange={(e) => setTimeId(e.target.value)}
                disabled={!malhariaId || teams.length === 0}
              />
              <div className="sm:col-span-2">
                <Input
                  label="Nome do projeto *"
                  value={nomeProjeto}
                  error={errors.nomeProjeto}
                  placeholder="Ex.: Uniforme Azul 2026"
                  onChange={(e) => setNomeProjeto(e.target.value)}
                />
              </div>
              <div className="sm:col-span-2">
                <Textarea
                  label="Descrição"
                  value={descricao}
                  onChange={(e) => setDescricao(e.target.value)}
                />
              </div>
            </div>
          ) : null}

          {step === 1 ? (
            <div className="grid gap-3 sm:grid-cols-2">
              <Select
                label="Tipo de serviço *"
                value={tipoServicoId}
                error={errors.tipoServicoId}
                options={services.map((s) => ({ value: s.id, label: s.nome }))}
                onChange={(e) => setTipoServicoId(e.target.value)}
              />
              <Select
                label="Formato do pedido"
                value={tipoPedido}
                options={[
                  { value: 'camisetas', label: 'Somente camisetas' },
                  { value: 'combo', label: 'Camisetas + calções' },
                  { value: 'calcoes', label: 'Somente calções' },
                ]}
                onChange={(e) => setTipoPedido(e.target.value as 'camisetas' | 'combo' | 'calcoes')}
              />
              {tipoPedido !== 'calcoes' ? (
                <Input
                  label="Camisetas"
                  type="number"
                  min={0}
                  value={camisetasQty}
                  error={errors.quantidade}
                  onChange={(e) => {
                    const next = Math.max(0, Number(e.target.value) || 0);
                    setCamisetasQty(next);
                    setQuantidade(next);
                  }}
                />
              ) : null}
              {tipoPedido !== 'camisetas' ? (
                <Input
                  label="Calções"
                  type="number"
                  min={0}
                  value={calcoesQty}
                  error={errors.quantidade}
                  onChange={(e) => {
                    const next = Math.max(0, Number(e.target.value) || 0);
                    setCalcoesQty(next);
                  }}
                />
              ) : null}
              <Input
                label="Modelagens adicionais"
                type="number"
                min={0}
                value={moldesAdicionaisQty}
                onChange={(e) => setMoldesAdicionaisQty(Math.max(0, Number(e.target.value) || 0))}
              />
              {moldesAdicionaisQty > 0 ? (
                <Input
                  label="Descrição das modelagens adicionais (opcional)"
                  value={moldesAdicionaisDescricao}
                  onChange={(e) => setMoldesAdicionaisDescricao(e.target.value)}
                  placeholder="Ex.: Feminino raglan, regata basquete"
                />
              ) : null}
              <Input
                label="Data do pedido *"
                type="date"
                value={dataPedido}
                error={errors.dataPedido}
                onChange={(e) => setDataPedido(e.target.value)}
              />
              <Input label="Prazo" type="date" value={prazo} onChange={(e) => setPrazo(e.target.value)} />
              <Select
                label="Prioridade"
                value={prioridade}
                options={[
                  { value: 'normal', label: 'Normal' },
                  { value: 'alta', label: 'Alta' },
                  { value: 'urgente', label: 'Urgente' },
                ]}
                onChange={(e) => setPrioridade(e.target.value as Priority)}
              />
            </div>
          ) : null}

          {step === 2 ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-sm text-ink-600">
                  Opcional nesta etapa. Total na lista: {playersTotal}
                  {playersTotal !== playersExpectedQty ? ` (pedido: ${playersExpectedQty})` : ''}
                </p>
                <Button type="button" size="sm" onClick={addPlayer}>
                  Adicionar linha
                </Button>
              </div>
              {players.length === 0 ? (
                <p className="rounded-xl border border-dashed border-ink-200 px-4 py-8 text-center text-sm text-ink-500">
                  Sem jogadores por enquanto — você pode importar CSV depois no detalhe.
                </p>
              ) : (
                players.map((player, index) => (
                  <div key={index} className="grid gap-2 sm:grid-cols-5">
                    <Input
                      label="Nome"
                      value={player.nome}
                      onChange={(e) =>
                        setPlayers((rows) =>
                          rows.map((row, i) =>
                            i === index ? { ...row, nome: e.target.value } : row,
                          ),
                        )
                      }
                    />
                    <Input
                      label="Nº"
                      value={player.numero}
                      onChange={(e) =>
                        setPlayers((rows) =>
                          rows.map((row, i) =>
                            i === index ? { ...row, numero: e.target.value } : row,
                          ),
                        )
                      }
                    />
                    <Input
                      label="Tam."
                      value={player.tamanho}
                      onChange={(e) =>
                        setPlayers((rows) =>
                          rows.map((row, i) =>
                            i === index ? { ...row, tamanho: e.target.value.toUpperCase() } : row,
                          ),
                        )
                      }
                    />
                    <Input
                      label="Qtd"
                      type="number"
                      min={1}
                      value={player.quantidade}
                      onChange={(e) =>
                        setPlayers((rows) =>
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
                        onClick={() => setPlayers((rows) => rows.filter((_, i) => i !== index))}
                      >
                        Remover
                      </Button>
                    </div>
                  </div>
                ))
              )}
            </div>
          ) : null}

          {step === 3 ? (
            <div className="space-y-4">
              <Select
                label="Adicionar extra do catálogo"
                value=""
                placeholder="Selecione um extra"
                options={extrasCatalog.map((item) => ({
                  value: item.id,
                  label: `${item.nome} · R$ ${item.precoPadrao}`,
                }))}
                onChange={(e) => {
                  if (e.target.value) addExtraFromCatalog(e.target.value);
                }}
              />
              {extras.map((extra, index) => (
                <div key={index} className="grid gap-2 sm:grid-cols-4">
                  <Input label="Nome" value={extra.nome} onChange={(e) =>
                    setExtras((rows) =>
                      rows.map((row, i) => (i === index ? { ...row, nome: e.target.value } : row)),
                    )
                  } />
                  <Input label="Valor" type="number" value={extra.valorUnitario} onChange={(e) =>
                    setExtras((rows) =>
                      rows.map((row, i) =>
                        i === index ? { ...row, valorUnitario: Number(e.target.value) || 0 } : row,
                      ),
                    )
                  } />
                  <Input label="Qtd" type="number" min={1} value={extra.quantidade} onChange={(e) =>
                    setExtras((rows) =>
                      rows.map((row, i) =>
                        i === index ? { ...row, quantidade: Number(e.target.value) || 1 } : row,
                      ),
                    )
                  } />
                  <div className="flex items-end">
                    <Button
                      type="button"
                      variant="outline"
                      className="w-full"
                      onClick={() => setExtras((rows) => rows.filter((_, i) => i !== index))}
                    >
                      Remover
                    </Button>
                  </div>
                </div>
              ))}
              <Textarea
                label="Observações internas"
                value={observacoes}
                onChange={(e) => setObservacoes(e.target.value)}
              />
            </div>
          ) : null}

          {step === 4 ? (
            <div className="space-y-4">
              <div className="rounded-xl bg-ink-50 p-4 text-sm text-ink-700 dark:bg-ink-800 dark:text-ink-200">
                <p>
                  <strong>Projeto:</strong> {nomeProjeto || '—'}
                </p>
                <p>
                  <strong>Serviço:</strong> {selectedService?.nome ?? '—'} · {tipoPedido === 'calcoes' ? `${calcoesQty} calções` : `${camisetasQty} camisetas${calcoesQty > 0 ? ` + ${calcoesQty} calções` : ''}`}
                </p>
                <p>
                  <strong>Jogadores na lista:</strong> {playersTotal}
                </p>
                <p>
                  <strong>Extras:</strong> {extras.length}
                </p>
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <Input
                  label="Desconto (R$)"
                  type="number"
                  min={0}
                  value={descontoValor}
                  onChange={(e) => setDescontoValor(Number(e.target.value))}
                />
                <Input
                  label="Desconto (%)"
                  type="number"
                  min={0}
                  value={descontoPercent}
                  onChange={(e) => setDescontoPercent(Number(e.target.value))}
                />
                <Input
                  label="Acréscimos (R$)"
                  type="number"
                  min={0}
                  value={acrescimos}
                  onChange={(e) => setAcrescimos(Number(e.target.value))}
                />
                <Input
                  label="Ajuste manual (R$)"
                  value={valorManual}
                  onChange={(e) => setValorManual(e.target.value)}
                />
                <div className="sm:col-span-2">
                  <Input
                    label="Motivo do ajuste"
                    value={motivoAjuste}
                    error={errors.motivoAjuste}
                    onChange={(e) => setMotivoAjuste(e.target.value)}
                  />
                </div>
              </div>
            </div>
          ) : null}

          <div className="flex flex-wrap justify-between gap-2 border-t border-ink-100 pt-4">
            <Button type="button" variant="outline" onClick={() => (step === 0 ? navigate('/orders') : goBack())}>
              {step === 0 ? 'Cancelar' : 'Voltar'}
            </Button>
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="secondary" loading={savingDraft} onClick={handleSaveDraft}>
                Salvar rascunho
              </Button>
              {step < STEPS.length - 1 ? (
                <Button key={`continue-${step}`} type="button" onClick={goNext}>
                  Continuar
                </Button>
              ) : (
                <Button
                  key="create-order"
                  type="button"
                  loading={saving}
                  disabled={malharias.length === 0 || teams.length === 0 || blockCreate}
                  onClick={() => void handleSubmit()}
                >
                  Criar pedido
                </Button>
              )}
            </div>
          </div>
        </div>

        <div className="space-y-4">
          {calculation && selectedService ? (
            <PriceBreakdown
              calculation={calculation}
              serviceName={selectedService.nome}
              quantidade={quantidade}
              camisetasQty={effectiveShirtsQty}
              calcoesQty={effectiveShortsQty}
              moldesAdicionaisQty={moldesAdicionaisQty}
              calcoesOnly={tipoPedido === 'calcoes'}
            />
          ) : (
            <div className="rounded-2xl border border-dashed border-ink-200 bg-white p-5 text-sm text-ink-500">
              O cálculo aparece conforme você preenche serviço e quantidade.
            </div>
          )}
          {override ? (
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
              Usando tabela de preços personalizada desta malharia.
            </div>
          ) : null}
        </div>
      </form>
    </div>
  );
}
