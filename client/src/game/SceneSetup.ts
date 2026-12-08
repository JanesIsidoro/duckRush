import * as THREE from 'three';

export interface SceneRig {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  resize: () => void;
  dispose: () => void;
}

// One renderer per canvas for the page's lifetime: "Play again" builds a
// new scene for each race, and re-creating WebGLRenderers on the same canvas
// is fragile (they would share one GL context).
let sharedRenderer: THREE.WebGLRenderer | null = null;

function getRenderer(canvas: HTMLCanvasElement): THREE.WebGLRenderer {
  if (sharedRenderer && sharedRenderer.domElement === canvas) return sharedRenderer;
  sharedRenderer = new THREE.WebGLRenderer({
    canvas,
    antialias: false,
    powerPreference: 'high-performance',
  });
  sharedRenderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  sharedRenderer.shadowMap.enabled = false;
  return sharedRenderer;
}

export function createSceneRig(canvas: HTMLCanvasElement): SceneRig {
  const renderer = getRenderer(canvas);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x8fd3ff);
  scene.fog = new THREE.Fog(0x8fd3ff, 40, 140);

  const camera = new THREE.PerspectiveCamera(
    62,
    window.innerWidth / window.innerHeight,
    0.1,
    500,
  );

  const hemi = new THREE.HemisphereLight(0xffffff, 0x2a5f3a, 1.1);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffffff, 1.4);
  sun.position.set(20, 30, 10);
  scene.add(sun);

  function resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
  }
  resize();
  window.addEventListener('resize', resize);

  function dispose() {
    window.removeEventListener('resize', resize);
    scene.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      mesh.geometry?.dispose();
      const mat = mesh.material as THREE.Material | THREE.Material[] | undefined;
      if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
      else mat?.dispose();
    });
    renderer.renderLists.dispose();
  }

  return { renderer, scene, camera, resize, dispose };
}
