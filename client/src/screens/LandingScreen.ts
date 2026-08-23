import type { ServerMessage } from '@duckrush/shared';
import { SocketClient } from '../net/SocketClient';
import type { Session } from '../net/session';
import { clearOverlay, el, getOverlay } from '../ui/overlay';
import { showLobbyScreen } from './LobbyScreen';

const NAME_STORAGE_KEY = 'duckrush:name';

function waitForOneOf<T extends ServerMessage['type']>(
  socket: SocketClient,
  types: T[],
  timeoutMs = 8000,
): Promise<Extract<ServerMessage, { type: T }>> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      off();
      reject(new Error('Timed out waiting for server response.'));
    }, timeoutMs);
    const off = socket.on((msg) => {
      if ((types as string[]).includes(msg.type)) {
        clearTimeout(timer);
        off();
        resolve(msg as Extract<ServerMessage, { type: T }>);
      }
    });
  });
}

export function showLandingScreen(joinCode?: string) {
  clearOverlay();
  const overlay = getOverlay();
  const panel = el('div', 'centered-panel');
  const heading = joinCode
    ? `<h1>🦆 Join Race</h1><p>Room <strong>${joinCode}</strong> — enter a name to join.</p>`
    : `<h1>🦆 Duck Rush</h1><p>Host a new race and invite friends by QR code.</p>`;
  panel.appendChild(el('div', 'panel-card', heading));
  const card = panel.querySelector('.panel-card')!;

  const input = el('input', '') as HTMLInputElement;
  input.type = 'text';
  input.placeholder = 'Your name';
  input.maxLength = 20;
  input.value = localStorage.getItem(NAME_STORAGE_KEY) ?? '';
  input.style.cssText =
    'width:100%;padding:12px 14px;border-radius:10px;border:1px solid rgba(255,255,255,0.25);' +
    'background:rgba(255,255,255,0.08);color:#fff;font-size:16px;margin-bottom:4px;';
  card.appendChild(input);

  const submitBtn = el('button', 'btn', joinCode ? 'Join Race' : 'Host a Race');
  card.appendChild(submitBtn);

  const status = el('p', '', '');
  status.style.cssText = 'margin-top:10px;font-size:12px;min-height:16px;';
  card.appendChild(status);

  overlay.appendChild(panel);

  submitBtn.addEventListener('click', async () => {
    const name = input.value.trim() || 'Player';
    localStorage.setItem(NAME_STORAGE_KEY, name);
    submitBtn.setAttribute('disabled', 'true');
    status.textContent = 'Connecting…';

    const socket = new SocketClient();
    try {
      await socket.connect();
      status.textContent = joinCode ? 'Joining room…' : 'Creating room…';

      const responsePromise = waitForOneOf(socket, ['joined', 'errorMsg']);
      if (joinCode) {
        socket.send({ type: 'joinRoom', code: joinCode, name });
      } else {
        socket.send({ type: 'createRoom', name });
      }
      const response = await responsePromise;

      if (response.type === 'errorMsg') {
        status.textContent = response.message;
        submitBtn.removeAttribute('disabled');
        socket.close();
        return;
      }

      const session: Session = {
        socket,
        playerId: response.playerId,
        room: response.room,
        qrDataUrl: response.qrDataUrl,
      };
      showLobbyScreen(session);
    } catch (err) {
      status.textContent = err instanceof Error ? err.message : 'Connection failed.';
      submitBtn.removeAttribute('disabled');
    }
  });
}
