import type { PlayerPiece, PlayerPieceInput } from '@/types';

export interface PlayerPieceRepository {
  getByOrder(pedidoId: string): Promise<PlayerPiece[]>;
  create(input: PlayerPieceInput): Promise<PlayerPiece>;
  update(id: string, input: Partial<PlayerPieceInput>): Promise<PlayerPiece>;
  remove(id: string): Promise<void>;
  replaceForOrder(
    pedidoId: string,
    pieces: Omit<PlayerPieceInput, 'pedidoId'>[],
  ): Promise<PlayerPiece[]>;
  removeByOrder(pedidoId: string): Promise<void>;
}
