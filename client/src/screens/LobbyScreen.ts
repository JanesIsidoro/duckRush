import type { RoomSnapshot } from '@duckrush/shared';
import type { Session } from '../net/session';
import { isHost } from '../net/session';
import { InputManager } from '../input/InputManager';
import { quackSynth } from '../audio/QuackSynth';
import { clearOverlay, el, getOverlay } from '../ui/overlay';
import { showCountdownScreen } from './CountdownScreen';

export function showLobbyScreen(session: Session) {
  clearOverlay();
  const overlay = getOverlay();
  const host = isHost(session);
  const canvas = document.getElementById('scene') as HTMLCanvasElement;

  // First tap anywhere in the lobby unlocks audio playback (browser
  // autoplay policies require a user gesture before any sound can play).
  document.addEventListener('pointerdown', () => quackSynth.unlock(), { once: true });

  const panel = el('div', 'centered-panel');
  const card = el('div', 'panel-card');
  card.innerHTML = `<h1>🦆 Lobby</h1><p>Room code</p>`;
  const codeEl = el('div', '', session.room.code);
  codeEl.style.cssText = 'font-size:32px;font-weight:800;letter-spacing:4px;margin-bottom:12px;';
  card.appendChild(codeEl);

  if (session.qrDataUrl) {
    const img = document.createElement('img');
    img.src = session.qrDataUrl;
    img.alt = 'Scan to join';
    img.style.cssText = 'width:180px;height:180px;border-radius:10px;background:#fff;padding:6px;margin:0 auto 12px;display:block;';
    card.appendChild(img);
    card.appendChild(el('p', '', 'Scan to join, or share the room code above.'));
  }

  const playerList = el('div', '');
  playerList.style.cssText = 'text-align:left;margin:16px 0;font-size:14px;';
  card.appendChild(playerList);

  const inputStatus = el('p', '', 'Motion controls: not enabled yet');
  inputStatus.style.cssText = 'font-size:12px;opacity:0.8;';
  card.appendChild(inputStatus);

  const enableBtn = el('button', 'btn secondary', 'Enable Motion Controls');
  card.appendChild(enableBtn);

  // Touch/keyboard fallback is ready immediately; gyro is an upgrade that
  // must be requested from this tap (iOS permission requirement).
  const inputManager = new InputManager(canvas);
  let gyroActive = false;
  enableBtn.addEventListener('click', async () => {
    if (gyroActive) {
      inputManager.recalibrate();
      inputStatus.textContent = 'Recalibrated ✅';
      return;
    }
    enableBtn.setAttribute('disabled', 'true');
    inputStatus.textContent = 'Requesting motion access…';
    const mode = await inputManager.requestGyro();
    gyroActive = mode === 'gyro';
    inputStatus.textContent =
      mode === 'gyro' ? 'Motion controls active ✅' : 'Using touch/drag steering (no gyro detected)';
    enableBtn.textContent = mode === 'gyro' ? 'Recalibrate' : 'Enable Motion Controls';
    enableBtn.removeAttribute('disabled');
  });

  let startBtn: HTMLButtonElement | null = null;
  if (host) {
    startBtn = el('button', 'btn', 'Start Race') as HTMLButtonElement;
    card.appendChild(startBtn);
    startBtn.addEventListener('click', () => {
      startBtn!.setAttribute('disabled', 'true');
      startBtn!.textContent = 'Starting…';
      session.socket.send({ type: 'startRace' });
    });
  } else {
    card.appendChild(el('p', '', 'Waiting for host to start the race…'));
  }

  panel.appendChild(card);
  overlay.appendChild(panel);

  function renderPlayers(room: RoomSnapshot) {
    playerList.innerHTML = room.players
      .map((p) => {
        const tag = p.id === room.hostId ? ' (host)' : '';
        const connectedDot = p.connected ? '' : ' (offline)';
        return `<div style="display:flex;align-items:center;gap:8px;padding:3px 0;">
          <span style="width:14px;height:14px;border-radius:50%;background:${p.color};flex-shrink:0;"></span>
          <span>${p.name}${tag}${connectedDot}</span>
        </div>`;
      })
      .join('');
  }
  renderPlayers(session.room);

  const off = session.socket.on((msg) => {
    if (msg.type === 'roomUpdate') {
      session.room = msg.room;
      renderPlayers(msg.room);
    } else if (msg.type === 'countdownStart') {
      off();
      showCountdownScreen(session, msg, inputManager);
    }
  });
}
