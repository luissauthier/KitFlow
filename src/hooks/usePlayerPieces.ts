import { useCallback, useEffect, useState } from 'react';
import { repositories } from '@/repositories';
import type { PlayerPiece, PlayerPieceInput } from '@/types';

export function usePlayerPieces(pedidoId?: string) {
  const [items, setItems] = useState<PlayerPiece[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    if (!pedidoId) {
      setItems([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const data = await repositories.playerPieces.getByOrder(pedidoId);
      setItems(data);
    } finally {
      setLoading(false);
    }
  }, [pedidoId]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const create = async (input: PlayerPieceInput) => {
    const created = await repositories.playerPieces.create(input);
    setItems((current) => [...current, created].sort((a, b) => a.ordem - b.ordem));
    return created;
  };

  const update = async (id: string, input: Partial<PlayerPieceInput>) => {
    const updated = await repositories.playerPieces.update(id, input);
    setItems((current) => current.map((item) => (item.id === id ? updated : item)));
    return updated;
  };

  const remove = async (id: string) => {
    await repositories.playerPieces.remove(id);
    setItems((current) => current.filter((item) => item.id !== id));
  };

  const replaceAll = async (pieces: Omit<PlayerPieceInput, 'pedidoId'>[]) => {
    if (!pedidoId) throw new Error('Pedido inválido.');
    const replaced = await repositories.playerPieces.replaceForOrder(pedidoId, pieces);
    setItems(replaced);
    return replaced;
  };

  return { items, loading, refresh, create, update, remove, replaceAll };
}
