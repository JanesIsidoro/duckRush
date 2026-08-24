import {
  generateTrack,
  TRACK_LENGTH,
  RACE_UPDATE_HZ,
  DEFAULT_DUCK_COLOR,
  FORWARD_SPEED,
  FINISH_COAST_DECAY,
} from '@duckrush/shared';
import type { ServerMessage } from '@duckrush/shared';
import type { Session } from '../net/session';
import type { InputManager } from '../input/InputManager';
import { createSceneRig } from '../game/SceneSetup';
import { buildTrack } from '../game/TrackBuilder';
import { Duck } from '../game/Duck';
import { GhostDuck } from '../game/GhostDuck';
import { CollisionSystem } from '../game/Collision';
import { FoodSystem } from '../game/FoodSystem';
import { checkDuckCollisions } from '../game/DuckCollision';
import { ChaseCamera } from '../game/Camera';
import { FinishLine } from '../game/FinishLine';
import { GameLoop } from '../game/GameLoop';
import { quackSynth } from '../audio/QuackSynth';
import { clearOverlay, el, getOverlay } from '../ui/overlay';
import { showResultsScreen } from './ResultsScreen';

type RaceStartMsg = Extract<ServerMessage, { type: 'raceStart' }>;

export function showRaceScreen(session: Session, msg: RaceStartMsg, input: InputManager) {
  clearOverlay();
  const overlay = getOverlay();
  const canvas = document.getElementById('scene') as HTMLCanvasElement;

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

  const waitingBanner = el('div', 'hud', 'Finished! Waiting for others…');
  waitingBanner.style.top = 'auto';
  waitingBanner.style.bottom = 'max(20px, env(safe-area-inset-bottom))';
  waitingBanner.style.display = 'none';
  overlay.appendChild(waitingBanner);

  const rig = createSceneRig(canvas);
  const track = generateTrack(msg.seed);
  const trackMeshes = buildTrack(track);
  rig.scene.add(trackMeshes.group);

  const ownInfo = session.room.players.find((p) => p.id === session.playerId);
  const duck = new Duck(0, ownInfo?.color ?? DEFAULT_DUCK_COLOR, ownInfo);
  rig.scene.add(duck.mesh);

  const ghosts = new Map<string, GhostDuck>();
  function getGhost(playerId: string): GhostDuck {
    let ghost = ghosts.get(playerId);
    if (!ghost) {
      const info = session.room.players.find((p) => p.id === playerId);
      ghost = new GhostDuck(playerId, info?.name ?? 'Player', info?.color ?? DEFAULT_DUCK_COLOR, info);
      ghosts.set(playerId, ghost);
      rig.scene.add(ghost.mesh);
    }
    return ghost;
  }

  const collisions = new CollisionSystem(track.rocks);
  const foodSystem = new FoodSystem(track.food);
  const finishLine = new FinishLine(trackMeshes.finishZ);
  const chaseCam = new ChaseCamera(rig.camera);

  const raceStartPerf = performance.now();
  let hasFinished = false;
  let coastSpeed = 0;
  let lastSendAt = 0;
  const sendIntervalMs = 1000 / RACE_UPDATE_HZ;

  const offMessages = session.socket.on((m) => {
    if (m.type === 'peerUpdate') {
      getGhost(m.playerId).receive(m.x, m.z, m.hdg);
      if (m.hit) quackSynth.play(0.3);
    } else if (m.type === 'roomUpdate') {
      session.room = m.room;
    } else if (m.type === 'results') {
      loop.stop();
      offMessages();
      input.dispose();
      rig.dispose();
      showResultsScreen(session, m.ranking);
    }
  });

  const loop = new GameLoop((dt, now) => {
    if (!hasFinished) {
      const steer = input.getSteerValue();
      duck.update(dt, steer, now);

      const rockHit = collisions.check(duck, now);
      const duckHit = !rockHit && checkDuckCollisions(duck, ghosts.values(), now);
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
        trackMeshes.food.hide(eatenFood);
        quackSynth.playPickup();
        boostFlash.classList.add('active');
        window.clearTimeout(boostFlashTimeout);
        boostFlashTimeout = window.setTimeout(() => boostFlash.classList.remove('active'), 250);
      }

      progressFill.style.width = `${Math.min(100, (duck.z / TRACK_LENGTH) * 100)}%`;

      if (now - lastSendAt >= sendIntervalMs) {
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

      if (finishLine.check(duck)) {
        hasFinished = true;
        coastSpeed = FORWARD_SPEED * 0.6;
        waitingBanner.style.display = 'block';
        session.socket.send({ type: 'finish', finishTimeMs: now - raceStartPerf });
      }
    } else if (coastSpeed > 0.05) {
      // Glide forward into the lake instead of stopping dead on the line.
      duck.coastForward(coastSpeed * dt, now);
      coastSpeed *= Math.max(0, 1 - dt * FINISH_COAST_DECAY);
    }

    trackMeshes.food.update(now);
    for (const ghost of ghosts.values()) ghost.update(dt, now);

    chaseCam.update(duck, dt);
    rig.renderer.render(rig.scene, rig.camera);
  });
  loop.start();
}
