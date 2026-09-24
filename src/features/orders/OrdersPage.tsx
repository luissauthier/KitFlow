import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Archive, ArchiveRestore, ClipboardList, Columns3, Eye, Pencil, Trash2 } from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  Input,
  PageHeader,
  Select,
  useToast,
} from '@/components/ui';
import { useMalharias, useOrders, useServiceTypes, useTeams } from '@/hooks';
import {
  ORDER_STATUS_LABELS,
  PAYMENT_STATUS_LABELS,
  PRIORITY_LABELS,
  type Order,
  type OrderStatus,
  type PaymentStatus,
  type Priority,
} from '@/types';
import { deadlineLabel, deadlineTone, formatCurrency, formatDate } from '@/utils';
import { paymentTone, priorityTone, statusTone } from '@/utils/status';

type SortKey = 'recent' | 'oldest' | 'prazo' | 'valor_desc' | 'valor_asc';

export function OrdersPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const [showArchived, setShowArchived] = useState(false);
  const { items, loading, remove, archive, unarchive } = useOrders(showArchived);
  const { items: malharias } = useMalharias();
  const { items: teams } = useTeams();
  const { items: services } = useServiceTypes(true);
  const [toDelete, setToDelete] = useState<Order | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [status, setStatus] = useState('');
  const [malhariaId, setMalhariaId] = useState('');
  const [timeId, setTimeId] = useState('');
  const [serviceId, setServiceId] = useState('');
  const [payment, setPayment] = useState('');
  const [priority, setPriority] = useState('');
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<SortKey>('recent');

  const maps = useMemo(
    () => ({
      malharia: Object.fromEntries(malharias.map((m) => [m.id, m.nome])),
      team: Object.fromEntries(teams.map((t) => [t.id, t.nome])),
      service: Object.fromEntries(services.map((s) => [s.id, s.nome])),
    }),
    [malharias, teams, services],
  );

  const filteredTeams = useMemo(
    () => (malhariaId ? teams.filter((t) => t.malhariaId === malhariaId) : teams),
    [teams, malhariaId],
  );

  const filtered = useMemo(() => {
    let list = [...items];
    if (status) list = list.filter((o) => o.status === (status as OrderStatus));
    if (malhariaId) list = list.filter((o) => o.malhariaId === malhariaId);
    if (timeId) list = list.filter((o) => o.timeId === timeId);
    if (serviceId) list = list.filter((o) => o.tipoServicoId === serviceId);
    if (payment) list = list.filter((o) => o.situacaoPagamento === (payment as PaymentStatus));
    if (priority) list = list.filter((o) => o.prioridade === (priority as Priority));
    if (query.trim()) {
      const q = query.trim().toLowerCase();
      list = list.filter(
        (o) =>
          o.codigoPedido.toLowerCase().includes(q) ||
          o.nomeProjeto.toLowerCase().includes(q) ||
          (maps.malharia[o.malhariaId] ?? '').toLowerCase().includes(q) ||
          (maps.team[o.timeId] ?? '').toLowerCase().includes(q),
      );
    }

    list.sort((a, b) => {
      switch (sort) {
        case 'oldest':
          return a.dataCriacao.localeCompare(b.dataCriacao);
        case 'prazo':
          return (a.prazo ?? '9999').localeCompare(b.prazo ?? '9999');
        case 'valor_desc':
          return b.valorFinal - a.valorFinal;
        case 'valor_asc':
          return a.valorFinal - b.valorFinal;
        default:
          return b.dataCriacao.localeCompare(a.dataCriacao);
      }
    });

    return list;
  }, [items, status, malhariaId, timeId, serviceId, payment, priority, query, sort, maps]);

  const handleDelete = async () => {
    if (!toDelete) return;
    setDeleting(true);
    try {
      await remove(toDelete.id);
      toast.success('Pedido excluído');
      setToDelete(null);
    } catch (error) {
      toast.error('Erro ao excluir', error instanceof Error ? error.message : undefined);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Pedidos"
        description="Lista com filtros, ordenação e atalho para o Kanban."
        actions={
          <div className="flex gap-2">
            <Button
              variant="outline"
              onClick={() => setShowArchived((value) => !value)}
            >
              {showArchived ? 'Ocultar arquivados' : 'Ver arquivados'}
            </Button>
            <Button
              variant="outline"
              leftIcon={<Columns3 className="h-4 w-4" />}
              onClick={() => navigate('/orders/board')}
            >
              Kanban
            </Button>
            <Button onClick={() => navigate('/orders/new')}>Novo pedido</Button>
          </div>
        }
      />

      <Card className="mb-4">
        <div className="grid gap-3 md:grid-cols-3 xl:grid-cols-4">
          <Input
            label="Busca"
            placeholder="Código, projeto, time..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <Select
            label="Status"
            value={status}
            options={[
              { value: '', label: 'Todos' },
              ...Object.entries(ORDER_STATUS_LABELS).map(([value, label]) => ({ value, label })),
            ]}
            onChange={(e) => setStatus(e.target.value)}
          />
          <Select
            label="Malharia"
            value={malhariaId}
            options={[
              { value: '', label: 'Todas' },
              ...malharias.map((m) => ({ value: m.id, label: m.nome })),
            ]}
            onChange={(e) => {
              setMalhariaId(e.target.value);
              setTimeId('');
            }}
          />
          <Select
            label="Time"
            value={timeId}
            options={[
              { value: '', label: 'Todos' },
              ...filteredTeams.map((t) => ({ value: t.id, label: t.nome })),
            ]}
            onChange={(e) => setTimeId(e.target.value)}
          />
          <Select
            label="Serviço"
            value={serviceId}
            options={[
              { value: '', label: 'Todos' },
              ...services.map((s) => ({ value: s.id, label: s.nome })),
            ]}
            onChange={(e) => setServiceId(e.target.value)}
          />
          <Select
            label="Pagamento"
            value={payment}
            options={[
              { value: '', label: 'Todos' },
              ...Object.entries(PAYMENT_STATUS_LABELS).map(([value, label]) => ({ value, label })),
            ]}
            onChange={(e) => setPayment(e.target.value)}
          />
          <Select
            label="Prioridade"
            value={priority}
            options={[
              { value: '', label: 'Todas' },
              ...Object.entries(PRIORITY_LABELS).map(([value, label]) => ({ value, label })),
            ]}
            onChange={(e) => setPriority(e.target.value)}
          />
          <Select
            label="Ordenação"
            value={sort}
            options={[
              { value: 'recent', label: 'Mais recente' },
              { value: 'oldest', label: 'Mais antigo' },
              { value: 'prazo', label: 'Prazo' },
              { value: 'valor_desc', label: 'Maior valor' },
              { value: 'valor_asc', label: 'Menor valor' },
            ]}
            onChange={(e) => setSort(e.target.value as SortKey)}
          />
        </div>
      </Card>

      {loading ? (
        <Card>
          <p className="text-sm text-ink-500">Carregando pedidos...</p>
        </Card>
      ) : items.length === 0 ? (
        <EmptyState
          icon={<ClipboardList className="h-10 w-10" />}
          title="Nenhum pedido ainda"
          description="Crie o primeiro pedido selecionando malharia, time, serviço e quantidade."
          actionLabel="Novo pedido"
          onAction={() => navigate('/orders/new')}
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<ClipboardList className="h-10 w-10" />}
          title="Nenhum pedido com esses filtros"
          description="Ajuste os filtros ou limpe a busca."
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-ink-200 bg-white">
          <table className="min-w-full divide-y divide-ink-100 text-sm">
            <thead className="bg-ink-50/80 text-left text-xs tracking-wide text-ink-500 uppercase">
              <tr>
                <th className="px-4 py-3 font-medium">Código</th>
                <th className="px-4 py-3 font-medium">Projeto</th>
                <th className="hidden px-4 py-3 font-medium lg:table-cell">Cliente</th>
                <th className="hidden px-4 py-3 font-medium md:table-cell">Status</th>
                <th className="px-4 py-3 font-medium">Valor</th>
                <th className="px-4 py-3 font-medium text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ink-100">
              {filtered.map((order) => (
                <tr key={order.id} className="hover:bg-ink-50/50">
                  <td className="px-4 py-3 font-mono text-xs font-medium text-brand-800">
                    {order.codigoPedido}
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-medium text-ink-900">
                      {order.nomeProjeto}
                      {order.arquivado ? (
                        <Badge className="ml-2" tone="neutral">
                          Arquivado
                        </Badge>
                      ) : null}
                    </div>
                    <div className="text-xs text-ink-500">
                      {maps.service[order.tipoServicoId] ?? 'Serviço'} · {order.quantidade} pcs ·{' '}
                      {formatDate(order.dataPedido)}
                      {order.prazo && order.status !== 'entregue' ? (
                        <>
                          {' · '}
                          <Badge tone={deadlineTone(order.prazo)}>{deadlineLabel(order.prazo)}</Badge>
                        </>
                      ) : null}
                    </div>
                  </td>
                  <td className="hidden px-4 py-3 text-ink-600 lg:table-cell">
                    <div>{maps.malharia[order.malhariaId] ?? '—'}</div>
                    <div className="text-xs text-ink-400">{maps.team[order.timeId] ?? '—'}</div>
                  </td>
                  <td className="hidden px-4 py-3 md:table-cell">
                    <div className="flex flex-wrap gap-1">
                      <Badge tone={statusTone(order.status)}>
                        {ORDER_STATUS_LABELS[order.status]}
                      </Badge>
                      <Badge tone={paymentTone(order.situacaoPagamento)}>
                        {PAYMENT_STATUS_LABELS[order.situacaoPagamento]}
                      </Badge>
                      <Badge tone={priorityTone(order.prioridade)}>
                        {PRIORITY_LABELS[order.prioridade]}
                      </Badge>
                    </div>
                  </td>
                  <td className="px-4 py-3 font-medium text-ink-900">
                    {formatCurrency(order.valorFinal)}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        title="Editar"
                        aria-label="Editar pedido"
                        onClick={() => navigate(`/orders/${order.id}?edit=1`)}
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        title="Ver"
                        aria-label="Ver pedido"
                        onClick={() => navigate(`/orders/${order.id}`)}
                      >
                        <Eye className="h-4 w-4" />
                      </Button>
                      {order.arquivado ? (
                        <Button
                          variant="ghost"
                          size="sm"
                          title="Restaurar"
                          onClick={() =>
                            void unarchive(order.id).then(() => toast.success('Pedido restaurado'))
                          }
                        >
                          <ArchiveRestore className="h-4 w-4" />
                        </Button>
                      ) : (
                        <Button
                          variant="ghost"
                          size="sm"
                          title="Arquivar"
                          onClick={() =>
                            void archive(order.id).then(() => toast.success('Pedido arquivado'))
                          }
                        >
                          <Archive className="h-4 w-4" />
                        </Button>
                      )}
                      <Button variant="ghost" size="sm" onClick={() => setToDelete(order)}>
                        <Trash2 className="h-4 w-4 text-danger" />
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(toDelete)}
        title="Excluir pedido?"
        description={`Confirma a exclusão de ${toDelete?.codigoPedido}?`}
        confirmLabel="Excluir"
        loading={deleting}
        onCancel={() => setToDelete(null)}
        onConfirm={() => void handleDelete()}
      />
    </div>
  );
}
