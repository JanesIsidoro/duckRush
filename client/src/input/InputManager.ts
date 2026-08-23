import { GyroSteering } from './GyroSteering';
import { TouchSteering } from './TouchSteering';

// Touch/keyboard steering is always available with no permission prompt, so
// it's wired up immediately in the constructor. requestGyro() lets a screen
// upgrade to gyro from a user tap (required on iOS); RaceScreen never has to
// deal with a "no input source yet" state.
export class InputManager {
  private readonly touch: TouchSteering;
  private gyro: GyroSteering | null = null;
  private usingGyro = false;

  constructor(private readonly canvasEl: HTMLElement) {
    this.touch = new TouchSteering(this.canvasEl);
  }

  // Must be called from a user tap/click handler (iOS permission requirement).
  async requestGyro(): Promise<'gyro' | 'touch'> {
    this.gyro = new GyroSteering();
    const granted = await this.gyro.requestPermission();
    if (granted) {
      this.usingGyro = true;
      return 'gyro';
    }
    this.gyro.dispose();
    this.gyro = null;
    return 'touch';
  }

  recalibrate() {
    this.gyro?.recalibrate();
  }

  getSteerValue(): number {
    if (this.usingGyro && this.gyro) return this.gyro.getSteerValue();
    return this.touch.getSteerValue();
  }

  dispose() {
    this.gyro?.dispose();
    this.touch.dispose();
  }
}
