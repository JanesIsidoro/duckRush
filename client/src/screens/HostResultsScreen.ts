import type { RaceResultEntry } from '@duckrush/shared';
import type { Session } from '../net/session';
import { clearOverlay, el, getOverlay } from '../ui/overlay';
import { escapeHtml, formatTime } from '../ui/raceHud';
import { showHostLobbyScreen } from './HostLobbyScreen';

// Big-screen results: the champion front and centre, a podium for the top 3,
// the full table, and "Play again" (same room code / QR, new track).
export function showHostResultsScreen(session: Session, ranking: RaceResultEntry[]) {
  clearOverlay();
  const overlay = getOverlay();
  const sorted = [...ranking].sort((a, b) => a.rank - b.rank);
  const winner = sorted[0];

  const root = el('div', 'host-results');

  if (winner) {
    root.appendChild(
      el(
        'div',
        'host-champion',
        `<div class="host-champion-label">🏆 Champion 🏆</div>
         <div class="host-champion-name" style="color:${winner.color}">${escapeHtml(winner.name)}</div>
         <div class="host-champion-time">${formatTime(winner.finishTimeMs)}</div>`,
      ),
    );
  }

  // Podium order: 2nd, 1st, 3rd.
  const podium = el('div', 'podium');
  for (const place of [2, 1, 3]) {
    const r = sorted[place - 1];
    if (!r) continue;
    const medal = place === 1 ? '🥇' : place === 2 ? '🥈' : '🥉';
    podium.appendChild(
      el(
        'div',
        `podium-step podium-${place}`,
        `<div class="podium-duck" style="background:${r.color}">🦆</div>
         <div class="podium-name">${escapeHtml(r.name)}</div>
         <div class="podium-block">${medal}<span>${formatTime(r.finishTimeMs)}</span></div>`,
      ),
    );
  }
  root.appendChild(podium);

  if (sorted.length > 3) {
    const table = el('div', 'host-results-table');
    table.innerHTML = sorted
      .slice(3)
      .map(
        (r) => `<div class="lb-row">
          <span class="lb-pos">${r.rank}</span>
          <span class="lb-dot" style="background:${r.color}"></span>
          <span class="lb-name">${escapeHtml(r.name)}</span>
          <span class="lb-progress">${formatTime(r.finishTimeMs)}</span>
        </div>`,
      )
      .join('');
    root.appendChild(table);
  }

  const againBtn = el('button', 'btn host-start-btn', '🔁 Play again') as HTMLButtonElement;
  againBtn.addEventListener('click', () => {
    againBtn.disabled = true;
    againBtn.textContent = 'Resetting…';
    session.socket.send({ type: 'resetRoom' });
  });
  root.appendChild(againBtn);

  overlay.appendChild(root);

  const off = session.socket.on((msg) => {
    if (msg.type === 'roomUpdate') {
      session.room = msg.room;
      if (msg.room.phase === 'lobby') {
        off();
        showHostLobbyScreen(session);
      }
    }
  });
}
