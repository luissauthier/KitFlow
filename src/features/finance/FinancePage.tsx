import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Card, PageHeader, Select } from '@/components/ui';
import { useMalharias, useOrders, useServiceTypes } from '@/hooks';
import { PAYMENT_STATUS_LABELS } from '@/types';
import { formatCurrency } from '@/utils';

const PIE_COLORS = ['#0f766e', '#14b8a6', '#334155', '#d97706', '#dc2626', '#0284c7'];

export function FinancePage() {
  const { items: orders, loading } = useOrders();
  const { items: malharias } = useMalharias();
  const { items: services } = useServiceTypes(true);

  const now = new Date();
  const [year, setYear] = useState(String(now.getFullYear()));
  const [month, setMonth] = useState(String(now.getMonth() + 1));
  const [malhariaId, setMalhariaId] = useState('');
  const [serviceId, setServiceId] = useState('');

  const filtered = useMemo(() => {
    return orders.filter((order) => {
      const date = new Date(order.dataPedido);
      if (String(date.getFullYear()) !== year) return false;
      if (month !== 'all' && String(date.getMonth() + 1) !== month) return false;
      if (malhariaId && order.malhariaId !== malhariaId) return false;
      if (serviceId && order.tipoServicoId !== serviceId) return false;
      return order.status !== 'cancelado';
    });
  }, [orders, year, month, malhariaId, serviceId]);

  const metrics = useMemo(() => {
    const faturamento = filtered.reduce((sum, o) => sum + o.valorFinal, 0);
    const recebido = filtered.reduce((sum, o) => sum + o.valorPago, 0);
    const pendente = filtered.reduce(
      (sum, o) => sum + Math.max(0, o.valorFinal - o.valorPago),
      0,
    );
    const ticket = filtered.length > 0 ? faturamento / filtered.length : 0;
    return { faturamento, recebido, pendente, ticket, count: filtered.length };
  }, [filtered]);

  const byMalharia = useMemo(() => {
    const map = new Map<string, number>();
    for (const order of filtered) {
      const name =
        malharias.find((m) => m.id === order.malhariaId)?.nome ?? 'Malharia';
      map.set(name, (map.get(name) ?? 0) + order.valorFinal);
    }
    return [...map.entries()].map(([name, value]) => ({ name, value }));
  }, [filtered, malharias]);

  const byService = useMemo(() => {
    const map = new Map<string, number>();
    for (const order of filtered) {
      const name = services.find((s) => s.id === order.tipoServicoId)?.nome ?? 'Serviço';
      map.set(name, (map.get(name) ?? 0) + order.valorFinal);
    }
    return [...map.entries()].map(([name, value]) => ({ name, value }));
  }, [filtered, services]);

  const byPayment = useMemo(() => {
    const map = new Map<string, number>();
    for (const order of filtered) {
      const label = PAYMENT_STATUS_LABELS[order.situacaoPagamento];
      map.set(label, (map.get(label) ?? 0) + 1);
    }
    return [...map.entries()].map(([name, value]) => ({ name, value }));
  }, [filtered]);

  const years = useMemo(() => {
    const currentYear = new Date().getFullYear();
    const set = new Set(orders.map((o) => String(new Date(o.dataPedido).getFullYear())));
    set.add(String(currentYear));
    return [...set].sort();
  }, [orders]);

  return (
    <div>
      <PageHeader
        title="Financeiro"
        description="Faturamento, recebimentos e distribuição por malharia/serviço."
      />

      <Card className="mb-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Select
            label="Ano"
            value={year}
            options={years.map((y) => ({ value: y, label: y }))}
            onChange={(e) => setYear(e.target.value)}
          />
          <Select
            label="Mês"
            value={month}
            options={[
              { value: 'all', label: 'Todos' },
              ...Array.from({ length: 12 }, (_, i) => ({
                value: String(i + 1),
                label: String(i + 1).padStart(2, '0'),
              })),
            ]}
            onChange={(e) => setMonth(e.target.value)}
          />
          <Select
            label="Malharia"
            value={malhariaId}
            options={[
              { value: '', label: 'Todas' },
              ...malharias.map((m) => ({ value: m.id, label: m.nome })),
            ]}
            onChange={(e) => setMalhariaId(e.target.value)}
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
        </div>
      </Card>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: 'Faturamento', value: formatCurrency(metrics.faturamento) },
          { label: 'Recebido', value: formatCurrency(metrics.recebido) },
          { label: 'Pendente', value: formatCurrency(metrics.pendente) },
          { label: 'Ticket médio', value: formatCurrency(metrics.ticket) },
        ].map((card) => (
          <Card key={card.label}>
            <p className="text-xs tracking-wide text-ink-400 uppercase">{card.label}</p>
            <p className="mt-2 text-xl font-semibold text-ink-950">
              {loading ? '—' : card.value}
            </p>
          </Card>
        ))}
      </div>

      <p className="mt-2 text-sm text-ink-500">
        {metrics.count} pedido(s) no filtro (cancelados excluídos).
      </p>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card>
          <h3 className="mb-4 font-semibold text-ink-900">Faturamento por malharia</h3>
          <div className="h-64">
            {byMalharia.length === 0 ? (
              <p className="text-sm text-ink-500">Sem dados para o período.</p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={byMalharia}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip formatter={(value) => formatCurrency(Number(value))} />
                  <Bar dataKey="value" fill="#0f766e" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </Card>

        <Card>
          <h3 className="mb-4 font-semibold text-ink-900">Distribuição por serviço</h3>
          <div className="h-64">
            {byService.length === 0 ? (
              <p className="text-sm text-ink-500">Sem dados para o período.</p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={byService} dataKey="value" nameKey="name" outerRadius={90} label>
                    {byService.map((entry, index) => (
                      <Cell key={entry.name} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(value) => formatCurrency(Number(value))} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </Card>

        <Card className="lg:col-span-2">
          <h3 className="mb-4 font-semibold text-ink-900">Pedidos por situação de pagamento</h3>
          <div className="h-56">
            {byPayment.length === 0 ? (
              <p className="text-sm text-ink-500">Sem dados para o período.</p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={byPayment}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Bar dataKey="value" fill="#334155" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
