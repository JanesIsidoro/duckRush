import type { PlayerInfo, StandingEntry } from '@duckrush/shared';
import { TRACK_LENGTH } from '@duckrush/shared';
import { el } from './overlay';

export function formatTime(ms: number | null): string {
  if (ms === null) return 'DNF';
  return `${(ms / 1000).toFixed(2)}s`;
}

export function ordinal(n: number): string {
  const mod100 = n % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${n}th`;
  switch (n % 10) {
    case 1:
      return `${n}st`;
    case 2:
      return `${n}nd`;
    case 3:
      return `${n}rd`;
    default:
      return `${n}th`;
  }
}

export function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

// Initial standings (everyone on the start line) before the server's first
// broadcast arrives.
export function initialStandings(players: PlayerInfo[], lanes: Record<string, number>): StandingEntry[] {
  return players
    .filter((p) => p.id in lanes)
    .map((p) => ({ playerId: p.id, z: 0, finished: false, finishTimeMs: null, connected: p.connected }));
}

type Mode = 'host' | 'player';

// Live standings panel. Host: every racer, big type for a TV, plus a track
// strip with one dot per duck. Player: big "2/6" position badge + top 3
// (and your own row if you're not in it).
export class Leaderboard {
  readonly root: HTMLElement;
  private readonly list: HTMLElement;
  private readonly badge: HTMLElement | null = null;
  private readonly dots = new Map<string, HTMLElement>();

  constructor(
    private readonly mode: Mode,
    private readonly players: PlayerInfo[],
    private readonly localPlayerId: string | null,
  ) {
    this.root = el('div', `leaderboard leaderboard-${mode}`);
    if (mode === 'player') {
      this.badge = el('div', 'lb-badge', '');
      this.root.appendChild(this.badge);
    } else {
      this.root.appendChild(el('div', 'lb-title', 'Live standings'));
    }
    this.list = el('div', 'lb-list');
    this.root.appendChild(this.list);
  }

  // Host only: separate element placed along the bottom of the screen.
  createTrackStrip(): HTMLElement {
    const strip = el('div', 'track-strip');
    strip.appendChild(el('div', 'track-strip-line'));
    strip.appendChild(el('div', 'track-strip-start', 'START'));
    strip.appendChild(el('div', 'track-strip-finish', '🏁'));
    this.players.forEach((p, i) => {
      const dot = el('div', `track-strip-dot ${i % 2 ? 'below' : ''}`);
      dot.style.background = p.color;
      dot.title = p.name;
      dot.appendChild(el('span', 'track-strip-name', escapeHtml(p.name)));
      strip.appendChild(dot);
      this.dots.set(p.id, dot);
    });
    return strip;
  }

  private info(id: string): PlayerInfo | undefined {
    return this.players.find((p) => p.id === id);
  }

  private row(e: StandingEntry, position: number): string {
    const p = this.info(e.playerId);
    const name = escapeHtml(p?.name ?? 'Player');
    const isMe = e.playerId === this.localPlayerId;
    const progress = e.finished
      ? `🏁 ${formatTime(e.finishTimeMs)}`
      : e.connected
        ? `${Math.min(99, Math.floor((e.z / TRACK_LENGTH) * 100))}%`
        : 'left';
    const classes = ['lb-row', position === 1 ? 'leader' : '', isMe ? 'me' : '', e.connected ? '' : 'offline']
      .filter(Boolean)
      .join(' ');
    return `<div class="${classes}">
      <span class="lb-pos">${position}</span>
      <span class="lb-dot" style="background:${p?.color ?? '#fff'}"></span>
      <span class="lb-name">${name}${isMe ? ' (you)' : ''}</span>
      <span class="lb-progress">${progress}</span>
    </div>`;
  }

  update(entries: StandingEntry[]) {
    const total = entries.length;
    if (this.mode === 'host') {
      this.list.innerHTML = entries.map((e, i) => this.row(e, i + 1)).join('');
      for (const e of entries) {
        const dot = this.dots.get(e.playerId);
        if (!dot) continue;
        const pct = Math.min(100, (e.z / TRACK_LENGTH) * 100);
        dot.style.left = `${pct}%`;
        dot.style.opacity = e.connected ? '1' : '0.35';
      }
      return;
    }

    const myIndex = entries.findIndex((e) => e.playerId === this.localPlayerId);
    if (this.badge) {
      this.badge.innerHTML =
        myIndex >= 0 ? `<strong>${ordinal(myIndex + 1)}</strong><span>/ ${total}</span>` : '';
    }
    const shown = entries.slice(0, 3).map((e, i) => this.row(e, i + 1));
    if (myIndex >= 3) shown.push(this.row(entries[myIndex], myIndex + 1));
    this.list.innerHTML = shown.join('');
  }
}

// Countdown number, winner banner and "results in Ns" timer, anchored to
// the server clock via the offset passed in.
export class RaceAnnouncer {
  readonly root: HTMLElement;
  private readonly countdownEl: HTMLElement;
  private readonly bannerEl: HTMLElement;
  private readonly timerEl: HTMLElement;
  private raceEndsAtLocal = 0;

  constructor(mode: Mode) {
    this.root = el('div', `announcer announcer-${mode}`);
    this.countdownEl = el('div', 'countdown-number', '');
    this.bannerEl = el('div', 'winner-banner', '');
    this.bannerEl.style.display = 'none';
    this.timerEl = el('div', 'results-timer', '');
    this.root.append(this.countdownEl, this.bannerEl, this.timerEl);
  }

  // remainingMs > 0 → number; <= 0 → "GO!" flashed for a moment.
  setCountdown(remainingMs: number) {
    if (remainingMs > 0) {
      this.countdownEl.textContent = String(Math.min(3, Math.ceil(remainingMs / 1000)));
      this.countdownEl.style.display = 'flex';
    } else if (remainingMs > -800) {
      this.countdownEl.textContent = 'GO!';
      this.countdownEl.style.display = 'flex';
    } else {
      this.countdownEl.style.display = 'none';
    }
  }

  showWinner(name: string, color: string, raceEndsAtLocal: number) {
    this.bannerEl.innerHTML = `<span class="winner-trophy">🏆</span> <span style="color:${color}">${escapeHtml(name)}</span> wins!`;
    this.bannerEl.style.display = 'block';
    this.raceEndsAtLocal = raceEndsAtLocal;
  }

  tick() {
    if (!this.raceEndsAtLocal) return;
    const secs = Math.max(0, Math.ceil((this.raceEndsAtLocal - Date.now()) / 1000));
    this.timerEl.textContent = `Results in ${secs}s`;
  }
}
