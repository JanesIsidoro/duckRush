import type { ClientMessage } from '@duckrush/shared';
import type { RoomManager } from '../rooms/RoomManager';
import type { ConnectionContext } from './types';

export function onPlayerReady(
  ctx: ConnectionContext,
  msg: Extract<ClientMessage, { type: 'setReady' }>,
  roomManager: RoomManager,
) {
  if (!ctx.roomCode || !ctx.playerId) return;
  const room = roomManager.getRoom(ctx.roomCode);
  if (!room) return;
  const player = room.getPlayer(ctx.playerId);
  if (!player) return;
  player.ready = msg.ready;
  room.broadcastRoomUpdate();
}
