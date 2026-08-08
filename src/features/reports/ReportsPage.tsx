import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Card, PageHeader, Select } from '@/components/ui';
import { useMalharias, useOrders, useServiceTypes } from '@/hooks';
import { formatCurrency } from '@/utils';

export function ReportsPage() {
  const { items: orders, loading } = useOrders();
  const { items: malharias } = useMalharias();
  const { items: services } = useServiceTypes(true);
  const now = new Date();
  const [year, setYear] = useState(String(now.getFullYear()));

  const filtered = useMemo(
    () =>
      orders.filter((order) => {
        if (order.status === 'cancelado' || order.arquivado) return false;
        return String(new Date(order.dataPedido).getFullYear()) === year;
      }),
    [orders, year],
  );

  const byMonth = useMemo(() => {
    const months = Array.from({ length: 12 }, (_, i) => ({
      name: String(i + 1).padStart(2, '0'),
      pedidos: 0,
      faturamento: 0,
    }));
    for (const order of filtered) {
      const month = new Date(order.dataPedido).getMonth();
      months[month]!.pedidos += 1;
      months[month]!.faturamento += order.valorFinal;
    }
    return months;
  }, [filtered]);

  const byService = useMemo(() => {
    const map = new Map<string, { count: number; revenue: number; qty: number }>();
    for (const order of filtered) {
      const name = services.find((s) => s.id === order.tipoServicoId)?.nome ?? 'Serviço';
      const current = map.get(name) ?? { count: 0, revenue: 0, qty: 0 };
      current.count += 1;
      current.revenue += order.valorFinal;
      current.qty += order.quantidade;
      map.set(name, current);
    }
    return [...map.entries()].map(([name, value]) => ({
      name,
      pedidos: value.count,
      faturamento: value.revenue,
      ticket: value.count ? value.revenue / value.count : 0,
      mediaPecas: value.count ? value.qty / value.count : 0,
    }));
  }, [filtered, services]);

  const byMalharia = useMemo(() => {
    const map = new Map<string, { count: number; revenue: number }>();
    for (const order of filtered) {
      const name = malharias.find((m) => m.id === order.malhariaId)?.nome ?? 'Malharia';
      const current = map.get(name) ?? { count: 0, revenue: 0 };
      current.count += 1;
      current.revenue += order.valorFinal;
      map.set(name, current);
    }
    return [...map.entries()].map(([name, value]) => ({
      name,
      pedidos: value.count,
      faturamento: value.revenue,
    }));
  }, [filtered, malharias]);

  const years = useMemo(() => {
    const set = new Set(orders.map((o) => String(new Date(o.dataPedido).getFullYear())));
    set.add(String(now.getFullYear()));
    return [...set].sort();
  }, [orders, now]);

  const avgRevisions =
    filtered.length === 0
      ? 0
      : filtered.reduce((sum, o) => sum + (o.revisoesUtilizadas ?? 0), 0) / filtered.length;

  return (
    <div>
      <PageHeader
        title="Relatórios"
        description="Faturamento, volume e médias para validar precificação."
        actions={
          <div className="w-40">
            <Select
              label="Ano"
              value={year}
              options={years.map((y) => ({ value: y, label: y }))}
              onChange={(e) => setYear(e.target.value)}
            />
          </div>
        }
      />

      <div className="mb-4 grid gap-4 sm:grid-cols-3">
        <Card>
          <p className="text-xs tracking-wide text-ink-400 uppercase">Pedidos no ano</p>
          <p className="mt-2 text-2xl font-semibold">{loading ? '—' : filtered.length}</p>
        </Card>
        <Card>
          <p className="text-xs tracking-wide text-ink-400 uppercase">Faturamento</p>
          <p className="mt-2 text-2xl font-semibold">
            {loading
              ? '—'
              : formatCurrency(filtered.reduce((sum, o) => sum + o.valorFinal, 0))}
          </p>
        </Card>
        <Card>
          <p className="text-xs tracking-wide text-ink-400 uppercase">Revisões médias</p>
          <p className="mt-2 text-2xl font-semibold">
            {loading ? '—' : avgRevisions.toFixed(1)}
          </p>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <h3 className="mb-4 font-semibold">Pedidos por mês</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={byMonth}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="name" />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="pedidos" fill="#0f766e" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
        <Card>
          <h3 className="mb-4 font-semibold">Faturamento por mês</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={byMonth}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="name" />
                <YAxis />
                <Tooltip formatter={(value) => formatCurrency(Number(value))} />
                <Bar dataKey="faturamento" fill="#334155" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      <div className="mt-6 overflow-hidden rounded-2xl border border-ink-200 bg-white">
        <table className="min-w-full divide-y divide-ink-100 text-sm">
          <thead className="bg-ink-50 text-left text-xs tracking-wide text-ink-500 uppercase">
            <tr>
              <th className="px-4 py-3">Serviço</th>
              <th className="px-4 py-3">Pedidos</th>
              <th className="px-4 py-3">Faturamento</th>
              <th className="px-4 py-3">Ticket</th>
              <th className="px-4 py-3">Média peças</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-ink-100">
            {byService.map((row) => (
              <tr key={row.name}>
                <td className="px-4 py-3 font-medium">{row.name}</td>
                <td className="px-4 py-3">{row.pedidos}</td>
                <td className="px-4 py-3">{formatCurrency(row.faturamento)}</td>
                <td className="px-4 py-3">{formatCurrency(row.ticket)}</td>
                <td className="px-4 py-3">{row.mediaPecas.toFixed(1)}</td>
              </tr>
            ))}
            {byService.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-ink-500">
                  Sem dados no ano selecionado.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>

      <div className="mt-6 overflow-hidden rounded-2xl border border-ink-200 bg-white">
        <table className="min-w-full divide-y divide-ink-100 text-sm">
          <thead className="bg-ink-50 text-left text-xs tracking-wide text-ink-500 uppercase">
            <tr>
              <th className="px-4 py-3">Malharia</th>
              <th className="px-4 py-3">Pedidos</th>
              <th className="px-4 py-3">Faturamento</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-ink-100">
            {byMalharia.map((row) => (
              <tr key={row.name}>
                <td className="px-4 py-3 font-medium">{row.name}</td>
                <td className="px-4 py-3">{row.pedidos}</td>
                <td className="px-4 py-3">{formatCurrency(row.faturamento)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
