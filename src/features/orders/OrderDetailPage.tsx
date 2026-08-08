import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ClipboardCheck,
  Copy,
  MessageSquarePlus,
  RefreshCcw,
  Trash2,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  Modal,
  PageHeader,
  Select,
  Textarea,
  useToast,
} from '@/components/ui';
import { ChecklistPanel, getPendingRequiredChecklist } from '@/features/orders/ChecklistPanel';
import { FilesPanel } from '@/features/orders/FilesPanel';
import { OrderExtrasPanel } from '@/features/orders/OrderExtrasPanel';
import { PlayersPanel } from '@/features/orders/PlayersPanel';
import { PriceBreakdown } from '@/features/orders/PriceBreakdown';
import { TimePanel } from '@/features/orders/TimePanel';
import { useOrderHistory, usePlayerPieces, useSettings } from '@/hooks';
import { repositories } from '@/repositories';
import {
  calculateOrderPriceForClient,
  duplicateOrder,
  summarizeSizes,
  findDuplicateNumbers,
} from '@/services';
import {
  ORDER_STATUS_LABELS,
  PAYMENT_STATUS_LABELS,
  PRIORITY_LABELS,
  type Malharia,
  type Order,
  type OrderExtraLine,
  type OrderStatus,
  type PaymentStatus,
  type MalhariaPriceOverride,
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

export function OrderDetailPage() {
  const { orderId } = useParams<{ orderId: string }>();
  const navigate = useNavigate();
  const toast = useToast();
  const { settings } = useSettings();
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

  const pieceSummary = useMemo(() => summarizeSizes(pieces), [pieces]);
  const duplicates = useMemo(() => findDuplicateNumbers(pieces), [pieces]);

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

  const handleRevision = async () => {
    if (!order) return;
    const used = order.revisoesUtilizadas + 1;
    const updated = await repositories.orders.update(order.id, { revisoesUtilizadas: used });
    setOrder(updated);
    await logHistory('revision_registered', `Revisão registrada (${used}/${order.revisoesIncluidas}).`);
    if (used > order.revisoesIncluidas) {
      toast.error('Revisões excedidas', 'Considere cobrança adicional.');
    } else if (used === order.revisoesIncluidas) {
      toast.info('Limite de revisões atingido');
    } else {
      toast.success('Revisão registrada');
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

  const calculation = service
    ? calculateOrderPriceForClient(service, order.quantidade, priceOverride, {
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

  const revisionTone =
    order.revisoesUtilizadas > order.revisoesIncluidas
      ? 'danger'
      : order.revisoesUtilizadas === order.revisoesIncluidas
        ? 'warning'
        : 'brand';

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
            <Button
              variant="outline"
              leftIcon={<RefreshCcw className="h-4 w-4" />}
              onClick={() => void handleDuplicate(true)}
            >
              Nova reposição
            </Button>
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
              <Badge tone={revisionTone}>
                Revisões {order.revisoesUtilizadas}/{order.revisoesIncluidas}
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

            <div className="mt-3">
              <Button size="sm" variant="outline" onClick={() => void handleRevision()}>
                Registrar revisão
              </Button>
            </div>

            <dl className="mt-5 grid gap-4 sm:grid-cols-2">
              <div>
                <dt className="text-xs tracking-wide text-ink-400 uppercase">Malharia</dt>
                <dd className="mt-1 text-sm font-medium text-ink-900">{malharia?.nome ?? '—'}</dd>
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
                <dd className="mt-1 text-sm font-medium text-ink-900">{service?.nome ?? '—'}</dd>
              </div>
              <div>
                <dt className="text-xs tracking-wide text-ink-400 uppercase">Quantidade</dt>
                <dd className="mt-1 text-sm font-medium text-ink-900">{order.quantidade} peças</dd>
              </div>
              <div>
                <dt className="text-xs tracking-wide text-ink-400 uppercase">Data do pedido</dt>
                <dd className="mt-1 text-sm font-medium text-ink-900">{formatDate(order.dataPedido)}</dd>
              </div>
              <div>
                <dt className="text-xs tracking-wide text-ink-400 uppercase">Prazo</dt>
                <dd className="mt-1 text-sm font-medium text-ink-900">{formatDate(order.prazo)}</dd>
              </div>
            </dl>

            {order.descricao ? (
              <div className="mt-5 border-t border-ink-100 pt-4">
                <p className="text-xs tracking-wide text-ink-400 uppercase">Descrição</p>
                <p className="mt-1 text-sm text-ink-700">{order.descricao}</p>
              </div>
            ) : null}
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
                valorFinal: order.valorFinal,
                valorCalculado: order.valorCalculado,
              }}
              serviceName={service.nome}
              quantidade={order.quantidade}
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
