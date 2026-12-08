import type { WebSocket } from 'ws';
import type { RoomManager } from '../rooms/RoomManager';
import type { ConnectionContext } from './types';
import { makeQrDataUrl } from '../qr';

// The creator of a room becomes its spectator/host screen: no duck, no name.
export async function onCreateRoom(ws: WebSocket, ctx: ConnectionContext, roomManager: RoomManager) {
  if (ctx.roomCode) return; // already in a room on this connection

  const room = roomManager.createRoom(ws);
  ctx.playerId = room.hostId;
  ctx.roomCode = room.code;

  const joinUrl = `${ctx.baseUrl}/join/${room.code}`;
  const qrDataUrl = await makeQrDataUrl(joinUrl);

  ws.send(
    JSON.stringify({
      type: 'joined',
      playerId: room.hostId,
      room: room.toSnapshot(),
      qrDataUrl,
      joinUrl,
    }),
  );
}
