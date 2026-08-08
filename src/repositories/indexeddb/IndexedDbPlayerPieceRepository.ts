import { db } from '@/db';
import type { PlayerPiece, PlayerPieceInput } from '@/types';
import { createId } from '@/utils';
import type { PlayerPieceRepository } from '../PlayerPieceRepository';

export class IndexedDbPlayerPieceRepository implements PlayerPieceRepository {
  async getByOrder(pedidoId: string): Promise<PlayerPiece[]> {
    return db.playerPieces.where('pedidoId').equals(pedidoId).sortBy('ordem');
  }

  async create(input: PlayerPieceInput): Promise<PlayerPiece> {
    const entity: PlayerPiece = {
      ...input,
      id: createId('piece'),
      quantidade: Math.max(1, input.quantidade || 1),
    };
    await db.playerPieces.add(entity);
    return entity;
  }

  async update(id: string, input: Partial<PlayerPieceInput>): Promise<PlayerPiece> {
    const existing = await db.playerPieces.get(id);
    if (!existing) throw new Error('Peça não encontrada.');
    const updated: PlayerPiece = {
      ...existing,
      ...input,
      id,
      quantidade: Math.max(1, input.quantidade ?? existing.quantidade),
    };
    await db.playerPieces.put(updated);
    return updated;
  }

  async remove(id: string): Promise<void> {
    await db.playerPieces.delete(id);
  }

  async replaceForOrder(
    pedidoId: string,
    pieces: Omit<PlayerPieceInput, 'pedidoId'>[],
  ): Promise<PlayerPiece[]> {
    return db.transaction('rw', db.playerPieces, async () => {
      await db.playerPieces.where('pedidoId').equals(pedidoId).delete();
      const entities: PlayerPiece[] = pieces.map((piece, index) => ({
        ...piece,
        id: createId('piece'),
        pedidoId,
        quantidade: Math.max(1, piece.quantidade || 1),
        ordem: piece.ordem ?? index,
      }));
      if (entities.length > 0) {
        await db.playerPieces.bulkAdd(entities);
      }
      return entities;
    });
  }

  async removeByOrder(pedidoId: string): Promise<void> {
    await db.playerPieces.where('pedidoId').equals(pedidoId).delete();
  }
}
