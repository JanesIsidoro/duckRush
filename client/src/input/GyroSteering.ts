const DEAD_ZONE_DEG = 3;
const MAX_TILT_DEG = 35;
const SMOOTHING = 0.2;

type PermissionRequester = {
  requestPermission?: () => Promise<'granted' | 'denied'>;
};

export class GyroSteering {
  private neutralGamma: number | null = null;
  private smoothed = 0;
  private raw = 0;
  private active = false;
  private lastEventAt = 0;

  // Must be called from a user gesture (tap) on iOS 13+.
  async requestPermission(): Promise<boolean> {
    const DOE = window.DeviceOrientationEvent as unknown as PermissionRequester | undefined;
    if (DOE && typeof DOE.requestPermission === 'function') {
      try {
        const result = await DOE.requestPermission();
        if (result !== 'granted') return false;
      } catch {
        return false;
      }
    }
    return this.attach();
  }

  // Attaches the listener and waits briefly to confirm events actually
  // fire (some desktop browsers accept the listener but never emit).
  private attach(): Promise<boolean> {
    return new Promise((resolve) => {
      let resolved = false;
      const handler = (e: DeviceOrientationEvent) => {
        this.onEvent(e);
        if (!resolved) {
          resolved = true;
          this.active = true;
          resolve(true);
        }
      };
      window.addEventListener('deviceorientation', handler);
      this.disposer = () => window.removeEventListener('deviceorientation', handler);
      setTimeout(() => {
        if (!resolved) {
          resolved = true;
          resolve(false);
        }
      }, 800);
    });
  }

  private disposer: (() => void) | null = null;

  private onEvent(e: DeviceOrientationEvent) {
    if (e.gamma === null) return;
    this.lastEventAt = performance.now();
    if (this.neutralGamma === null) {
      this.neutralGamma = e.gamma;
    }
    const delta = e.gamma - this.neutralGamma;
    const magnitude = Math.abs(delta) < DEAD_ZONE_DEG ? 0 : delta;
    const normalized = Math.max(-1, Math.min(1, magnitude / MAX_TILT_DEG));
    this.raw = normalized;
  }

  recalibrate() {
    this.neutralGamma = null;
  }

  isActive(): boolean {
    return this.active && performance.now() - this.lastEventAt < 2000;
  }

  getSteerValue(): number {
    this.smoothed = this.smoothed * (1 - SMOOTHING) + this.raw * SMOOTHING;
    return this.smoothed;
  }

  dispose() {
    this.disposer?.();
    this.disposer = null;
  }
}
