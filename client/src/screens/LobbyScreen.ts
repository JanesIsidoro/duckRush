import type { RoomSnapshot } from '@duckrush/shared';
import type { Session } from '../net/session';
import { InputManager } from '../input/InputManager';
import { quackSynth } from '../audio/QuackSynth';
import { clearOverlay, el, getOverlay } from '../ui/overlay';
import { escapeHtml } from '../ui/raceHud';
import { showRaceScreen } from './RaceScreen';
import { isHostLeft, showMessageScreen } from './MessageScreen';

// Racer's (phone) lobby. The host screen shows the QR and starts the race;
// here the player just sets up steering and waits.
export function showLobbyScreen(session: Session) {
  clearOverlay();
  const overlay = getOverlay();
  const canvas = document.getElementById('scene') as HTMLCanvasElement;

  // First tap anywhere in the lobby unlocks audio playback (browser
  // autoplay policies require a user gesture before any sound can play).
  document.addEventListener('pointerdown', () => quackSynth.unlock(), { once: true });

  const me = session.room.players.find((p) => p.id === session.playerId);

  const panel = el('div', 'centered-panel');
  const card = el('div', 'panel-card');
  card.innerHTML = `<h1>🦆 You're in!</h1><p>Room <strong>${session.room.code}</strong></p>`;
  if (me) {
    const meEl = el(
      'div',
      '',
      `<span style="display:inline-block;width:18px;height:18px;border-radius:50%;background:${me.color};vertical-align:middle;margin-right:8px;"></span>${escapeHtml(me.name)}`,
    );
    meEl.style.cssText = 'font-size:20px;font-weight:700;margin-bottom:12px;';
    card.appendChild(meEl);
  }

  const playerList = el('div', '');
  playerList.style.cssText = 'text-align:left;margin:12px 0 16px;font-size:14px;max-height:30vh;overflow:auto;';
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

  const waiting = el('p', '', 'Watch the big screen — the host will start the race!');
  waiting.style.cssText = 'margin:16px 0 0;';
  card.appendChild(waiting);

  panel.appendChild(card);
  overlay.appendChild(panel);

  function renderPlayers(room: RoomSnapshot) {
    const racers = room.players.filter((p) => p.connected);
    playerList.innerHTML =
      `<div style="opacity:0.7;font-size:12px;margin-bottom:4px;">${racers.length} racer${racers.length === 1 ? '' : 's'}</div>` +
      racers
        .map(
          (p) => `<div style="display:flex;align-items:center;gap:8px;padding:3px 0;">
          <span style="width:14px;height:14px;border-radius:50%;background:${p.color};flex-shrink:0;"></span>
          <span>${escapeHtml(p.name)}${p.id === session.playerId ? ' (you)' : ''}</span>
        </div>`,
        )
        .join('');
  }
  renderPlayers(session.room);

  const off = session.socket.on((msg) => {
    if (msg.type === 'roomUpdate') {
      session.room = msg.room;
      renderPlayers(msg.room);
    } else if (msg.type === 'countdownStart') {
      off();
      showRaceScreen(session, msg, inputManager);
    } else if (isHostLeft(msg)) {
      off();
      inputManager.dispose();
      showMessageScreen(session, 'Room closed', msg.message);
    }
  });
}
