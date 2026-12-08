import type { RoomSnapshot } from '@duckrush/shared';
import type { SocketClient } from './SocketClient';

// Threaded explicitly between screen functions rather than a global store —
// each screen only needs what the previous one produced.
export interface Session {
  socket: SocketClient;
  playerId: string;
  room: RoomSnapshot;
  qrDataUrl?: string;
  joinUrl?: string;
}

export function isHost(session: Session): boolean {
  return session.room.hostId === session.playerId;
}
