import type { ClientMessage, ServerMessage } from '@duckrush/shared';

type Listener = (msg: ServerMessage) => void;

// Thin typed WebSocket wrapper. No auto-reconnect in v1 (mid-race resume is
// an explicit non-goal — see plan §5.6); a dropped connection just means
// that player stops appearing to others.
export class SocketClient {
  private ws: WebSocket | null = null;
  private readonly listeners = new Set<Listener>();

  connect(): Promise<void> {
    return new Promise((resolve, reject) => {
      const protocol = location.protocol === 'https:' ? 'wss' : 'ws';
      const ws = new WebSocket(`${protocol}://${location.host}/ws`);
      this.ws = ws;
      let settled = false;

      ws.addEventListener('open', () => {
        settled = true;
        resolve();
      });
      ws.addEventListener('message', (event) => {
        try {
          const msg = JSON.parse(event.data as string) as ServerMessage;
          this.listeners.forEach((listener) => listener(msg));
        } catch {
          // ignore malformed frames
        }
      });
      ws.addEventListener('close', () => {
        if (!settled) {
          settled = true;
          reject(new Error('WebSocket connection closed before opening'));
        }
      });
      ws.addEventListener('error', () => {
        if (!settled) {
          settled = true;
          reject(new Error('WebSocket connection error'));
        }
      });
    });
  }

  send(msg: ClientMessage) {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(msg));
    }
  }

  on(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  close() {
    this.ws?.close();
    this.ws = null;
  }
}
