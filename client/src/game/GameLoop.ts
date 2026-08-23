// Simple requestAnimationFrame driver with a clamped delta (avoids huge
// physics steps after a tab was backgrounded).
export class GameLoop {
  private rafId: number | null = null;
  private lastTime = 0;

  constructor(private readonly tick: (dt: number, nowMs: number) => void) {}

  start() {
    this.lastTime = performance.now();
    const frame = (now: number) => {
      const dt = Math.min((now - this.lastTime) / 1000, 1 / 20);
      this.lastTime = now;
      this.tick(dt, now);
      this.rafId = requestAnimationFrame(frame);
    };
    this.rafId = requestAnimationFrame(frame);
  }

  stop() {
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    this.rafId = null;
  }
}
