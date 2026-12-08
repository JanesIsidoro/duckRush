import type { RaceResultEntry } from '@duckrush/shared';
import type { Session } from '../net/session';
import { clearOverlay, el, getOverlay } from '../ui/overlay';
import { escapeHtml, formatTime, ordinal } from '../ui/raceHud';
import { showLobbyScreen } from './LobbyScreen';
import { isHostLeft, showMessageScreen } from './MessageScreen';

function medalFor(rank: number): string {
  if (rank === 1) return '🥇';
  if (rank === 2) return '🥈';
  if (rank === 3) return '🥉';
  return `#${rank}`;
}

export function showResultsScreen(session: Session, ranking: RaceResultEntry[]) {
  clearOverlay();
  const overlay = getOverlay();
  const panel = el('div', 'centered-panel');
  const sorted = [...ranking].sort((a, b) => a.rank - b.rank);
  const winner = sorted[0];
  const mine = sorted.find((r) => r.playerId === session.playerId);

  const card = el('div', 'panel-card', '<h1>🏁 Results</h1>');
  if (winner) {
    const champ = el(
      'div',
      'player-champion',
      `🏆 <span style="color:${winner.color}">${winner.playerId === session.playerId ? 'You' : escapeHtml(winner.name)}</span> won!`,
    );
    card.appendChild(champ);
  }
  if (mine) {
    card.appendChild(
      el(
        'p',
        '',
        mine.finishTimeMs !== null
          ? `You finished <strong>${ordinal(mine.rank)}</strong> in ${formatTime(mine.finishTimeMs)}`
          : `You didn't finish (${ordinal(mine.rank)})`,
      ),
    );
  }

  const list = el('div', '');
  list.style.cssText = 'text-align:left;margin:16px 0;font-size:15px;max-height:40vh;overflow:auto;';
  list.innerHTML = sorted
    .map((r) => {
      const isMe = r.playerId === session.playerId;
      return `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:6px 8px;border-bottom:1px solid rgba(255,255,255,0.1);${isMe ? 'background:rgba(255,204,51,0.15);border-radius:8px;font-weight:700;' : ''}">
           <span>${medalFor(r.rank)} <span style="display:inline-block;width:10px;height:10px;border-radius:50%;background:${r.color};"></span> ${escapeHtml(r.name)}${isMe ? ' (you)' : ''}</span>
           <span>${formatTime(r.finishTimeMs)}</span>
         </div>`;
    })
    .join('');
  card.appendChild(list);

  card.appendChild(el('p', '', 'Waiting for the host to start another race…'));

  const backBtn = el('button', 'btn secondary', 'Leave');
  card.appendChild(backBtn);
  backBtn.addEventListener('click', () => {
    off();
    session.socket.close();
    window.location.href = window.location.origin;
  });

  panel.appendChild(card);
  overlay.appendChild(panel);

  // Host pressed "Play again": the room is back in the lobby.
  const off = session.socket.on((msg) => {
    if (msg.type === 'roomUpdate') {
      session.room = msg.room;
      if (msg.room.phase === 'lobby') {
        off();
        showLobbyScreen(session);
      }
    } else if (isHostLeft(msg)) {
      off();
      showMessageScreen(session, 'Room closed', msg.message);
    }
  });
}
