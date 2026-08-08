import { repositories } from '@/repositories';

export type SearchResultKind = 'order' | 'malharia' | 'team' | 'player';

export interface SearchResult {
  id: string;
  kind: SearchResultKind;
  title: string;
  subtitle: string;
  href: string;
}

export async function globalSearch(query: string, limit = 20): Promise<SearchResult[]> {
  const q = query.trim().toLowerCase();
  if (q.length < 2) return [];

  const [orders, malharias, teams, pieces] = await Promise.all([
    repositories.orders.getAll(),
    repositories.malharias.getAll(),
    repositories.teams.getAll(),
    // gather players by scanning orders (lightweight for local DB)
    Promise.all(
      (
        await repositories.orders.getAll()
      ).map(async (order) => {
        const list = await repositories.playerPieces.getByOrder(order.id);
        return list.map((piece) => ({ piece, order }));
      }),
    ).then((groups) => groups.flat()),
  ]);

  const results: SearchResult[] = [];

  for (const order of orders) {
    if (
      order.codigoPedido.toLowerCase().includes(q) ||
      order.nomeProjeto.toLowerCase().includes(q)
    ) {
      results.push({
        id: order.id,
        kind: 'order',
        title: order.codigoPedido,
        subtitle: order.nomeProjeto,
        href: `/orders/${order.id}`,
      });
    }
  }

  for (const malharia of malharias) {
    if (
      malharia.nome.toLowerCase().includes(q) ||
      (malharia.nomeFantasia ?? '').toLowerCase().includes(q)
    ) {
      results.push({
        id: malharia.id,
        kind: 'malharia',
        title: malharia.nome,
        subtitle: 'Malharia',
        href: `/malharias`,
      });
    }
  }

  for (const team of teams) {
    if (team.nome.toLowerCase().includes(q)) {
      results.push({
        id: team.id,
        kind: 'team',
        title: team.nome,
        subtitle: 'Time',
        href: `/teams/${team.id}`,
      });
    }
  }

  for (const { piece, order } of pieces) {
    const nome = (piece.nome ?? '').toLowerCase();
    const numero = (piece.numero ?? '').toLowerCase();
    if ((nome && nome.includes(q)) || (numero && numero.includes(q))) {
      results.push({
        id: `${piece.id}`,
        kind: 'player',
        title: `${piece.nome || 'Sem nome'}${piece.numero ? ` #${piece.numero}` : ''}`,
        subtitle: `${order.codigoPedido} · ${piece.tamanho}`,
        href: `/orders/${order.id}`,
      });
    }
  }

  return results.slice(0, limit);
}
