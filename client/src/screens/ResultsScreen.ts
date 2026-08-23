import type { RaceResultEntry } from '@duckrush/shared';
import type { Session } from '../net/session';
import { clearOverlay, el, getOverlay } from '../ui/overlay';

function formatTime(ms: number | null): string {
  if (ms === null) return 'DNF';
  return `${(ms / 1000).toFixed(2)}s`;
}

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
  const card = el('div', 'panel-card', '<h1>🏁 Results</h1>');

  const list = el('div', '');
  list.style.cssText = 'text-align:left;margin:16px 0;font-size:15px;';
  list.innerHTML = ranking
    .sort((a, b) => a.rank - b.rank)
    .map(
      (r) =>
        `<div style="display:flex;justify-content:space-between;padding:6px 0;border-bottom:1px solid rgba(255,255,255,0.1);">
           <span>${medalFor(r.rank)} ${r.name}${r.playerId === session.playerId ? ' (you)' : ''}</span>
           <span>${formatTime(r.finishTimeMs)}</span>
         </div>`,
    )
    .join('');
  card.appendChild(list);

  const backBtn = el('button', 'btn', 'Back to Start');
  card.appendChild(backBtn);
  backBtn.addEventListener('click', () => {
    session.socket.close();
    window.location.href = window.location.origin;
  });

  panel.appendChild(card);
  overlay.appendChild(panel);
}
