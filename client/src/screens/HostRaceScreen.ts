import type { ServerMessage, StandingEntry } from '@duckrush/shared';
import { DEFAULT_DUCK_COLOR } from '@duckrush/shared';
import type { Session } from '../net/session';
import { RaceWorld } from '../game/RaceWorld';
import { SpectatorCamera } from '../game/Camera';
import { GameLoop } from '../game/GameLoop';
import { clearOverlay, getOverlay } from '../ui/overlay';
import { initialStandings, Leaderboard, RaceAnnouncer } from '../ui/raceHud';
import { showHostResultsScreen } from './HostResultsScreen';
import { isHostLeft, showMessageScreen } from './MessageScreen';

type CountdownStartMsg = Extract<ServerMessage, { type: 'countdownStart' }>;

// Spectator view for the big screen: no local duck, every racer is a ghost
// fed by the relayed position updates, a broadcast camera frames the pack,
// and the live standings come from the server.
export function showHostRaceScreen(session: Session, msg: CountdownStartMsg) {
  clearOverlay();
  const overlay = getOverlay();
  const canvas = document.getElementById('scene') as HTMLCanvasElement;
  const players = session.room.players;
  const clockOffset = msg.serverNowMs - Date.now();

  const world = new RaceWorld(canvas, msg.seed, players, msg.lanes, true, null);
  const camera = new SpectatorCamera(world.rig.camera);

  const leaderboard = new Leaderboard('host', players, null);
  const announcer = new RaceAnnouncer('host');
  overlay.append(leaderboard.root, leaderboard.createTrackStrip(), announcer.root);

  let standings: StandingEntry[] = initialStandings(players, msg.lanes);
  leaderboard.update(standings);
  let started = false;
  let winnerShown = false;

  function cleanup() {
    loop.stop();
    off();
    world.dispose();
  }

  const off = session.socket.on((m) => {
    if (m.type === 'raceStart') {
      started = true;
    } else if (m.type === 'peerUpdate') {
      world.getGhost(m.playerId).receive(m.x, m.z, m.hdg);
    } else if (m.type === 'standings') {
      standings = m.entries;
      leaderboard.update(standings);
      world.applyStandings(standings);
    } else if (m.type === 'playerFinished') {
      if (!winnerShown && m.rank === 1) {
        winnerShown = true;
        const info = players.find((p) => p.id === m.playerId);
        const localEndsAt = m.raceEndsAtMs - (m.serverNowMs - Date.now());
        announcer.showWinner(info?.name ?? 'Player', info?.color ?? DEFAULT_DUCK_COLOR, localEndsAt);
      }
    } else if (m.type === 'roomUpdate') {
      session.room = m.room;
    } else if (m.type === 'results') {
      cleanup();
      showHostResultsScreen(session, m.ranking);
    } else if (isHostLeft(m)) {
      cleanup();
      showMessageScreen(session, 'Disconnected', m.message);
    }
  });

  const loop = new GameLoop((dt, now) => {
    announcer.setCountdown(msg.startAtMs - (Date.now() + clockOffset));
    announcer.tick();
    if (!started) world.keepGhostsAlive();

    let leaderZ = 0;
    let tailZ = Infinity;
    for (const ghost of world.ghosts.values()) {
      ghost.update(dt, now);
      if (!ghost.isVisible) continue;
      leaderZ = Math.max(leaderZ, ghost.z);
      tailZ = Math.min(tailZ, ghost.z);
    }
    // Once the leader is done, frame the ducks still racing.
    const racingZ = [...world.ghosts.values()]
      .filter((g) => g.isVisible && !standings.find((s) => s.playerId === g.playerId)?.finished)
      .map((g) => g.z);
    if (racingZ.length > 0) {
      leaderZ = Math.max(...racingZ);
      tailZ = Math.min(...racingZ);
    }
    if (!Number.isFinite(tailZ)) tailZ = leaderZ;

    world.trackMeshes.food.update(now);
    camera.update(leaderZ, tailZ, dt);
    world.render();
  });
  loop.start();
}
