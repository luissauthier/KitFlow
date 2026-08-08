import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { List } from 'lucide-react';
import { Badge, Button, PageHeader, useToast } from '@/components/ui';
import { useMalharias, useOrders, useTeams } from '@/hooks';
import { repositories } from '@/repositories';
import { ORDER_STATUS_LABELS, type Order, type OrderStatus } from '@/types';
import { formatCurrency } from '@/utils';
import { statusTone } from '@/utils/status';

const BOARD_STATUSES: OrderStatus[] = [
  'novo',
  'aguardando_arquivos',
  'em_criacao',
  'em_adaptacao',
  'aguardando_aprovacao',
  'ajustes_solicitados',
  'personalizacao',
  'graduacao',
  'pronto_para_producao',
  'entregue',
];

export function OrdersBoardPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const { items, loading, refresh } = useOrders();
  const { items: malharias } = useMalharias();
  const { items: teams } = useTeams();
  const [draggingId, setDraggingId] = useState<string | null>(null);

  const maps = useMemo(
    () => ({
      malharia: Object.fromEntries(malharias.map((m) => [m.id, m.nome])),
      team: Object.fromEntries(teams.map((t) => [t.id, t.nome])),
    }),
    [malharias, teams],
  );

  const columns = useMemo(() => {
    const map = Object.fromEntries(BOARD_STATUSES.map((status) => [status, [] as Order[]])) as Record<
      OrderStatus,
      Order[]
    >;
    for (const order of items) {
      if (order.status === 'cancelado') continue;
      if (map[order.status]) map[order.status].push(order);
    }
    return map;
  }, [items]);

  const moveOrder = async (orderId: string, status: OrderStatus) => {
    const order = items.find((item) => item.id === orderId);
    if (!order || order.status === status) return;
    try {
      const previous = order.status;
      await repositories.orders.update(orderId, { status });
      await repositories.orderHistory.add({
        pedidoId: orderId,
        tipo: 'status_changed',
        mensagem: `Status alterado: ${ORDER_STATUS_LABELS[previous]} → ${ORDER_STATUS_LABELS[status]}.`,
        de: previous,
        para: status,
      });
      await refresh();
      toast.success('Status atualizado');
    } catch (error) {
      toast.error('Erro ao mover pedido', error instanceof Error ? error.message : undefined);
    }
  };

  return (
    <div>
      <PageHeader
        title="Kanban de pedidos"
        description="Arraste os cards entre colunas para atualizar o status."
        actions={
          <Button variant="outline" leftIcon={<List className="h-4 w-4" />} onClick={() => navigate('/orders')}>
            Lista
          </Button>
        }
      />

      {loading ? (
        <p className="text-sm text-ink-500">Carregando quadro...</p>
      ) : (
        <div className="flex gap-3 overflow-x-auto pb-4">
          {BOARD_STATUSES.map((status) => (
            <div
              key={status}
              className="flex w-72 shrink-0 flex-col rounded-2xl border border-ink-200 bg-white/80"
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const orderId = e.dataTransfer.getData('text/order-id') || draggingId;
                if (orderId) void moveOrder(orderId, status);
                setDraggingId(null);
              }}
            >
              <div className="flex items-center justify-between border-b border-ink-100 px-3 py-3">
                <div className="flex items-center gap-2">
                  <Badge tone={statusTone(status)}>{ORDER_STATUS_LABELS[status]}</Badge>
                </div>
                <span className="text-xs text-ink-400">{columns[status].length}</span>
              </div>
              <div className="flex max-h-[70vh] flex-col gap-2 overflow-y-auto p-2">
                {columns[status].map((order) => (
                  <button
                    key={order.id}
                    type="button"
                    draggable
                    onDragStart={(e) => {
                      setDraggingId(order.id);
                      e.dataTransfer.setData('text/order-id', order.id);
                      e.dataTransfer.effectAllowed = 'move';
                    }}
                    onDragEnd={() => setDraggingId(null)}
                    onClick={() => navigate(`/orders/${order.id}`)}
                    className="rounded-xl border border-ink-200 bg-white p-3 text-left shadow-sm transition hover:border-brand-300"
                  >
                    <p className="font-mono text-[11px] text-brand-800">{order.codigoPedido}</p>
                    <p className="mt-1 text-sm font-medium text-ink-900">{order.nomeProjeto}</p>
                    <p className="mt-1 text-xs text-ink-500">
                      {maps.team[order.timeId] ?? 'Time'} · {maps.malharia[order.malhariaId] ?? 'Malharia'}
                    </p>
                    <p className="mt-2 text-sm font-semibold text-ink-800">
                      {formatCurrency(order.valorFinal)}
                    </p>
                  </button>
                ))}
                {columns[status].length === 0 ? (
                  <p className="px-2 py-6 text-center text-xs text-ink-400">Vazio</p>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
