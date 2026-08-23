// Fallback steering for devices without usable gyroscope: touch-drag
// (or arrow keys / mouse-drag on desktop) mapped to the same [-1, 1] range.
export class TouchSteering {
  private steer = 0;
  private dragStartX: number | null = null;
  private keyLeft = false;
  private keyRight = false;
  private readonly disposers: Array<() => void> = [];

  constructor(private readonly target: HTMLElement) {
    const onPointerDown = (e: PointerEvent) => {
      this.dragStartX = e.clientX;
    };
    const onPointerMove = (e: PointerEvent) => {
      if (this.dragStartX === null) return;
      const dx = e.clientX - this.dragStartX;
      this.steer = Math.max(-1, Math.min(1, dx / 120));
    };
    const onPointerUp = () => {
      this.dragStartX = null;
      this.steer = 0;
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') this.keyLeft = true;
      if (e.key === 'ArrowRight') this.keyRight = true;
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') this.keyLeft = false;
      if (e.key === 'ArrowRight') this.keyRight = false;
    };

    this.target.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    this.disposers.push(
      () => this.target.removeEventListener('pointerdown', onPointerDown),
      () => window.removeEventListener('pointermove', onPointerMove),
      () => window.removeEventListener('pointerup', onPointerUp),
      () => window.removeEventListener('keydown', onKeyDown),
      () => window.removeEventListener('keyup', onKeyUp),
    );
  }

  getSteerValue(): number {
    if (this.keyLeft && !this.keyRight) return -1;
    if (this.keyRight && !this.keyLeft) return 1;
    return this.steer;
  }

  dispose() {
    this.disposers.forEach((d) => d());
  }
}
