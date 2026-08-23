import type { ServerMessage } from '@duckrush/shared';
import type { Session } from '../net/session';
import type { InputManager } from '../input/InputManager';
import { clearOverlay, el, getOverlay } from '../ui/overlay';
import { showRaceScreen } from './RaceScreen';

type CountdownStartMsg = Extract<ServerMessage, { type: 'countdownStart' }>;

// Every client anchors its local "3-2-1-GO" purely to startAtMs (adjusted by
// a rough client/server clock offset) so all phones fire the countdown at
// approximately the same wall-clock instant regardless of latency jitter.
export function showCountdownScreen(
  session: Session,
  msg: CountdownStartMsg,
  inputManager: InputManager,
) {
  clearOverlay();
  const overlay = getOverlay();
  const numberEl = el('div', 'countdown-number', '');
  overlay.appendChild(numberEl);

  const clockOffset = msg.serverNowMs - Date.now();

  const tick = () => {
    const remainingMs = msg.startAtMs + clockOffset - Date.now();
    if (remainingMs <= 0) {
      numberEl.textContent = 'GO!';
      return;
    }
    const remainingSec = Math.ceil(remainingMs / 1000);
    numberEl.textContent = String(remainingSec);
    requestAnimationFrame(tick);
  };
  tick();

  const off = session.socket.on((raceStartMsg) => {
    if (raceStartMsg.type === 'raceStart') {
      off();
      showRaceScreen(session, raceStartMsg, inputManager);
    }
  });
}
