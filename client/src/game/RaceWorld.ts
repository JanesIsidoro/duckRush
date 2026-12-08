import * as THREE from 'three';
import { DEFAULT_DUCK_COLOR, generateTrack } from '@duckrush/shared';
import type { PlayerInfo, StandingEntry, TrackData } from '@duckrush/shared';
import { createSceneRig, type SceneRig } from './SceneSetup';
import { buildTrack, type TrackMeshes } from './TrackBuilder';
import { GhostDuck } from './GhostDuck';
import { NameTag } from './NameTag';

// Everything both the host (spectator) and player race screens share: the
// 3D scene, the track, a ghost duck + name tag for every remote racer,
// placed on its start lane, and the live position numbers on the tags.
export class RaceWorld {
  readonly rig: SceneRig;
  readonly track: TrackData;
  readonly trackMeshes: TrackMeshes;
  readonly ghosts = new Map<string, GhostDuck>();
  private readonly tags = new Map<string, NameTag>();

  constructor(
    canvas: HTMLCanvasElement,
    seed: number,
    private readonly players: PlayerInfo[],
    private readonly lanes: Record<string, number>,
    private readonly screenSpaceTags: boolean,
    private readonly localPlayerId: string | null,
  ) {
    this.rig = createSceneRig(canvas);
    this.track = generateTrack(seed);
    this.trackMeshes = buildTrack(this.track);
    this.rig.scene.add(this.trackMeshes.group);

    for (const p of players) {
      if (p.id === localPlayerId) continue;
      if (!(p.id in lanes)) continue; // wasn't connected when the race started
      this.getGhost(p.id);
    }
  }

  getGhost(playerId: string): GhostDuck {
    let ghost = this.ghosts.get(playerId);
    if (!ghost) {
      const info = this.players.find((p) => p.id === playerId);
      ghost = new GhostDuck(playerId, info?.name ?? 'Player', info?.color ?? DEFAULT_DUCK_COLOR, info);
      ghost.place(this.lanes[playerId] ?? 0, 0);
      this.attachTag(playerId, ghost.mesh, info?.name ?? 'Player', info?.color ?? DEFAULT_DUCK_COLOR);
      this.ghosts.set(playerId, ghost);
      this.rig.scene.add(ghost.mesh);
    }
    return ghost;
  }

  attachTag(playerId: string, mesh: THREE.Object3D, label: string, color: string) {
    // Sort lanes left→right and alternate tag rows so side-by-side ducks'
    // labels don't overlap on the start line.
    const laneOrder = Object.keys(this.lanes).sort((a, b) => this.lanes[a] - this.lanes[b]);
    const idx = laneOrder.indexOf(playerId);
    const row = idx >= 0 ? idx % 3 : 0;
    const tag = new NameTag(label, color, { screenSpace: this.screenSpaceTags, row });
    mesh.add(tag.sprite);
    this.tags.set(playerId, tag);
  }

  applyStandings(entries: StandingEntry[]) {
    entries.forEach((e, i) => this.tags.get(e.playerId)?.setPosition(i + 1, e.finished));
  }

  // Before the race starts there are no samples; keep lined-up ghosts shown.
  keepGhostsAlive() {
    for (const g of this.ghosts.values()) g.keepAlive();
  }

  render() {
    this.rig.renderer.render(this.rig.scene, this.rig.camera);
  }

  dispose() {
    for (const tag of this.tags.values()) tag.dispose();
    this.rig.dispose();
  }
}
