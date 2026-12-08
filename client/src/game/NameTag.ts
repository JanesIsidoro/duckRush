import * as THREE from 'three';

const CANVAS_W = 512;
const CANVAS_H = 128;
const TAG_HEIGHT = 2.1; // above the duck's origin (clears hats)

// Floating "#2 Name" pill above a duck so everyone can tell who is who.
// Rendered to a canvas texture on a Sprite (always faces the camera), drawn
// on top of scenery so rocks/trees never hide it. The canvas is only
// redrawn when the text actually changes.
export class NameTag {
  readonly sprite: THREE.Sprite;
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly texture: THREE.CanvasTexture;
  private position: number | null = null;
  private finished = false;

  // screenSpace: constant on-screen size regardless of distance (host TV
  // view). row: stacks tags of neighbouring ducks at different heights so
  // they don't cover each other when ducks are side by side.
  constructor(
    private readonly label: string,
    private readonly color: string,
    opts: { screenSpace?: boolean; row?: number } = {},
  ) {
    this.canvas = document.createElement('canvas');
    this.canvas.width = CANVAS_W;
    this.canvas.height = CANVAS_H;
    this.ctx = this.canvas.getContext('2d')!;
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    const material = new THREE.SpriteMaterial({
      map: this.texture,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      sizeAttenuation: !opts.screenSpace,
    });
    this.sprite = new THREE.Sprite(material);
    this.sprite.renderOrder = 999;
    this.sprite.position.y = TAG_HEIGHT;
    if (opts.screenSpace) {
      this.sprite.scale.set(0.26, 0.065, 1);
    } else {
      this.sprite.scale.set(2.8, 0.7, 1);
    }
    // Sprite.center shifts the sprite in its own (screen) units: each row
    // sits one tag-height above the previous one.
    this.sprite.center.set(0.5, -(opts.row ?? 0) * 0.85);
    this.draw();
  }

  setPosition(position: number | null, finished = false) {
    if (position === this.position && finished === this.finished) return;
    this.position = position;
    this.finished = finished;
    this.draw();
  }

  private draw() {
    const { ctx } = this;
    ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
    const prefix = this.finished ? '🏁 ' : '';
    const pos = this.position !== null ? `${this.position}. ` : '';
    const text = `${prefix}${pos}${this.label}`;

    ctx.font = 'bold 58px system-ui, -apple-system, Segoe UI, Roboto, sans-serif';
    const textW = Math.min(ctx.measureText(text).width, CANVAS_W - 70);
    const pillW = textW + 60;
    const pillH = 92;
    const x = (CANVAS_W - pillW) / 2;
    const y = (CANVAS_H - pillH) / 2;

    ctx.fillStyle = 'rgba(10, 20, 30, 0.82)';
    ctx.strokeStyle = this.color;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.roundRect(x, y, pillW, pillH, pillH / 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, CANVAS_W / 2, CANVAS_H / 2 + 3, CANVAS_W - 70);
    this.texture.needsUpdate = true;
  }

  dispose() {
    this.texture.dispose();
    this.sprite.material.dispose();
  }
}
