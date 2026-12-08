import type { RoomSnapshot } from '@duckrush/shared';
import type { Session } from '../net/session';
import { clearOverlay, el, getOverlay } from '../ui/overlay';
import { escapeHtml } from '../ui/raceHud';
import { showHostRaceScreen } from './HostRaceScreen';
import { isHostLeft, showMessageScreen } from './MessageScreen';

// Big-screen lobby: a huge QR code to scan, the room code, and racers
// popping in as they join. The host never races — it only starts the race.
export function showHostLobbyScreen(session: Session) {
  clearOverlay();
  const overlay = getOverlay();

  const root = el('div', 'host-lobby');

  const left = el('div', 'host-lobby-left');
  left.appendChild(el('div', 'host-lobby-title', '🦆 Duck Rush'));
  left.appendChild(el('div', 'host-lobby-subtitle', 'Scan to join the race!'));
  if (session.qrDataUrl) {
    const img = document.createElement('img');
    img.className = 'qr-huge';
    img.src = session.qrDataUrl;
    img.alt = 'Scan to join';
    left.appendChild(img);
  }
  left.appendChild(el('div', 'host-lobby-code-label', 'Room code'));
  left.appendChild(el('div', 'host-lobby-code', session.room.code));
  if (session.joinUrl) left.appendChild(el('div', 'host-lobby-url', escapeHtml(session.joinUrl)));

  const right = el('div', 'host-lobby-right');
  const countEl = el('div', 'host-lobby-count', '');
  const playerList = el('div', 'host-lobby-players');
  const startBtn = el('button', 'btn host-start-btn', '🏁 Start Race') as HTMLButtonElement;
  const hint = el('div', 'host-lobby-hint', '');
  right.append(countEl, playerList, startBtn, hint);

  root.append(left, right);
  overlay.appendChild(root);

  startBtn.addEventListener('click', () => {
    startBtn.disabled = true;
    startBtn.textContent = 'Starting…';
    session.socket.send({ type: 'startRace' });
  });

  function render(room: RoomSnapshot) {
    const racers = room.players.filter((p) => p.connected);
    countEl.innerHTML = `<strong>${racers.length}</strong> ${racers.length === 1 ? 'racer' : 'racers'} ready`;
    playerList.innerHTML =
      racers.length === 0
        ? `<div class="host-lobby-empty">Waiting for players to scan the QR code…</div>`
        : racers
            .map(
              (p) => `<div class="host-lobby-player">
                <span class="host-lobby-duck" style="background:${p.color}">🦆</span>
                <span>${escapeHtml(p.name)}</span>
              </div>`,
            )
            .join('');
    if (startBtn.textContent !== 'Starting…') startBtn.disabled = racers.length === 0;
    hint.textContent = racers.length === 0 ? 'At least one racer is needed to start.' : '';
  }
  render(session.room);

  const off = session.socket.on((msg) => {
    if (msg.type === 'roomUpdate') {
      session.room = msg.room;
      render(msg.room);
    } else if (msg.type === 'countdownStart') {
      off();
      showHostRaceScreen(session, msg);
    } else if (isHostLeft(msg)) {
      off();
      showMessageScreen(session, 'Disconnected', msg.message);
    }
  });
}
