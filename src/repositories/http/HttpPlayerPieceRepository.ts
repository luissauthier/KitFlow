import type { PlayerPiece, PlayerPieceInput } from '@/types';
import type { PlayerPieceRepository } from '../PlayerPieceRepository';
import { apiJson, qs } from './client';

export class HttpPlayerPieceRepository implements PlayerPieceRepository {
  getByOrder(pedidoId: string): Promise<PlayerPiece[]> {
    return apiJson(`/player-pieces${qs({ pedidoId })}`);
  }

  create(input: PlayerPieceInput): Promise<PlayerPiece> {
    return apiJson('/player-pieces', { method: 'POST', json: input });
  }

  update(id: string, input: Partial<PlayerPieceInput>): Promise<PlayerPiece> {
    return apiJson(`/player-pieces/${id}`, { method: 'PATCH', json: input });
  }

  async remove(id: string): Promise<void> {
    await apiJson(`/player-pieces/${id}`, { method: 'DELETE' });
  }

  replaceForOrder(
    pedidoId: string,
    pieces: Omit<PlayerPieceInput, 'pedidoId'>[],
  ): Promise<PlayerPiece[]> {
    return apiJson('/player-pieces/replace', { method: 'PUT', json: { pedidoId, pieces } });
  }

  async removeByOrder(pedidoId: string): Promise<void> {
    await apiJson(`/player-pieces${qs({ pedidoId })}`, { method: 'DELETE' });
  }
}
