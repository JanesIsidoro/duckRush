import {
  TRACK_LENGTH,
  RACE_UPDATE_HZ,
  DEFAULT_DUCK_COLOR,
  FORWARD_SPEED,
  FINISH_COAST_DECAY,
} from '@duckrush/shared';
import type { ServerMessage } from '@duckrush/shared';
import type { Session } from '../net/session';
import type { InputManager } from '../input/InputManager';
import { RaceWorld } from '../game/RaceWorld';
import { Duck } from '../game/Duck';
import { CollisionSystem } from '../game/Collision';
import { FoodSystem } from '../game/FoodSystem';
import { checkDuckCollisions } from '../game/DuckCollision';
import { ChaseCamera } from '../game/Camera';
import { FinishLine } from '../game/FinishLine';
import { GameLoop } from '../game/GameLoop';
import { quackSynth } from '../audio/QuackSynth';
import { clearOverlay, el, getOverlay } from '../ui/overlay';
import { initialStandings, Leaderboard, ordinal, RaceAnnouncer } from '../ui/raceHud';
import { showResultsScreen } from './ResultsScreen';
import { isHostLeft, showMessageScreen } from './MessageScreen';

type CountdownStartMsg = Extract<ServerMessage, { type: 'countdownStart' }>;

// Built as soon as the countdown starts: every duck is shown lined up side
// by side on the start line, frozen until the server's raceStart arrives.
export function showRaceScreen(session: Session, msg: CountdownStartMsg, input: InputManager) {
  clearOverlay();
  const overlay = getOverlay();
  const canvas = document.getElementById('scene') as HTMLCanvasElement;
  const players = session.room.players;
  const clockOffset = msg.serverNowMs - Date.now();

  const progressTrack = el('div', 'progress-bar-track');
  const progressFill = el('div', 'progress-bar-fill');
  progressTrack.appendChild(progressFill);
  overlay.appendChild(progressTrack);

  const hitFlash = el('div', 'hit-flash');
  overlay.appendChild(hitFlash);
  let hitFlashTimeout: number | undefined;

  const boostFlash = el('div', 'boost-flash');
  overlay.appendChild(boostFlash);
  let boostFlashTimeout: number | undefined;

  const leaderboard = new Leaderboard('player', players, session.playerId);
  const announcer = new RaceAnnouncer('player');
  overlay.append(leaderboard.root, announcer.root);

  const waitingBanner = el('div', 'finished-banner', '');
  waitingBanner.style.display = 'none';
  overlay.appendChild(waitingBanner);

  const world = new RaceWorld(canvas, msg.seed, players, msg.lanes, false, session.playerId);

  const ownInfo = players.find((p) => p.id === session.playerId);
  const ownColor = ownInfo?.color ?? DEFAULT_DUCK_COLOR;
  const duck = new Duck(0, ownColor, ownInfo, msg.lanes[session.playerId] ?? 0);
  world.rig.scene.add(duck.mesh);
  world.attachTag(session.playerId, duck.mesh, 'YOU', ownColor);

  const collisions = new CollisionSystem(world.track.rocks);
  const foodSystem = new FoodSystem(world.track.food);
  const finishLine = new FinishLine(world.trackMeshes.finishZ);
  const chaseCam = new ChaseCamera(world.rig.camera);

  const standings0 = initialStandings(players, msg.lanes);
  leaderboard.update(standings0);

  let started = false;
  let raceStartPerf = 0;
  let hasFinished = false;
  let winnerShown = false;
  let coastSpeed = 0;
  let lastSendAt = 0;
  const sendIntervalMs = 1000 / RACE_UPDATE_HZ;

  function cleanup() {
    loop.stop();
    offMessages();
    input.dispose();
    world.dispose();
  }

  const offMessages = session.socket.on((m) => {
    if (m.type === 'raceStart') {
      started = true;
      raceStartPerf = performance.now();
    } else if (m.type === 'peerUpdate') {
      world.getGhost(m.playerId).receive(m.x, m.z, m.hdg);
      if (m.hit) quackSynth.play(0.3);
    } else if (m.type === 'standings') {
      leaderboard.update(m.entries);
      world.applyStandings(m.entries);
    } else if (m.type === 'playerFinished') {
      const localEndsAt = m.raceEndsAtMs - (m.serverNowMs - Date.now());
      if (!winnerShown && m.rank === 1) {
        winnerShown = true;
        const info = players.find((p) => p.id === m.playerId);
        const name = m.playerId === session.playerId ? 'You' : (info?.name ?? 'Player');
        announcer.showWinner(name, info?.color ?? DEFAULT_DUCK_COLOR, localEndsAt);
      }
      if (m.playerId === session.playerId) {
        waitingBanner.innerHTML = `🏁 You finished <strong>${ordinal(m.rank)}</strong>! Waiting for others…`;
        waitingBanner.style.display = 'block';
      }
    } else if (m.type === 'roomUpdate') {
      session.room = m.room;
    } else if (m.type === 'results') {
      cleanup();
      showResultsScreen(session, m.ranking);
    } else if (isHostLeft(m)) {
      cleanup();
      showMessageScreen(session, 'Race over', m.message);
    }
  });

  const loop = new GameLoop((dt, now) => {
    announcer.setCountdown(msg.startAtMs - (Date.now() + clockOffset));
    announcer.tick();

    if (!started) {
      world.keepGhostsAlive();
    } else if (!hasFinished) {
      const steer = input.getSteerValue();
      duck.update(dt, steer, now);

      const rockHit = collisions.check(duck, now);
      const duckHit = !rockHit && checkDuckCollisions(duck, world.ghosts.values(), now);
      const hit = rockHit || duckHit;
      if (hit) {
        quackSynth.play(0.6);
        hitFlash.classList.add('active');
        window.clearTimeout(hitFlashTimeout);
        hitFlashTimeout = window.setTimeout(() => hitFlash.classList.remove('active'), 150);
      }

      const eatenFood = foodSystem.check(duck);
      if (eatenFood !== null) {
        duck.applyFoodBoost(now);
        world.trackMeshes.food.hide(eatenFood);
        quackSynth.playPickup();
        boostFlash.classList.add('active');
        window.clearTimeout(boostFlashTimeout);
        boostFlashTimeout = window.setTimeout(() => boostFlash.classList.remove('active'), 250);
      }

      progressFill.style.width = `${Math.min(100, (duck.z / TRACK_LENGTH) * 100)}%`;

      if (finishLine.check(duck)) {
        hasFinished = true;
        coastSpeed = FORWARD_SPEED * 0.6;
        waitingBanner.textContent = '🏁 Finished! Waiting for others…';
        waitingBanner.style.display = 'block';
        // Send one last position first so the server has seen us reach the line.
        sendUpdate(now, false);
        session.socket.send({ type: 'finish' });
      } else if (now - lastSendAt >= sendIntervalMs) {
        sendUpdate(now, hit);
      }
    } else {
      if (coastSpeed > 0.05) {
        // Glide forward into the lake instead of stopping dead on the line.
        duck.coastForward(coastSpeed * dt, now);
        coastSpeed *= Math.max(0, 1 - dt * FINISH_COAST_DECAY);
      }
      // Keep broadcasting so the host and others still see us in the lake.
      if (now - lastSendAt >= sendIntervalMs) sendUpdate(now, false);
    }

    world.trackMeshes.food.update(now);
    for (const ghost of world.ghosts.values()) ghost.update(dt, now);

    chaseCam.update(duck, dt);
    world.render();
  });

  function sendUpdate(now: number, hit: boolean) {
    lastSendAt = now;
    session.socket.send({
      type: 'raceUpdate',
      t: now - raceStartPerf,
      x: duck.x,
      z: duck.z,
      hdg: duck.heading,
      hit,
    });
  }

  // Start the chase camera right behind our duck on the start line.
  world.rig.camera.position.set(duck.x * 0.6, 6, duck.z - 9);
  loop.start();
}
