import type { ServerMessage } from '@duckrush/shared';
import {
  ACCESSORY_IDS,
  DEFAULT_ACCESSORY,
  DEFAULT_DUCK_COLOR,
  DEFAULT_HAT,
  DEFAULT_NECKWEAR,
  DUCK_COLORS,
  HAT_IDS,
  NECKWEAR_IDS,
} from '@duckrush/shared';
import { SocketClient } from '../net/SocketClient';
import type { Session } from '../net/session';
import { clearOverlay, el, getOverlay } from '../ui/overlay';
import { showLobbyScreen } from './LobbyScreen';
import { showHostLobbyScreen } from './HostLobbyScreen';

// Present only when this tab was opened by gamepoolhub's party-vote handoff
// (window.open(gameUrl + '?hubOrigin=...')). Used to report the created
// room's join URL back to the hub so voters can be auto-redirected without
// scanning a new QR code. Absent on a normal, direct visit.
const hubOrigin = new URLSearchParams(window.location.search).get('hubOrigin');

const NAME_STORAGE_KEY = 'duckrush:name';
const COLOR_STORAGE_KEY = 'duckrush:color';
const HAT_STORAGE_KEY = 'duckrush:hat';
const NECKWEAR_STORAGE_KEY = 'duckrush:neckwear';
const ACCESSORY_STORAGE_KEY = 'duckrush:accessory';

const HAT_LABELS: Record<string, string> = {
  none: '🚫 None',
  tophat: '🎩 Top Hat',
  cap: '🧢 Cap',
  crown: '👑 Crown',
  party: '🎉 Party',
};
const NECKWEAR_LABELS: Record<string, string> = {
  none: '🚫 None',
  bowtie: '🎀 Bow Tie',
  scarf: '🧣 Scarf',
  lei: '🌺 Lei',
};
const ACCESSORY_LABELS: Record<string, string> = {
  none: '🚫 None',
  sunglasses: '🕶️ Shades',
  flower: '🌸 Flower',
  backpack: '🎒 Backpack',
};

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

function buildChipRow(
  card: Element,
  label: string,
  ids: readonly string[],
  labels: Record<string, string>,
  storageKey: string,
  defaultId: string,
): { get value(): string } {
  const rowLabel = el('p', '', label);
  rowLabel.style.cssText = 'font-size:12px;opacity:0.75;margin:10px 0 6px;text-align:left;';
  card.appendChild(rowLabel);

  const row = el('div', '');
  row.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px;margin-bottom:4px;';
  card.appendChild(row);

  const stored = localStorage.getItem(storageKey);
  let selected = ids.includes(stored ?? '') ? (stored as string) : defaultId;

  const chips = ids.map((id) => {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.textContent = labels[id] ?? id;
    chip.style.cssText =
      'padding:7px 10px;border-radius:20px;font-size:12px;cursor:pointer;' +
      'background:rgba(255,255,255,0.08);color:#fff;border:2px solid transparent;';
    chip.addEventListener('click', () => {
      selected = id;
      localStorage.setItem(storageKey, id);
      updateChipSelection();
    });
    row.appendChild(chip);
    return { id, el: chip };
  });

  function updateChipSelection() {
    for (const { id, el: chipEl } of chips) {
      chipEl.style.borderColor = id === selected ? '#ffcc33' : 'transparent';
      chipEl.style.background = id === selected ? 'rgba(255,204,51,0.18)' : 'rgba(255,255,255,0.08)';
    }
  }
  updateChipSelection();

  return {
    get value() {
      return selected;
    },
  };
}

// The host is a spectator "TV" screen: no name, no duck — it just creates
// the room and shows the QR code, the race and the results.
function showHostLanding() {
  clearOverlay();
  const overlay = getOverlay();
  const panel = el('div', 'centered-panel');
  const card = el(
    'div',
    'panel-card',
    `<h1>🦆 Duck Rush</h1><p>Open this on a big screen (TV / laptop). It shows the QR code, the live race and the champion — players race on their phones.</p>`,
  );
  panel.appendChild(card);

  const hostBtn = el('button', 'btn', '📺 Host a Race');
  card.appendChild(hostBtn);

  const status = el('p', '', '');
  status.style.cssText = 'margin:10px 0 0;font-size:12px;min-height:16px;';
  card.appendChild(status);

  const joinLabel = el('p', '', 'Got a room code? Join as a racer:');
  joinLabel.style.cssText = 'font-size:12px;opacity:0.75;margin:18px 0 6px;';
  card.appendChild(joinLabel);
  const joinRow = el('div', '');
  joinRow.style.cssText = 'display:flex;gap:8px;';
  const codeInput = el('input', '') as HTMLInputElement;
  codeInput.placeholder = 'CODE';
  codeInput.maxLength = 8;
  codeInput.style.cssText =
    'flex:1;min-width:0;padding:12px 14px;border-radius:10px;border:1px solid rgba(255,255,255,0.25);' +
    'background:rgba(255,255,255,0.08);color:#fff;font-size:16px;text-transform:uppercase;letter-spacing:2px;';
  const joinBtn = el('button', 'btn secondary', 'Join');
  joinBtn.style.cssText = 'width:auto;margin-top:0;';
  joinRow.append(codeInput, joinBtn);
  card.appendChild(joinRow);
  const goJoin = () => {
    const code = codeInput.value.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (code) window.location.href = `${window.location.origin}/join/${code}`;
  };
  joinBtn.addEventListener('click', goJoin);
  codeInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') goJoin();
  });

  overlay.appendChild(panel);

  hostBtn.addEventListener('click', async () => {
    hostBtn.setAttribute('disabled', 'true');
    status.textContent = 'Connecting…';
    const socket = new SocketClient();
    try {
      await socket.connect();
      status.textContent = 'Creating room…';
      const responsePromise = waitForOneOf(socket, ['joined', 'errorMsg']);
      socket.send({ type: 'createRoom' });
      const response = await responsePromise;
      if (response.type === 'errorMsg') {
        status.textContent = response.message;
        hostBtn.removeAttribute('disabled');
        socket.close();
        return;
      }

      const session: Session = {
        socket,
        playerId: response.playerId,
        room: response.room,
        qrDataUrl: response.qrDataUrl,
        joinUrl: response.joinUrl,
      };

      if (hubOrigin) {
        window.opener?.postMessage(
          {
            type: 'GAMEPOOLHUB_ROOM_CREATED',
            roomCode: session.room.code,
            joinUrl: `${window.location.origin}/join/${session.room.code}`,
          },
          hubOrigin,
        );
      }

      showHostLobbyScreen(session);
    } catch (err) {
      status.textContent = err instanceof Error ? err.message : 'Connection failed.';
      hostBtn.removeAttribute('disabled');
    }
  });
}

export function showLandingScreen(joinCode?: string) {
  if (!joinCode) {
    showHostLanding();
    return;
  }
  clearOverlay();
  const overlay = getOverlay();
  const panel = el('div', 'centered-panel');
  const heading = `<h1>🦆 Join Race</h1><p>Room <strong>${joinCode}</strong> — enter a name to join.</p>`;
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

  const colorLabel = el('p', '', 'Duck color');
  colorLabel.style.cssText = 'font-size:12px;opacity:0.75;margin:10px 0 6px;text-align:left;';
  card.appendChild(colorLabel);

  const swatchRow = el('div', '');
  swatchRow.style.cssText = 'display:flex;flex-wrap:wrap;gap:8px;justify-content:center;margin-bottom:4px;';
  card.appendChild(swatchRow);

  const storedColor = localStorage.getItem(COLOR_STORAGE_KEY);
  let selectedColor = (DUCK_COLORS as readonly string[]).includes(storedColor ?? '')
    ? (storedColor as string)
    : DEFAULT_DUCK_COLOR;

  const swatchButtons = DUCK_COLORS.map((color) => {
    const swatch = document.createElement('button');
    swatch.type = 'button';
    swatch.style.cssText =
      `width:34px;height:34px;border-radius:50%;background:${color};cursor:pointer;` +
      'box-sizing:border-box;border:3px solid transparent;';
    swatch.addEventListener('click', () => {
      selectedColor = color;
      localStorage.setItem(COLOR_STORAGE_KEY, color);
      updateSwatchSelection();
    });
    swatchRow.appendChild(swatch);
    return { color, el: swatch };
  });

  function updateSwatchSelection() {
    for (const { color, el: swatchEl } of swatchButtons) {
      swatchEl.style.borderColor = color === selectedColor ? '#fff' : 'transparent';
    }
  }
  updateSwatchSelection();

  const hatPicker = buildChipRow(card, 'Hat', HAT_IDS, HAT_LABELS, HAT_STORAGE_KEY, DEFAULT_HAT);
  const neckwearPicker = buildChipRow(
    card,
    'Neckwear',
    NECKWEAR_IDS,
    NECKWEAR_LABELS,
    NECKWEAR_STORAGE_KEY,
    DEFAULT_NECKWEAR,
  );
  const accessoryPicker = buildChipRow(
    card,
    'Accessory',
    ACCESSORY_IDS,
    ACCESSORY_LABELS,
    ACCESSORY_STORAGE_KEY,
    DEFAULT_ACCESSORY,
  );

  const submitBtn = el('button', 'btn', 'Join Race');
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
      status.textContent = 'Joining room…';

      const cosmetics = {
        color: selectedColor,
        hat: hatPicker.value,
        neckwear: neckwearPicker.value,
        accessory: accessoryPicker.value,
      };

      const responsePromise = waitForOneOf(socket, ['joined', 'errorMsg']);
      socket.send({ type: 'joinRoom', code: joinCode, name, ...cosmetics });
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
