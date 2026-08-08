import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { Button, Card, PageHeader } from '@/components/ui';
import { repositories } from '@/repositories';
import { ACTIVE_ORDER_STATUSES, type Malharia, type Order, type Team } from '@/types';
import { formatCurrency, formatDate } from '@/utils';

export function MalhariaDetailPage() {
  const { malhariaId } = useParams<{ malhariaId: string }>();
  const navigate = useNavigate();
  const [malharia, setMalharia] = useState<Malharia | null>(null);
  const [teams, setTeams] = useState<Team[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!malhariaId) return;
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      try {
        const found = await repositories.malharias.getById(malhariaId);
        if (!found) {
          if (!cancelled) setMalharia(null);
          return;
        }
        const [allTeams, allOrders] = await Promise.all([
          repositories.teams.getAll(true),
          repositories.orders.getAll(true),
        ]);
        if (cancelled) return;
        setMalharia(found);
        setTeams(allTeams.filter((team) => team.malhariaId === malhariaId));
        setOrders(allOrders.filter((order) => order.malhariaId === malhariaId));
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, [malhariaId]);

  const stats = useMemo(() => {
    const active = orders.filter((o) => ACTIVE_ORDER_STATUSES.includes(o.status) && !o.arquivado);
    const revenue = orders.reduce((sum, o) => sum + o.valorFinal, 0);
    const ticket = orders.length > 0 ? revenue / orders.length : 0;
    const last = [...orders].sort((a, b) => b.dataPedido.localeCompare(a.dataPedido))[0];
    return {
      active: active.length,
      total: orders.length,
      revenue,
      ticket,
      last,
    };
  }, [orders]);

  if (loading) {
    return (
      <Card>
        <p className="text-sm text-ink-500">Carregando malharia...</p>
      </Card>
    );
  }

  if (!malharia) {
    return (
      <div>
        <PageHeader title="Malharia não encontrada" />
        <Button variant="outline" onClick={() => navigate('/malharias')}>
          Voltar
        </Button>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title={malharia.nome}
        description={malharia.nomeFantasia || malharia.cidade || 'Malharia'}
        actions={
          <Button
            variant="outline"
            leftIcon={<ArrowLeft className="h-4 w-4" />}
            onClick={() => navigate('/malharias')}
          >
            Voltar
          </Button>
        }
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card>
          <p className="text-xs tracking-wide text-ink-400 uppercase">Pedidos ativos</p>
          <p className="mt-1 text-2xl font-semibold text-ink-950">{stats.active}</p>
        </Card>
        <Card>
          <p className="text-xs tracking-wide text-ink-400 uppercase">Total de pedidos</p>
          <p className="mt-1 text-2xl font-semibold text-ink-950">{stats.total}</p>
        </Card>
        <Card>
          <p className="text-xs tracking-wide text-ink-400 uppercase">Faturamento</p>
          <p className="mt-1 text-2xl font-semibold text-ink-950">{formatCurrency(stats.revenue)}</p>
        </Card>
        <Card>
          <p className="text-xs tracking-wide text-ink-400 uppercase">Ticket médio</p>
          <p className="mt-1 text-2xl font-semibold text-ink-950">{formatCurrency(stats.ticket)}</p>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <h3 className="font-semibold text-ink-900">Contato</h3>
          <div className="mt-3 space-y-1 text-sm text-ink-700">
            <p>
              <strong>Responsável:</strong> {malharia.responsavel || '—'}
            </p>
            <p>
              <strong>Telefone:</strong> {malharia.telefone || '—'}
            </p>
            <p>
              <strong>WhatsApp:</strong> {malharia.whatsapp || '—'}
            </p>
            <p>
              <strong>E-mail:</strong> {malharia.email || '—'}
            </p>
            <p>
              <strong>Cidade:</strong>{' '}
              {[malharia.cidade, malharia.estado].filter(Boolean).join(' / ') || '—'}
            </p>
            <p>
              <strong>Último pedido:</strong>{' '}
              {stats.last ? (
                <Link className="text-brand-700 underline" to={`/orders/${stats.last.id}`}>
                  {stats.last.codigoPedido} · {formatDate(stats.last.dataPedido)}
                </Link>
              ) : (
                '—'
              )}
            </p>
            {malharia.observacoes ? (
              <p className="pt-2 text-ink-500">{malharia.observacoes}</p>
            ) : null}
          </div>
        </Card>

        <Card>
          <h3 className="font-semibold text-ink-900">Times ({teams.length})</h3>
          <div className="mt-3 divide-y divide-ink-100">
            {teams.length === 0 ? (
              <p className="text-sm text-ink-500">Nenhum time vinculado.</p>
            ) : (
              teams.map((team) => (
                <Link
                  key={team.id}
                  to={`/teams/${team.id}`}
                  className="flex items-center justify-between py-2.5 hover:bg-ink-50"
                >
                  <span className="text-sm font-medium text-ink-900">{team.nome}</span>
                  <span className="text-xs text-ink-400">{team.cidade || '—'}</span>
                </Link>
              ))
            )}
          </div>
        </Card>

        <Card className="lg:col-span-2">
          <h3 className="font-semibold text-ink-900">Histórico de pedidos</h3>
          <div className="mt-3 divide-y divide-ink-100">
            {orders.length === 0 ? (
              <p className="text-sm text-ink-500">Nenhum pedido.</p>
            ) : (
              [...orders]
                .sort((a, b) => b.dataPedido.localeCompare(a.dataPedido))
                .map((order) => (
                  <Link
                    key={order.id}
                    to={`/orders/${order.id}`}
                    className="flex items-center justify-between gap-3 py-2.5 hover:bg-ink-50"
                  >
                    <div>
                      <p className="font-mono text-xs text-brand-800">{order.codigoPedido}</p>
                      <p className="text-sm font-medium text-ink-900">{order.nomeProjeto}</p>
                    </div>
                    <div className="text-right text-sm">
                      <p className="font-medium text-ink-900">{formatCurrency(order.valorFinal)}</p>
                      <p className="text-xs text-ink-500">{formatDate(order.dataPedido)}</p>
                    </div>
                  </Link>
                ))
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
