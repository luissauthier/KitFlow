import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Banknote,
  ClipboardList,
  Clock3,
  CircleDollarSign,
  CheckCircle2,
  AlertTriangle,
  Timer,
} from 'lucide-react';
import { Badge, Button, Card, PageHeader } from '@/components/ui';
import { useMalharias, useOrders, useServiceTypes, useTeams } from '@/hooks';
import { repositories } from '@/repositories';
import { formatMinutes } from '@/services';
import {
  ACTIVE_ORDER_STATUSES,
  ORDER_STATUS_LABELS,
  PAYMENT_STATUS_LABELS,
  type Order,
} from '@/types';
import { formatCurrency, formatDate } from '@/utils';
import { statusTone } from '@/utils/status';

function isSameMonth(isoDate: string, reference = new Date()): boolean {
  const date = new Date(isoDate);
  return date.getMonth() === reference.getMonth() && date.getFullYear() === reference.getFullYear();
}

export function DashboardPage() {
  const navigate = useNavigate();
  const { items: orders, loading } = useOrders();
  const { items: malharias } = useMalharias();
  const { items: teams } = useTeams();
  const { items: services } = useServiceTypes(true);
  const [now] = useState(() => new Date());
  const [workedMinutes, setWorkedMinutes] = useState(0);

  useEffect(() => {
    document.title = 'Dashboard · UniformFlow';
  }, []);

  useEffect(() => {
    void repositories.timeSessions.sumAllMinutes().then(setWorkedMinutes);
  }, [orders.length]);

  const maps = useMemo(
    () => ({
      malharia: Object.fromEntries(malharias.map((m) => [m.id, m.nome])),
      team: Object.fromEntries(teams.map((t) => [t.id, t.nome])),
      service: Object.fromEntries(services.map((s) => [s.id, s.nome])),
    }),
    [malharias, teams, services],
  );

  const metrics = useMemo(() => {
    const active = orders.filter((o) => ACTIVE_ORDER_STATUSES.includes(o.status));
    const awaiting = orders.filter((o) => o.status === 'aguardando_aprovacao');
    const ready = orders.filter((o) => o.status === 'pronto_para_producao');
    const monthOrders = orders.filter((o) => isSameMonth(o.dataPedido, now));
    const monthRevenue = monthOrders.reduce((sum, o) => sum + o.valorFinal, 0);
    const pendingRevenue = orders
      .filter((o) => o.situacaoPagamento === 'pendente' || o.situacaoPagamento === 'parcial')
      .reduce((sum, o) => sum + Math.max(0, o.valorFinal - o.valorPago), 0);
    const ticket =
      monthOrders.length > 0 ? monthRevenue / monthOrders.length : orders.length > 0
        ? orders.reduce((s, o) => s + o.valorFinal, 0) / orders.length
        : 0;

    return {
      active: active.length,
      awaiting: awaiting.length,
      ready: ready.length,
      monthOrders: monthOrders.length,
      monthRevenue,
      pendingRevenue,
      ticket,
    };
  }, [orders, now]);

  const recent = orders.slice(0, 6);

  const upcomingDeadlines = orders
    .filter((o) => o.prazo && ACTIVE_ORDER_STATUSES.includes(o.status))
    .sort((a, b) => (a.prazo ?? '').localeCompare(b.prazo ?? ''))
    .slice(0, 5);

  const awaitingApproval = orders
    .filter((o) => o.status === 'aguardando_aprovacao')
    .slice(0, 5);

  const pendingPayments = orders
    .filter((o) => o.situacaoPagamento === 'pendente' || o.situacaoPagamento === 'parcial')
    .sort((a, b) => b.valorFinal - b.valorPago - (a.valorFinal - a.valorPago))
    .slice(0, 5);

  const cards = [
    {
      label: 'Em andamento',
      value: String(metrics.active),
      icon: ClipboardList,
      tone: 'text-brand-700 bg-brand-50',
    },
    {
      label: 'Aguardando aprovação',
      value: String(metrics.awaiting),
      icon: AlertTriangle,
      tone: 'text-amber-700 bg-amber-50',
    },
    {
      label: 'Prontos',
      value: String(metrics.ready),
      icon: CheckCircle2,
      tone: 'text-emerald-700 bg-emerald-50',
    },
    {
      label: 'Pedidos no mês',
      value: String(metrics.monthOrders),
      icon: Clock3,
      tone: 'text-ink-700 bg-ink-100',
    },
    {
      label: 'Receita no mês',
      value: formatCurrency(metrics.monthRevenue),
      icon: Banknote,
      tone: 'text-brand-800 bg-brand-50',
    },
    {
      label: 'Receita pendente',
      value: formatCurrency(metrics.pendingRevenue),
      icon: CircleDollarSign,
      tone: 'text-rose-700 bg-rose-50',
    },
    {
      label: 'Tempo trabalhado',
      value: formatMinutes(workedMinutes),
      icon: Timer,
      tone: 'text-sky-700 bg-sky-50',
    },
  ];

  return (
    <div>
      <PageHeader
        title="Dashboard"
        description="Visão operacional dos pedidos e da receita local."
        actions={<Button onClick={() => navigate('/orders/new')}>Novo pedido</Button>}
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <Card key={card.label} className="flex items-start gap-4">
              <div className={`rounded-xl p-2.5 ${card.tone}`}>
                <Icon className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xs tracking-wide text-ink-400 uppercase">{card.label}</p>
                <p className="mt-1 text-xl font-semibold text-ink-950">{loading ? '—' : card.value}</p>
              </div>
            </Card>
          );
        })}
      </div>

      <div className="mt-4">
        <Card className="flex items-center justify-between gap-4">
          <div>
            <p className="text-xs tracking-wide text-ink-400 uppercase">Ticket médio</p>
            <p className="mt-1 text-2xl font-semibold text-ink-950">
              {loading ? '—' : formatCurrency(metrics.ticket)}
            </p>
          </div>
          <p className="max-w-sm text-right text-sm text-ink-500">
            Baseado nos pedidos do mês atual, ou no histórico completo se ainda não houver pedidos no mês.
          </p>
        </Card>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card padding={false}>
          <div className="flex items-center justify-between border-b border-ink-100 px-5 py-4">
            <h3 className="font-semibold text-ink-900">Pedidos recentes</h3>
            <Button variant="ghost" size="sm" onClick={() => navigate('/orders')}>
              Ver todos
            </Button>
          </div>
          <div className="divide-y divide-ink-100">
            {recent.length === 0 ? (
              <p className="px-5 py-8 text-sm text-ink-500">Nenhum pedido cadastrado.</p>
            ) : (
              recent.map((order) => (
                <button
                  key={order.id}
                  type="button"
                  className="flex w-full items-start justify-between gap-3 px-5 py-3 text-left hover:bg-ink-50/70"
                  onClick={() => navigate(`/orders/${order.id}`)}
                >
                  <div>
                    <p className="font-mono text-xs text-brand-800">{order.codigoPedido}</p>
                    <p className="text-sm font-medium text-ink-900">{order.nomeProjeto}</p>
                    <p className="text-xs text-ink-500">
                      {maps.team[order.timeId] ?? 'Time'} · {maps.service[order.tipoServicoId] ?? 'Serviço'}
                    </p>
                  </div>
                  <div className="text-right">
                    <Badge tone={statusTone(order.status)}>{ORDER_STATUS_LABELS[order.status]}</Badge>
                    <p className="mt-2 text-sm font-medium">{formatCurrency(order.valorFinal)}</p>
                  </div>
                </button>
              ))
            )}
          </div>
        </Card>

        <Card padding={false}>
          <div className="border-b border-ink-100 px-5 py-4">
            <h3 className="font-semibold text-ink-900">Próximos prazos</h3>
          </div>
          <div className="divide-y divide-ink-100">
            {upcomingDeadlines.length === 0 ? (
              <p className="px-5 py-8 text-sm text-ink-500">Nenhum prazo cadastrado.</p>
            ) : (
              upcomingDeadlines.map((order: Order) => (
                <button
                  key={order.id}
                  type="button"
                  className="flex w-full items-center justify-between gap-3 px-5 py-3 text-left hover:bg-ink-50/70"
                  onClick={() => navigate(`/orders/${order.id}`)}
                >
                  <div>
                    <p className="text-sm font-medium text-ink-900">{order.nomeProjeto}</p>
                    <p className="text-xs text-ink-500">{order.codigoPedido}</p>
                  </div>
                  <p className="text-sm font-medium text-ink-700">{formatDate(order.prazo)}</p>
                </button>
              ))
            )}
          </div>
        </Card>

        <Card padding={false}>
          <div className="border-b border-ink-100 px-5 py-4">
            <h3 className="font-semibold text-ink-900">Aguardando aprovação</h3>
          </div>
          <div className="divide-y divide-ink-100">
            {awaitingApproval.length === 0 ? (
              <p className="px-5 py-8 text-sm text-ink-500">Nada pendente de aprovação.</p>
            ) : (
              awaitingApproval.map((order) => (
                <button
                  key={order.id}
                  type="button"
                  className="flex w-full items-center justify-between gap-3 px-5 py-3 text-left hover:bg-ink-50/70"
                  onClick={() => navigate(`/orders/${order.id}`)}
                >
                  <div>
                    <p className="text-sm font-medium text-ink-900">{order.nomeProjeto}</p>
                    <p className="text-xs text-ink-500">{order.codigoPedido}</p>
                  </div>
                  <Badge tone="warning">Aguardando</Badge>
                </button>
              ))
            )}
          </div>
        </Card>

        <Card padding={false}>
          <div className="border-b border-ink-100 px-5 py-4">
            <h3 className="font-semibold text-ink-900">Pagamentos pendentes</h3>
          </div>
          <div className="divide-y divide-ink-100">
            {pendingPayments.length === 0 ? (
              <p className="px-5 py-8 text-sm text-ink-500">Nenhum saldo em aberto.</p>
            ) : (
              pendingPayments.map((order) => (
                <button
                  key={order.id}
                  type="button"
                  className="flex w-full items-center justify-between gap-3 px-5 py-3 text-left hover:bg-ink-50/70"
                  onClick={() => navigate(`/orders/${order.id}`)}
                >
                  <div>
                    <p className="text-sm font-medium text-ink-900">{order.nomeProjeto}</p>
                    <p className="text-xs text-ink-500">
                      {order.codigoPedido} · {PAYMENT_STATUS_LABELS[order.situacaoPagamento]}
                    </p>
                  </div>
                  <p className="text-sm font-medium text-rose-700">
                    {formatCurrency(Math.max(0, order.valorFinal - order.valorPago))}
                  </p>
                </button>
              ))
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
