import type { RoomManager } from '../rooms/RoomManager';
import type { ConnectionContext } from './types';

export function onResetRoom(ctx: ConnectionContext, roomManager: RoomManager) {
  if (!ctx.roomCode || !ctx.playerId) return;
  const room = roomManager.getRoom(ctx.roomCode);
  if (!room) return;
  if (room.hostId !== ctx.playerId) return;
  room.resetToLobby();
}
