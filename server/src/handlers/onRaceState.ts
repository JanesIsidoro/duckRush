import type { ClientMessage } from '@duckrush/shared';
import type { RoomManager } from '../rooms/RoomManager';
import type { ConnectionContext } from './types';

export function onRaceUpdate(
  ctx: ConnectionContext,
  msg: Extract<ClientMessage, { type: 'raceUpdate' }>,
  roomManager: RoomManager,
) {
  if (!ctx.roomCode || !ctx.playerId) return;
  const room = roomManager.getRoom(ctx.roomCode);
  if (!room) return;
  room.relayRaceUpdate(ctx.playerId, msg);
}

export function onFinish(
  ctx: ConnectionContext,
  msg: Extract<ClientMessage, { type: 'finish' }>,
  roomManager: RoomManager,
) {
  if (!ctx.roomCode || !ctx.playerId) return;
  const room = roomManager.getRoom(ctx.roomCode);
  if (!room) return;
  room.recordFinish(ctx.playerId, msg.finishTimeMs);
}
