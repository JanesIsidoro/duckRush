import type { ServerMessage } from '@duckrush/shared';
import type { Session } from '../net/session';
import { clearOverlay, el, getOverlay } from '../ui/overlay';

// Terminal screen (e.g. the host screen disconnected): explain and offer a
// way back to the start page.
export function showMessageScreen(session: Session | null, title: string, message: string) {
  session?.socket.close();
  clearOverlay();
  const panel = el('div', 'centered-panel');
  const card = el('div', 'panel-card', `<h1>${title}</h1>`);
  card.appendChild(el('p', '', message));
  const btn = el('button', 'btn', 'Back to Start');
  btn.addEventListener('click', () => {
    window.location.href = window.location.origin;
  });
  card.appendChild(btn);
  panel.appendChild(card);
  getOverlay().appendChild(panel);
}

export function isHostLeft(msg: ServerMessage): msg is Extract<ServerMessage, { type: 'errorMsg' }> {
  return msg.type === 'errorMsg' && msg.code === 'HOST_LEFT';
}
