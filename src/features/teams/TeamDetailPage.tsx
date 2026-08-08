import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { Button, Card, PageHeader } from '@/components/ui';
import { repositories } from '@/repositories';
import type { Malharia, Order, OrderFile, Team } from '@/types';
import { formatCurrency, formatDate } from '@/utils';

export function TeamDetailPage() {
  const { teamId } = useParams<{ teamId: string }>();
  const navigate = useNavigate();
  const [team, setTeam] = useState<Team | null>(null);
  const [malharia, setMalharia] = useState<Malharia | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [modelos, setModelos] = useState<OrderFile[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!teamId) return;
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      try {
        const found = await repositories.teams.getById(teamId);
        if (!found) {
          if (!cancelled) setTeam(null);
          return;
        }
        const [m, allOrders, files] = await Promise.all([
          repositories.malharias.getById(found.malhariaId),
          repositories.orders.getAll(),
          repositories.orderFiles.getByTeamModeloFinal(teamId),
        ]);
        if (cancelled) return;
        setTeam(found);
        setMalharia(m ?? null);
        setOrders(allOrders.filter((o) => o.timeId === teamId));
        setModelos(files);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, [teamId]);

  if (loading) {
    return (
      <Card>
        <p className="text-sm text-ink-500">Carregando time...</p>
      </Card>
    );
  }

  if (!team) {
    return (
      <div>
        <PageHeader title="Time não encontrado" />
        <Button variant="outline" onClick={() => navigate('/teams')}>
          Voltar
        </Button>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title={team.nome}
        description={malharia ? `Malharia: ${malharia.nome}` : 'Time'}
        actions={
          <Button
            variant="outline"
            leftIcon={<ArrowLeft className="h-4 w-4" />}
            onClick={() => navigate('/teams')}
          >
            Voltar
          </Button>
        }
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <h3 className="font-semibold text-ink-900">Pedidos</h3>
          <div className="mt-3 divide-y divide-ink-100">
            {orders.length === 0 ? (
              <p className="text-sm text-ink-500">Nenhum pedido.</p>
            ) : (
              orders.map((order) => (
                <Link
                  key={order.id}
                  to={`/orders/${order.id}`}
                  className="flex items-center justify-between py-2.5 hover:bg-ink-50"
                >
                  <div>
                    <p className="font-mono text-xs text-brand-800">{order.codigoPedido}</p>
                    <p className="text-sm font-medium text-ink-900">{order.nomeProjeto}</p>
                    <p className="text-xs text-ink-500">{formatDate(order.dataPedido)}</p>
                  </div>
                  <p className="text-sm font-semibold">{formatCurrency(order.valorFinal)}</p>
                </Link>
              ))
            )}
          </div>
        </Card>

        <Card>
          <h3 className="font-semibold text-ink-900">Galeria de modelos finais</h3>
          <p className="mt-1 text-sm text-ink-500">
            Útil para reposições e reaproveitamento de arte.
          </p>
          {modelos.length === 0 ? (
            <p className="mt-6 text-sm text-ink-500">Nenhum modelo final anexado ainda.</p>
          ) : (
            <div className="mt-4 grid grid-cols-2 gap-3">
              {modelos.map((file) => (
                <ModeloCard key={file.id} file={file} />
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}

function ModeloCard({ file }: { file: OrderFile }) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    const objectUrl = URL.createObjectURL(file.blob);
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [file]);

  return (
    <div className="overflow-hidden rounded-xl border border-ink-200">
      {url && file.mimeType.startsWith('image/') ? (
        <img src={url} alt={file.nome} className="h-36 w-full object-cover" />
      ) : (
        <div className="flex h-36 items-center justify-center bg-ink-50 text-xs text-ink-500">
          {file.mimeType === 'application/pdf' ? 'PDF' : 'Arquivo'}
        </div>
      )}
      <div className="px-2 py-1.5 text-xs text-ink-700">{file.nome}</div>
    </div>
  );
}
