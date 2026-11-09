import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  ClipboardCheck,
  Copy,
  MessageSquarePlus,
  Pencil,
  RefreshCcw,
  Trash2,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  Input,
  Modal,
  PageHeader,
  Select,
  Textarea,
  useToast,
} from '@/components/ui';
import { ChecklistPanel, getPendingRequiredChecklist } from '@/features/orders/ChecklistPanel';
import { FilesPanel } from '@/features/orders/FilesPanel';
import { OrderExtrasPanel } from '@/features/orders/OrderExtrasPanel';
import { OrderOriginalPicker } from '@/features/orders/OrderOriginalPicker';
import { PlayersPanel } from '@/features/orders/PlayersPanel';
import { PriceBreakdown } from '@/features/orders/PriceBreakdown';
import { TimePanel } from '@/features/orders/TimePanel';
import {
  useMalharias,
  useOrderHistory,
  useOrderRevisions,
  usePlayerPieces,
  useServiceTypes,
  useSettings,
  useTeams,
} from '@/hooks';
import { repositories } from '@/repositories';
import {
  buildPricingAdjustments,
  buildReposicaoSuggestions,
  calculateOrderPriceForClient,
  canCreateReplacement,
  duplicateOrder,
  summarizeSizes,
  findDuplicateNumbers,
  updateOrderFields,
  type OrderEditableFields,
} from '@/services';
import {
  ORDER_STATUS_LABELS,
  PAYMENT_STATUS_LABELS,
  PRIORITY_LABELS,
  type Malharia,
  type Order,
  type OrderExtraLine,
  type OrderRevision,
  type OrderStatus,
  type PaymentStatus,
  type MalhariaPriceOverride,
  type Priority,
  type ServiceType,
  type Team,
} from '@/types';
import { formatCurrency, formatDate, formatDateTime } from '@/utils';
import { paymentTone, priorityTone, statusTone } from '@/utils/status';

const STATUS_OPTIONS = Object.entries(ORDER_STATUS_LABELS).map(([value, label]) => ({
  value,
  label,
}));

const PAYMENT_OPTIONS = Object.entries(PAYMENT_STATUS_LABELS).map(([value, label]) => ({
  value,
  label,
}));

const PRIORITY_OPTIONS = Object.entries(PRIORITY_LABELS).map(([value, label]) => ({
  value,
  label,
}));

type EditDraft = {
  malhariaId: string;
  timeId: string;
  nomeProjeto: string;
  descricao: string;
  dataPedido: string;
  prazo: string;
  quantidade: number;
  camisetasQty: number;
  calcoesQty: number;
  moldesAdicionaisQty: number;
  moldesAdicionaisDescricao: string;
  calcoesOnly: boolean;
  tipoPedido: 'camisetas' | 'combo' | 'calcoes';
  tipoServicoId: string;
  prioridade: Priority;
  observacoes: string;
  pedidoOriginalId?: string;
};

function orderToEditDraft(order: Order): EditDraft {
  return {
    malhariaId: order.malhariaId,
    timeId: order.timeId,
    nomeProjeto: order.nomeProjeto,
    descricao: order.descricao ?? '',
    dataPedido: order.dataPedido,
    prazo: order.prazo ?? '',
    quantidade: order.quantidade,
    camisetasQty: order.camisetasQty ?? order.quantidade,
    calcoesQty: order.calcoesQty ?? 0,
    moldesAdicionaisQty: order.moldesAdicionaisQty ?? 0,
    moldesAdicionaisDescricao: order.moldesAdicionaisDescricao ?? '',
    calcoesOnly: Boolean(order.calcoesOnly),
    tipoPedido: order.calcoesOnly
      ? 'calcoes'
      : (order.calcoesQty ?? 0) > 0
        ? 'combo'
        : 'camisetas',
    tipoServicoId: order.tipoServicoId,
    prioridade: order.prioridade,
    observacoes: order.observacoes ?? '',
    pedidoOriginalId: order.pedidoOriginalId,
  };
}

function summarizeOrderEdits(
  before: Order,
  after: OrderEditableFields,
  maps: {
    malharia: Record<string, string>;
    team: Record<string, string>;
    service: Record<string, string>;
    orderCode: Record<string, string>;
  },
): string {
  const parts: string[] = [];
  if (before.nomeProjeto !== after.nomeProjeto.trim()) {
    parts.push(`projeto → ${after.nomeProjeto.trim()}`);
  }
  if (before.malhariaId !== after.malhariaId) {
    parts.push(`malharia → ${maps.malharia[after.malhariaId] ?? after.malhariaId}`);
  }
  if (before.timeId !== after.timeId) {
    parts.push(`time → ${maps.team[after.timeId] ?? after.timeId}`);
  }
  if (before.tipoServicoId !== after.tipoServicoId) {
    parts.push(`serviço → ${maps.service[after.tipoServicoId] ?? after.tipoServicoId}`);
  }
  if (before.quantidade !== after.quantidade) {
    parts.push(`qtd → ${after.quantidade}`);
  }
  const prevShirts = before.camisetasQty ?? before.quantidade;
  const nextShirts = after.camisetasQty ?? after.quantidade;
  const prevShorts = before.calcoesQty ?? 0;
  const nextShorts = after.calcoesQty ?? 0;
  if (prevShirts !== nextShirts || prevShorts !== nextShorts) {
    parts.push(`quantidades → ${nextShirts} cam. / ${nextShorts} calções`);
  }
  if (before.dataPedido !== after.dataPedido) {
    parts.push(`data → ${after.dataPedido}`);
  }
  if ((before.prazo ?? '') !== (after.prazo ?? '')) {
    parts.push(`prazo → ${after.prazo || '—'}`);
  }
  if (before.prioridade !== after.prioridade) {
    parts.push(`prioridade → ${PRIORITY_LABELS[after.prioridade]}`);
  }
  if ((before.descricao ?? '') !== (after.descricao ?? '').trim()) {
    parts.push('descrição atualizada');
  }
  if ((before.observacoes ?? '') !== (after.observacoes ?? '').trim()) {
    parts.push('observações atualizadas');
  }
  const prevOriginal = before.pedidoOriginalId;
  const nextOriginal = after.pedidoOriginalId;
  if (prevOriginal !== nextOriginal) {
    if (!nextOriginal) {
      parts.push('vínculo de reposição removido');
    } else if (!prevOriginal) {
      parts.push(
        `vínculo de reposição: ${maps.orderCode[nextOriginal] ?? nextOriginal}`,
      );
    } else {
      parts.push(
        `vínculo de reposição: ${maps.orderCode[prevOriginal] ?? prevOriginal} → ${maps.orderCode[nextOriginal] ?? nextOriginal}`,
      );
    }
  }
  return parts.length ? `Pedido atualizado: ${parts.join('; ')}.` : 'Pedido atualizado.';
}

export function OrderDetailPage() {
  const { orderId } = useParams<{ orderId: string }>();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const toast = useToast();
  const { settings } = useSettings();
  const { items: allMalharias } = useMalharias();
  const { items: allTeams } = useTeams();
  const { items: allServices } = useServiceTypes(true);
  const {
    items: pieces,
    loading: piecesLoading,
    create: createPiece,
    update: updatePiece,
    remove: removePiece,
    replaceAll,
  } = usePlayerPieces(orderId);
  const { items: history, loading: historyLoading, add: addHistory, refresh: refreshHistory } =
    useOrderHistory(orderId);
  const {
    items: revisions,
    loading: revisionsLoading,
    create: createRevision,
    update: updateRevision,
    remove: removeRevision,
  } = useOrderRevisions(orderId);

  const [order, setOrder] = useState<Order | null>(null);
  const [malharia, setMalharia] = useState<Malharia | null>(null);
  const [team, setTeam] = useState<Team | null>(null);
  const [service, setService] = useState<ServiceType | null>(null);
  const [usedOverride, setUsedOverride] = useState(false);
  const [loading, setLoading] = useState(true);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [comment, setComment] = useState('');
  const [savingMeta, setSavingMeta] = useState(false);
  const [conferenceOpen, setConferenceOpen] = useState(false);
  const [originalCode, setOriginalCode] = useState<string | null>(null);
  const [orderExtras, setOrderExtras] = useState<OrderExtraLine[]>([]);
  const [priceOverride, setPriceOverride] = useState<MalhariaPriceOverride | null>(null);
  const [revisionModalOpen, setRevisionModalOpen] = useState(false);
  const [revisionEditing, setRevisionEditing] = useState<OrderRevision | null>(null);
  const [revisionDescription, setRevisionDescription] = useState('');
  const [savingRevision, setSavingRevision] = useState(false);
  const [revisionToDelete, setRevisionToDelete] = useState<OrderRevision | null>(null);
  const [deletingRevision, setDeletingRevision] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editDraft, setEditDraft] = useState<EditDraft | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);

  const reloadOrder = async () => {
    if (!orderId) return;
    const found = await repositories.orders.getById(orderId);
    if (!found) {
      setOrder(null);
      return;
    }
    const [m, t, s, override, extras] = await Promise.all([
      repositories.malharias.getById(found.malhariaId),
      repositories.teams.getById(found.timeId),
      repositories.serviceTypes.getById(found.tipoServicoId),
      repositories.malhariaPrices.getOverride(found.malhariaId, found.tipoServicoId),
      repositories.orderExtras.getByOrder(found.id),
    ]);
    setOrder(found);
    setMalharia(m ?? null);
    setTeam(t ?? null);
    setService(s ?? null);
    setPriceOverride(override ?? null);
    setUsedOverride(Boolean(override));
    setOrderExtras(extras);
    if (found.pedidoOriginalId) {
      const original = await repositories.orders.getById(found.pedidoOriginalId);
      setOriginalCode(original?.codigoPedido ?? null);
    } else {
      setOriginalCode(null);
    }
  };

  useEffect(() => {
    if (!orderId) return;
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      try {
        await reloadOrder();
        if (orderId) await repositories.orderChecklist.ensureForOrder(orderId);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderId]);

  const wantsEdit = searchParams.get('edit') === '1';

  useEffect(() => {
    if (!wantsEdit) {
      setEditing(false);
      setEditDraft(null);
      return;
    }
    if (!order) return;
    setEditing(true);
    setEditDraft((current) => current ?? orderToEditDraft(order));
    // Only re-bootstrap when order id or ?edit= changes — not on every order reload.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- intentional: order content updates must not reopen the form
  }, [order?.id, wantsEdit]);

  const pieceSummary = useMemo(() => summarizeSizes(pieces), [pieces]);
  const duplicates = useMemo(() => findDuplicateNumbers(pieces), [pieces]);

  const editTeams = useMemo(() => {
    if (!editDraft?.malhariaId) return allTeams;
    return allTeams.filter((t) => t.malhariaId === editDraft.malhariaId);
  }, [allTeams, editDraft?.malhariaId]);

  const catalogMaps = useMemo(
    () => ({
      malharia: Object.fromEntries(allMalharias.map((m) => [m.id, m.nome])),
      team: Object.fromEntries(allTeams.map((t) => [t.id, t.nome])),
      service: Object.fromEntries(allServices.map((s) => [s.id, s.nome])),
      orderCode: {
        ...(order?.pedidoOriginalId && originalCode
          ? { [order.pedidoOriginalId]: originalCode }
          : {}),
        ...(editDraft?.pedidoOriginalId
          ? {
              [editDraft.pedidoOriginalId]:
                (editDraft.pedidoOriginalId === order?.pedidoOriginalId
                  ? originalCode
                  : undefined) ?? editDraft.pedidoOriginalId,
            }
          : {}),
      } as Record<string, string>,
    }),
    [allMalharias, allTeams, allServices, order?.pedidoOriginalId, originalCode, editDraft?.pedidoOriginalId],
  );

  const exitEditMode = () => {
    setEditing(false);
    setEditDraft(null);
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.delete('edit');
        return next;
      },
      { replace: true },
    );
  };

  const openEdit = () => {
    if (!order) return;
    setEditDraft(orderToEditDraft(order));
    setEditing(true);
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.set('edit', '1');
        return next;
      },
      { replace: true },
    );
  };

  const closeEdit = () => {
    if (savingEdit) return;
    exitEditMode();
  };

  const handleSaveEdit = async () => {
    if (!order || !editDraft) return;
    setSavingEdit(true);
    try {
      const fields: OrderEditableFields = {
        malhariaId: editDraft.malhariaId,
        timeId: editDraft.timeId,
        nomeProjeto: editDraft.nomeProjeto,
        descricao: editDraft.descricao,
        dataPedido: editDraft.dataPedido,
        prazo: editDraft.prazo || undefined,
        quantidade: editDraft.camisetasQty,
        camisetasQty: editDraft.camisetasQty,
        calcoesQty: editDraft.calcoesQty,
        moldesAdicionaisQty: editDraft.moldesAdicionaisQty,
        moldesAdicionaisDescricao: editDraft.moldesAdicionaisDescricao,
        calcoesOnly: editDraft.calcoesOnly,
        tipoServicoId: editDraft.tipoServicoId,
        prioridade: editDraft.prioridade,
        observacoes: editDraft.observacoes,
        pedidoOriginalId: editDraft.pedidoOriginalId,
      };
      let summaryMaps = catalogMaps;
      if (fields.pedidoOriginalId) {
        const linked = await repositories.orders.getById(fields.pedidoOriginalId);
        if (linked) {
          summaryMaps = {
            ...catalogMaps,
            orderCode: { ...catalogMaps.orderCode, [linked.id]: linked.codigoPedido },
          };
        }
      }
      const summary = summarizeOrderEdits(order, fields, summaryMaps);
      await updateOrderFields(order, fields);
      await logHistory('updated', summary);
      exitEditMode();
      await reloadOrder();
      toast.success('Pedido atualizado');
    } catch (error) {
      toast.error('Erro ao atualizar pedido', error instanceof Error ? error.message : undefined);
    } finally {
      setSavingEdit(false);
    }
  };

  const logHistory = async (
    tipo: Parameters<typeof addHistory>[0]['tipo'],
    mensagem: string,
    de?: string,
    para?: string,
  ) => {
    await addHistory({ tipo, mensagem, de, para });
    await refreshHistory();
  };

  const handleStatusChange = async (status: OrderStatus) => {
    if (!order || status === order.status) return;

    if (status === 'pronto_para_producao') {
      const pending = await getPendingRequiredChecklist(order.id);
      if (pending.length > 0) {
        toast.error(
          'Checklist incompleto',
          `Pendências obrigatórias: ${pending.map((p) => p.label).join(', ')}`,
        );
      }
    }

    setSavingMeta(true);
    try {
      const previous = order.status;
      const updated = await repositories.orders.update(order.id, { status });
      setOrder(updated);
      await logHistory(
        'status_changed',
        `Status alterado: ${ORDER_STATUS_LABELS[previous]} → ${ORDER_STATUS_LABELS[status]}.`,
        previous,
        status,
      );
      toast.success('Status atualizado');
    } catch (error) {
      toast.error('Erro ao atualizar status', error instanceof Error ? error.message : undefined);
    } finally {
      setSavingMeta(false);
    }
  };

  const handlePaymentChange = async (situacaoPagamento: PaymentStatus) => {
    if (!order || situacaoPagamento === order.situacaoPagamento) return;
    setSavingMeta(true);
    try {
      const previous = order.situacaoPagamento;
      const payload: Partial<Order> = { situacaoPagamento };
      if (situacaoPagamento === 'pago') {
        payload.valorPago = order.valorFinal;
        payload.dataPagamento = new Date().toISOString().slice(0, 10);
      }
      const updated = await repositories.orders.update(order.id, payload);
      setOrder(updated);
      await logHistory(
        'payment_changed',
        `Pagamento: ${PAYMENT_STATUS_LABELS[previous]} → ${PAYMENT_STATUS_LABELS[situacaoPagamento]}.`,
        previous,
        situacaoPagamento,
      );
      toast.success('Pagamento atualizado');
    } catch (error) {
      toast.error('Erro ao atualizar pagamento', error instanceof Error ? error.message : undefined);
    } finally {
      setSavingMeta(false);
    }
  };

  const handleComment = async () => {
    if (!comment.trim()) return;
    try {
      await logHistory('comment', comment.trim());
      setComment('');
      toast.success('Comentário registrado');
    } catch (error) {
      toast.error('Erro ao comentar', error instanceof Error ? error.message : undefined);
    }
  };

  const openCreateRevision = () => {
    setRevisionEditing(null);
    setRevisionDescription('');
    setRevisionModalOpen(true);
  };

  const openEditRevision = (revision: OrderRevision) => {
    setRevisionEditing(revision);
    setRevisionDescription(revision.descricao);
    setRevisionModalOpen(true);
  };

  const closeRevisionModal = () => {
    if (savingRevision) return;
    setRevisionModalOpen(false);
    setRevisionEditing(null);
    setRevisionDescription('');
  };

  const handleSaveRevision = async () => {
    if (!order) return;
    const descricao = revisionDescription.trim();
    if (!descricao) {
      toast.error('Informe a descrição da revisão');
      return;
    }
    setSavingRevision(true);
    try {
      if (revisionEditing) {
        await updateRevision(revisionEditing.id, descricao);
        await logHistory('revision_updated', `Revisão atualizada: ${descricao}`);
        toast.success('Revisão atualizada');
      } else {
        await createRevision({ descricao });
        const refreshed = await repositories.orders.getById(order.id);
        if (refreshed) setOrder(refreshed);
        await logHistory('revision_registered', `Revisão registrada: ${descricao}`);
        toast.success('Revisão registrada');
      }
      setRevisionModalOpen(false);
      setRevisionEditing(null);
      setRevisionDescription('');
    } catch (error) {
      toast.error('Erro ao salvar revisão', error instanceof Error ? error.message : undefined);
    } finally {
      setSavingRevision(false);
    }
  };

  const handleDeleteRevision = async () => {
    if (!order || !revisionToDelete) return;
    setDeletingRevision(true);
    try {
      const label = revisionToDelete.descricao;
      await removeRevision(revisionToDelete.id);
      const refreshed = await repositories.orders.getById(order.id);
      if (refreshed) setOrder(refreshed);
      await logHistory('revision_removed', `Revisão removida: ${label}`);
      toast.success('Revisão removida');
      setRevisionToDelete(null);
    } catch (error) {
      toast.error('Erro ao remover revisão', error instanceof Error ? error.message : undefined);
    } finally {
      setDeletingRevision(false);
    }
  };

  const handleDuplicate = async (asReposicao: boolean) => {
    if (!order) return;
    try {
      const created = await duplicateOrder(order, {
        asReposicao,
        copyPlayers: false,
      });
      toast.success(asReposicao ? 'Reposição criada' : 'Pedido duplicado', created.codigoPedido);
      navigate(`/orders/${created.id}`);
    } catch (error) {
      toast.error('Erro ao criar pedido', error instanceof Error ? error.message : undefined);
    }
  };

  const handleDelete = async () => {
    if (!order) return;
    setDeleting(true);
    try {
      await repositories.orders.remove(order.id);
      toast.success('Pedido excluído');
      navigate('/orders');
    } catch (error) {
      toast.error('Erro ao excluir', error instanceof Error ? error.message : undefined);
    } finally {
      setDeleting(false);
    }
  };

  if (loading) {
    return (
      <Card>
        <p className="text-sm text-ink-500">Carregando pedido...</p>
      </Card>
    );
  }

  if (!order) {
    return (
      <div>
        <PageHeader title="Pedido não encontrado" />
        <Button variant="outline" leftIcon={<ArrowLeft className="h-4 w-4" />} onClick={() => navigate('/orders')}>
          Voltar para pedidos
        </Button>
      </div>
    );
  }

  const pricingAdjustments = buildPricingAdjustments({
    quantidade: order.quantidade,
    camisetasQty: order.camisetasQty ?? order.quantidade,
    calcoesQty: order.calcoesQty ?? 0,
    moldesAdicionaisQty: order.moldesAdicionaisQty ?? 0,
    calcoesOnly: Boolean(order.calcoesOnly),
    isReposicao: Boolean(order.isReposicao || service?.slug === 'reposicao'),
  });

  const calculation = service
    ? calculateOrderPriceForClient(service, order.quantidade, priceOverride, {
        ...pricingAdjustments,
        descontoValor: order.descontoValor,
        descontoPercent: order.descontoPercent,
        acrescimos: order.acrescimos,
        valorManual: order.motivoAjuste ? order.valorFinal : null,
        extras: orderExtras.map((item) => ({
          label: `${item.nome} × ${item.quantidade}`,
          amount: item.valorUnitario * item.quantidade,
        })),
      })
    : null;

  const usedRevisions = revisions.length;
  const editOrderType = editDraft?.tipoPedido ?? 'camisetas';

  return (
    <div>
      <PageHeader
        title={order.codigoPedido}
        description={order.nomeProjeto}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" leftIcon={<ArrowLeft className="h-4 w-4" />} onClick={() => navigate('/orders')}>
              Voltar
            </Button>
            {!editing ? (
              <Button
                variant="outline"
                leftIcon={<Pencil className="h-4 w-4" />}
                onClick={openEdit}
              >
                Editar
              </Button>
            ) : null}
            <Button
              variant="outline"
              leftIcon={<ClipboardCheck className="h-4 w-4" />}
              onClick={() => setConferenceOpen(true)}
            >
              Conferência final
            </Button>
            <Button variant="outline" leftIcon={<Copy className="h-4 w-4" />} onClick={() => void handleDuplicate(false)}>
              Duplicar
            </Button>
            {canCreateReplacement(order) ? (
              <Button
                variant="outline"
                leftIcon={<RefreshCcw className="h-4 w-4" />}
                onClick={() => void handleDuplicate(true)}
              >
                Nova reposição
              </Button>
            ) : (
              <span className="self-center text-xs text-ink-500">
                Reposição disponível após a entrega
              </span>
            )}
            <Button variant="danger" leftIcon={<Trash2 className="h-4 w-4" />} onClick={() => setConfirmDelete(true)}>
              Excluir
            </Button>
          </div>
        }
      />

      {originalCode ? (
        <div className="mb-4 rounded-xl border border-brand-200 bg-brand-50 px-4 py-3 text-sm text-brand-900">
          Reposição / derivado do pedido{' '}
          <Link className="font-semibold underline" to={`/orders/${order.pedidoOriginalId}`}>
            {originalCode}
          </Link>
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[1.35fr_0.9fr]">
        <div className="space-y-4">
          <Card>
            <div className="flex flex-wrap gap-2">
              <Badge tone={statusTone(order.status)}>{ORDER_STATUS_LABELS[order.status]}</Badge>
              <Badge tone={paymentTone(order.situacaoPagamento)}>
                {PAYMENT_STATUS_LABELS[order.situacaoPagamento]}
              </Badge>
              <Badge tone={priorityTone(order.prioridade)}>
                {PRIORITY_LABELS[order.prioridade]}
              </Badge>
              <Badge tone="brand">
                {usedRevisions === 1 ? '1 revisão' : `${usedRevisions} revisões`}
              </Badge>
              {usedOverride ? <Badge tone="warning">Preço da malharia</Badge> : null}
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <Select
                label="Status"
                value={order.status}
                options={STATUS_OPTIONS}
                disabled={savingMeta}
                onChange={(e) => void handleStatusChange(e.target.value as OrderStatus)}
              />
              <Select
                label="Pagamento"
                value={order.situacaoPagamento}
                options={PAYMENT_OPTIONS}
                disabled={savingMeta}
                onChange={(e) => void handlePaymentChange(e.target.value as PaymentStatus)}
              />
            </div>

            <div className="mt-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs tracking-wide text-ink-400 uppercase">Revisões</p>
                <Button size="sm" variant="outline" onClick={openCreateRevision}>
                  Registrar revisão
                </Button>
              </div>
              {revisionsLoading ? (
                <p className="text-sm text-ink-500">Carregando revisões…</p>
              ) : revisions.length === 0 ? (
                <p className="text-sm text-ink-500">Nenhuma revisão registrada.</p>
              ) : (
                <ul className="divide-y divide-ink-100 rounded-xl border border-ink-100">
                  {revisions.map((revision) => (
                    <li
                      key={revision.id}
                      className="flex items-start justify-between gap-3 px-3 py-2.5"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="text-sm whitespace-pre-wrap text-ink-800">
                          {revision.descricao}
                        </p>
                        <p className="mt-0.5 text-xs text-ink-400">
                          {formatDateTime(revision.dataCriacao)}
                          {revision.dataAtualizacao !== revision.dataCriacao
                            ? ` · editada ${formatDateTime(revision.dataAtualizacao)}`
                            : null}
                        </p>
                      </div>
                      <div className="flex shrink-0 gap-1">
                        <Button
                          size="sm"
                          variant="ghost"
                          aria-label="Editar revisão"
                          onClick={() => openEditRevision(revision)}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          aria-label="Remover revisão"
                          onClick={() => setRevisionToDelete(revision)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {editing && editDraft ? (
              <div className="mt-5 space-y-4 border-t border-ink-100 pt-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  <OrderOriginalPicker
                    valueId={editDraft.pedidoOriginalId}
                    excludeId={order.id}
                    disabled={savingEdit}
                    onSelect={(original) => {
                      if (!original) {
                        setEditDraft((prev) =>
                          prev ? { ...prev, pedidoOriginalId: undefined } : prev,
                        );
                        return;
                      }
                      const suggestions = buildReposicaoSuggestions(original, allServices);
                      setEditDraft((prev) =>
                        prev
                          ? {
                              ...prev,
                              pedidoOriginalId: original.id,
                              nomeProjeto: suggestions.nomeProjeto,
                              descricao: suggestions.descricao,
                              quantidade: suggestions.quantidade,
                              tipoServicoId: suggestions.tipoServicoId ?? prev.tipoServicoId,
                            }
                          : prev,
                      );
                    }}
                  />
                  <Select
                    label="Malharia *"
                    value={editDraft.malhariaId}
                    options={allMalharias.map((m) => ({ value: m.id, label: m.nome }))}
                    disabled={savingEdit}
                    onChange={(e) => {
                      const malhariaId = e.target.value;
                      setEditDraft((prev) => {
                        if (!prev) return prev;
                        const stillValid = allTeams.some(
                          (t) => t.id === prev.timeId && t.malhariaId === malhariaId,
                        );
                        return {
                          ...prev,
                          malhariaId,
                          timeId: stillValid ? prev.timeId : '',
                        };
                      });
                    }}
                  />
                  <Select
                    label="Time *"
                    value={editDraft.timeId}
                    options={editTeams.map((t) => ({ value: t.id, label: t.nome }))}
                    disabled={savingEdit || !editDraft.malhariaId || editTeams.length === 0}
                    onChange={(e) =>
                      setEditDraft((prev) => (prev ? { ...prev, timeId: e.target.value } : prev))
                    }
                  />
                  <div className="sm:col-span-2">
                    <Input
                      label="Nome do projeto *"
                      value={editDraft.nomeProjeto}
                      disabled={savingEdit}
                      onChange={(e) =>
                        setEditDraft((prev) =>
                          prev ? { ...prev, nomeProjeto: e.target.value } : prev,
                        )
                      }
                    />
                  </div>
                  <Select
                    label="Serviço *"
                    value={editDraft.tipoServicoId}
                    options={allServices.map((s) => ({ value: s.id, label: s.nome }))}
                    disabled={savingEdit}
                    onChange={(e) =>
                      setEditDraft((prev) =>
                        prev ? { ...prev, tipoServicoId: e.target.value } : prev,
                      )
                    }
                  />
                  <Select
                    label="Formato do pedido"
                    value={editOrderType}
                    options={[
                      { value: 'camisetas', label: 'Somente camisetas' },
                      { value: 'combo', label: 'Camisetas + calções' },
                      { value: 'calcoes', label: 'Somente calções' },
                    ]}
                    disabled={savingEdit}
                    onChange={(e) => {
                      const nextType = e.target.value as 'camisetas' | 'combo' | 'calcoes';
                      setEditDraft((prev) => {
                        if (!prev) return prev;
                        if (nextType === 'camisetas') {
                          const camisetasQty = Math.max(0, prev.camisetasQty || prev.quantidade || 0);
                          return { ...prev, tipoPedido: nextType, calcoesQty: 0, calcoesOnly: false, camisetasQty, quantidade: camisetasQty };
                        }
                        if (nextType === 'calcoes') {
                          return { ...prev, tipoPedido: nextType, camisetasQty: 0, calcoesOnly: true, quantidade: 0 };
                        }
                        const camisetasQty = Math.max(0, prev.camisetasQty || prev.quantidade || 0);
                        return { ...prev, tipoPedido: nextType, calcoesOnly: false, camisetasQty, quantidade: camisetasQty };
                      });
                    }}
                  />
                  {editOrderType !== 'calcoes' ? (
                    <Input
                      label="Camisetas"
                      type="number"
                      min={0}
                      value={editDraft.camisetasQty}
                      disabled={savingEdit}
                      onChange={(e) =>
                        setEditDraft((prev) => {
                          if (!prev) return prev;
                          const nextValue = Math.max(0, Number(e.target.value) || 0);
                          return {
                            ...prev,
                            camisetasQty: nextValue,
                            quantidade: nextValue,
                          };
                        })
                      }
                    />
                  ) : null}
                  {editOrderType !== 'camisetas' ? (
                    <Input
                      label="Calções"
                      type="number"
                      min={0}
                      value={editDraft.calcoesQty}
                      disabled={savingEdit}
                      onChange={(e) =>
                        setEditDraft((prev) => {
                          if (!prev) return prev;
                          return {
                            ...prev,
                            calcoesQty: Math.max(0, Number(e.target.value) || 0),
                          };
                        })
                      }
                    />
                  ) : null}
                  <Input
                    label="Modelagens adicionais"
                    type="number"
                    min={0}
                    value={editDraft.moldesAdicionaisQty}
                    disabled={savingEdit}
                    onChange={(e) =>
                      setEditDraft((prev) =>
                        prev
                          ? { ...prev, moldesAdicionaisQty: Math.max(0, Number(e.target.value) || 0) }
                          : prev,
                      )
                    }
                  />
                  <Input
                    label="Descrição das modelagens adicionais (opcional)"
                    value={editDraft.moldesAdicionaisDescricao}
                    disabled={savingEdit}
                    onChange={(e) =>
                      setEditDraft((prev) =>
                        prev ? { ...prev, moldesAdicionaisDescricao: e.target.value } : prev,
                      )
                    }
                  />
                  <Input
                    label="Data do pedido *"
                    type="date"
                    value={editDraft.dataPedido}
                    disabled={savingEdit}
                    onChange={(e) =>
                      setEditDraft((prev) =>
                        prev ? { ...prev, dataPedido: e.target.value } : prev,
                      )
                    }
                  />
                  <Input
                    label="Prazo"
                    type="date"
                    value={editDraft.prazo}
                    disabled={savingEdit}
                    onChange={(e) =>
                      setEditDraft((prev) => (prev ? { ...prev, prazo: e.target.value } : prev))
                    }
                  />
                  <Select
                    label="Prioridade"
                    value={editDraft.prioridade}
                    options={PRIORITY_OPTIONS}
                    disabled={savingEdit}
                    onChange={(e) =>
                      setEditDraft((prev) =>
                        prev ? { ...prev, prioridade: e.target.value as Priority } : prev,
                      )
                    }
                  />
                  <div className="sm:col-span-2">
                    <Textarea
                      label="Descrição"
                      rows={3}
                      value={editDraft.descricao}
                      disabled={savingEdit}
                      onChange={(e) =>
                        setEditDraft((prev) =>
                          prev ? { ...prev, descricao: e.target.value } : prev,
                        )
                      }
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <Textarea
                      label="Observações"
                      rows={2}
                      value={editDraft.observacoes}
                      disabled={savingEdit}
                      onChange={(e) =>
                        setEditDraft((prev) =>
                          prev ? { ...prev, observacoes: e.target.value } : prev,
                        )
                      }
                    />
                  </div>
                </div>
                <div className="flex flex-wrap justify-end gap-2">
                  <Button variant="ghost" disabled={savingEdit} onClick={closeEdit}>
                    Cancelar
                  </Button>
                  <Button
                    disabled={savingEdit}
                    loading={savingEdit}
                    onClick={() => void handleSaveEdit()}
                  >
                    Salvar alterações
                  </Button>
                </div>
              </div>
            ) : (
              <>
                <dl className="mt-5 grid gap-4 sm:grid-cols-2">
                  <div>
                    <dt className="text-xs tracking-wide text-ink-400 uppercase">Malharia</dt>
                    <dd className="mt-1 text-sm font-medium text-ink-900">
                      {malharia?.nome ?? '—'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs tracking-wide text-ink-400 uppercase">Time</dt>
                    <dd className="mt-1 text-sm font-medium text-ink-900">
                      {team ? (
                        <Link className="text-brand-700 hover:underline" to={`/teams/${team.id}`}>
                          {team.nome}
                        </Link>
                      ) : (
                        '—'
                      )}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs tracking-wide text-ink-400 uppercase">Serviço</dt>
                    <dd className="mt-1 text-sm font-medium text-ink-900">
                      {service?.nome ?? '—'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs tracking-wide text-ink-400 uppercase">Quantidade</dt>
                    <dd className="mt-1 text-sm font-medium text-ink-900">
                      {order.calcoesOnly
                        ? `${order.calcoesQty ?? 0} calções`
                        : `${order.camisetasQty ?? order.quantidade} camisetas${(order.calcoesQty ?? 0) > 0 ? ` + ${(order.calcoesQty ?? 0)} calções` : ''}`}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs tracking-wide text-ink-400 uppercase">Data do pedido</dt>
                    <dd className="mt-1 text-sm font-medium text-ink-900">
                      {formatDate(order.dataPedido)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs tracking-wide text-ink-400 uppercase">Prazo</dt>
                    <dd className="mt-1 text-sm font-medium text-ink-900">
                      {formatDate(order.prazo)}
                    </dd>
                  </div>
                </dl>

                {order.descricao ? (
                  <div className="mt-5 border-t border-ink-100 pt-4">
                    <p className="text-xs tracking-wide text-ink-400 uppercase">Descrição</p>
                    <p className="mt-1 text-sm text-ink-700">{order.descricao}</p>
                  </div>
                ) : null}
              </>
            )}
          </Card>

          <Card>
            <PlayersPanel
              pedidoId={order.id}
              orderCode={order.codigoPedido}
              teamName={team?.nome ?? 'Time'}
              orderQty={order.quantidade}
              sizes={settings?.sizes ?? ['PP', 'P', 'M', 'G', 'GG', 'XG', 'XGG']}
              pieces={pieces}
              loading={piecesLoading}
              onCreate={async (input) => {
                await createPiece({ ...input, pedidoId: order.id });
              }}
              onUpdate={async (id, input) => {
                await updatePiece(id, input);
              }}
              onRemove={async (id) => {
                await removePiece(id);
              }}
              onReplace={async (list) => {
                await replaceAll(list);
              }}
              onChanged={() => {
                void logHistory('players_updated', 'Lista de jogadores/peças atualizada.');
              }}
            />
          </Card>

          <Card>
            <FilesPanel
              pedidoId={order.id}
              onChanged={(message) => {
                void logHistory('file_added', message);
              }}
            />
          </Card>

          <Card>
            <ChecklistPanel
              pedidoId={order.id}
              onChanged={() => {
                void logHistory('checklist_updated', 'Checklist atualizado.');
              }}
            />
          </Card>

          <Card>
            <OrderExtrasPanel
              order={order}
              onUpdated={(updated) => {
                setOrder(updated);
                void repositories.orderExtras.getByOrder(updated.id).then(setOrderExtras);
              }}
              onHistory={(message) => {
                void logHistory('updated', message);
              }}
            />
          </Card>

          <Card>
            <h3 className="text-base font-semibold text-ink-900">Histórico</h3>
            <div className="mt-3 space-y-2">
              <Textarea
                label="Novo comentário"
                value={comment}
                onChange={(e) => setComment(e.target.value)}
              />
              <div className="flex justify-end">
                <Button
                  size="sm"
                  leftIcon={<MessageSquarePlus className="h-4 w-4" />}
                  onClick={() => void handleComment()}
                  disabled={!comment.trim()}
                >
                  Registrar
                </Button>
              </div>
            </div>
            <div className="mt-5 space-y-3 border-t border-ink-100 pt-4">
              {historyLoading ? (
                <p className="text-sm text-ink-500">Carregando histórico...</p>
              ) : history.length === 0 ? (
                <p className="text-sm text-ink-500">Nenhum evento registrado.</p>
              ) : (
                history.map((event) => (
                  <div key={event.id} className="relative border-l-2 border-brand-200 pl-4">
                    <p className="text-xs text-ink-400">{formatDateTime(event.data)}</p>
                    <p className="text-sm text-ink-800">{event.mensagem}</p>
                  </div>
                ))
              )}
            </div>
          </Card>
        </div>

        <div className="space-y-4">
          {calculation && service ? (
            <PriceBreakdown
              calculation={{
                ...calculation,
                lines: order.linhasPreco ?? [
                  { label: 'Valor calculado registrado', amount: order.valorCalculado },
                ],
                valorFinal: order.valorFinal,
                valorCalculado: order.valorCalculado,
              }}
              serviceName={service.nome}
              quantidade={order.quantidade}
              camisetasQty={order.camisetasQty ?? order.quantidade}
              calcoesQty={order.calcoesQty ?? 0}
              moldesAdicionaisQty={order.moldesAdicionaisQty ?? 0}
              calcoesOnly={Boolean(order.calcoesOnly)}
            />
          ) : null}

          <Card>
            <p className="text-xs tracking-wide text-ink-400 uppercase">Financeiro</p>
            <div className="mt-3 space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-ink-500">Final</span>
                <span className="font-semibold">{formatCurrency(order.valorFinal)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-ink-500">Pago</span>
                <span>{formatCurrency(order.valorPago)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-ink-500">Saldo</span>
                <span>{formatCurrency(Math.max(0, order.valorFinal - order.valorPago))}</span>
              </div>
            </div>
          </Card>

          <Card>
            <TimePanel
              pedidoId={order.id}
              valorFinal={order.valorFinal}
              onChanged={(message) => {
                void logHistory('time_session', message);
              }}
            />
          </Card>
        </div>
      </div>

      <Modal
        open={conferenceOpen}
        title="Conferência final"
        description="Resumo antes de finalizar o pedido."
        onClose={() => setConferenceOpen(false)}
        size="lg"
        footer={
          <div className="flex justify-end">
            <Button onClick={() => setConferenceOpen(false)}>Fechar</Button>
          </div>
        }
      >
        <div className="space-y-3 text-sm text-ink-700">
          <p>
            <strong>Time:</strong> {team?.nome ?? '—'}
          </p>
          <p>
            <strong>Quantidade do pedido:</strong> {order.quantidade}
          </p>
          <p>
            <strong>Total na lista:</strong> {pieceSummary.total}
          </p>
          <p>
            <strong>Tamanhos:</strong>{' '}
            {Object.entries(pieceSummary.bySize)
              .map(([size, qty]) => `${size}: ${qty}`)
              .join(' · ') || '—'}
          </p>
          <p>
            <strong>Nomes vazios:</strong>{' '}
            {pieces.filter((p) => !p.nome?.trim()).length} (informativo)
          </p>
          <p>
            <strong>Números vazios:</strong>{' '}
            {pieces.filter((p) => !p.numero?.trim()).length} (informativo)
          </p>
          <p>
            <strong>Números duplicados:</strong>{' '}
            {duplicates.length ? duplicates.map((n) => `#${n}`).join(', ') : 'nenhum'}
          </p>
          <p>
            <strong>Valor:</strong> {formatCurrency(order.valorFinal)} ·{' '}
            {PAYMENT_STATUS_LABELS[order.situacaoPagamento]}
          </p>
          {pieces.some((p) => !p.tamanho?.trim()) ? (
            <p className="rounded-lg bg-red-50 px-3 py-2 text-red-800">
              Há peças sem tamanho — bloqueie a finalização até corrigir.
            </p>
          ) : null}
        </div>
      </Modal>

      <Modal
        open={revisionModalOpen}
        title={revisionEditing ? 'Editar revisão' : 'Registrar revisão'}
        description="Descreva o que foi alterado nesta rodada de revisão."
        onClose={closeRevisionModal}
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="ghost" disabled={savingRevision} onClick={closeRevisionModal}>
              Cancelar
            </Button>
            <Button
              disabled={savingRevision || !revisionDescription.trim()}
              onClick={() => void handleSaveRevision()}
            >
              {savingRevision ? 'Salvando…' : revisionEditing ? 'Salvar' : 'Registrar'}
            </Button>
          </div>
        }
      >
        <Textarea
          label="Descrição"
          rows={4}
          value={revisionDescription}
          onChange={(e) => setRevisionDescription(e.target.value)}
          placeholder="Ex.: Ajuste de números nas costas e troca do escudo."
          autoFocus
        />
      </Modal>

      <ConfirmDialog
        open={Boolean(revisionToDelete)}
        title="Remover revisão?"
        description={
          revisionToDelete
            ? 'Confirma a remoção desta revisão? O contador será atualizado.'
            : 'Confirma a remoção desta revisão?'
        }
        confirmLabel="Remover"
        loading={deletingRevision}
        onCancel={() => setRevisionToDelete(null)}
        onConfirm={() => void handleDeleteRevision()}
      />

      <ConfirmDialog
        open={confirmDelete}
        title="Excluir pedido?"
        description={`Confirma a exclusão de ${order.codigoPedido}?`}
        confirmLabel="Excluir"
        loading={deleting}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => void handleDelete()}
      />
    </div>
  );
}
