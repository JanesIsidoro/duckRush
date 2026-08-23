import type { Duck } from './Duck';

export class FinishLine {
  private finished = false;

  constructor(private readonly finishZ: number) {}

  // Returns true the single frame the duck crosses the line.
  check(duck: Duck): boolean {
    if (this.finished) return false;
    if (duck.z >= this.finishZ) {
      this.finished = true;
      return true;
    }
    return false;
  }

  hasFinished(): boolean {
    return this.finished;
  }
}
