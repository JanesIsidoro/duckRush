import * as THREE from 'three';
import type { TrackData } from '@duckrush/shared';

export interface TrackMeshes {
  group: THREE.Group;
  finishZ: number;
}

// Builds the river/bank/rock/finish-line geometry from deterministic track
// data. Rocks are a single InstancedMesh so a few hundred rocks cost one
// draw call, important for mobile GPU budgets.
export function buildTrack(track: TrackData): TrackMeshes {
  const group = new THREE.Group();

  const riverGeo = new THREE.PlaneGeometry(track.width, track.length + 40, 1, 1);
  const riverMat = new THREE.MeshStandardMaterial({ color: 0x2d7fd1, roughness: 0.35 });
  const river = new THREE.Mesh(riverGeo, riverMat);
  river.rotation.x = -Math.PI / 2;
  river.position.set(0, 0, track.length / 2 - 20);
  group.add(river);

  const bankGeo = new THREE.PlaneGeometry(20, track.length + 40, 1, 1);
  const bankMat = new THREE.MeshStandardMaterial({ color: 0x4caf50, roughness: 0.9 });
  const leftBank = new THREE.Mesh(bankGeo, bankMat);
  leftBank.rotation.x = -Math.PI / 2;
  leftBank.position.set(-track.width / 2 - 10 + 0.05, -0.01, track.length / 2 - 20);
  group.add(leftBank);
  const rightBank = leftBank.clone();
  rightBank.position.x = track.width / 2 + 10 - 0.05;
  group.add(rightBank);

  const rockGeo = new THREE.DodecahedronGeometry(1, 0);
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x7a7a72, roughness: 1 });
  const rockMesh = new THREE.InstancedMesh(rockGeo, rockMat, Math.max(track.rocks.length, 1));
  const dummy = new THREE.Object3D();
  track.rocks.forEach((rock, i) => {
    dummy.position.set(rock.x, rock.radius * 0.5, rock.z);
    dummy.scale.setScalar(rock.radius);
    dummy.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, 0);
    dummy.updateMatrix();
    rockMesh.setMatrixAt(i, dummy.matrix);
  });
  rockMesh.instanceMatrix.needsUpdate = true;
  group.add(rockMesh);

  const finishGeo = new THREE.PlaneGeometry(track.width, 1.5);
  const finishMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.9,
  });
  const finish = new THREE.Mesh(finishGeo, finishMat);
  finish.rotation.x = -Math.PI / 2;
  finish.position.set(0, 0.05, track.length);
  group.add(finish);

  return { group, finishZ: track.length };
}
