// Synthesizes a short "quack" via the Web Audio API instead of shipping an
// audio asset file: a pitch-swept oscillator burst (the "honk") layered
// with filtered noise (the rasp), generated entirely at runtime.
export class QuackSynth {
  private ctx: AudioContext | null = null;

  // Must be called from a user-gesture handler (e.g. a button click) before
  // the first play(), to satisfy browser autoplay policies.
  unlock() {
    if (!this.ctx) {
      const Ctor =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;
      this.ctx = new Ctor();
    }
    const ctx = this.ctx;
    if (ctx && ctx.state === 'suspended') {
      void ctx.resume();
    }
  }

  play(volume = 0.6) {
    if (!this.ctx) this.unlock();
    const ctx = this.ctx;
    if (!ctx) return;
    const now = ctx.currentTime;

    // Tonal sweep — the "honk".
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    const oscGain = ctx.createGain();
    osc.connect(oscGain);
    oscGain.connect(ctx.destination);
    osc.frequency.setValueAtTime(820, now);
    osc.frequency.exponentialRampToValueAtTime(190, now + 0.11);
    oscGain.gain.setValueAtTime(0.0001, now);
    oscGain.gain.exponentialRampToValueAtTime(volume, now + 0.012);
    oscGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.15);
    osc.start(now);
    osc.stop(now + 0.17);

    // Filtered noise layer — gives the honk its rasp.
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer(ctx, 0.15);
    const bandpass = ctx.createBiquadFilter();
    bandpass.type = 'bandpass';
    bandpass.frequency.setValueAtTime(1200, now);
    bandpass.frequency.exponentialRampToValueAtTime(400, now + 0.1);
    bandpass.Q.value = 1.2;
    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(0.0001, now);
    noiseGain.gain.exponentialRampToValueAtTime(volume * 0.5, now + 0.01);
    noiseGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.13);
    noise.connect(bandpass);
    bandpass.connect(noiseGain);
    noiseGain.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + 0.15);
  }

  // A short bright "ding" for grabbing food — an ascending sine chime,
  // distinct from the honk so a pickup never reads as a collision.
  playPickup(volume = 0.35) {
    if (!this.ctx) this.unlock();
    const ctx = this.ctx;
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.frequency.setValueAtTime(700, now);
    osc.frequency.exponentialRampToValueAtTime(1400, now + 0.09);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  private noiseBuffer(ctx: AudioContext, duration: number): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }
}

export const quackSynth = new QuackSynth();
