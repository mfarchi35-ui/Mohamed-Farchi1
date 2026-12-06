// Procedural Web Audio API sound effects (zero external audio files)

class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public setMuted(m: boolean): void {
    this.muted = m;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  private tone(freq: number, duration: number, type: OscillatorType = 'sine', gain = 0.08, delay = 0): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    amp.gain.setValueAtTime(0.001, now);
    amp.gain.exponentialRampToValueAtTime(gain, now + 0.015);
    amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(amp);
    amp.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public playClick(): void {
    this.tone(540, 0.06, 'triangle', 0.06);
  }

  public playEquip(): void {
    this.tone(330, 0.08, 'triangle', 0.07, 0);
    this.tone(520, 0.12, 'triangle', 0.08, 0.06);
  }

  public playDeliveryDoorbell(): void {
    this.tone(659.25, 0.16, 'sine', 0.1, 0);
    this.tone(523.25, 0.24, 'sine', 0.1, 0.15);
  }

  public playUnbox(): void {
    this.tone(261.63, 0.1, 'triangle', 0.08, 0);
    this.tone(392.0, 0.1, 'triangle', 0.08, 0.07);
    this.tone(523.25, 0.18, 'sine', 0.1, 0.14);
  }

  public playCash(): void {
    this.tone(987.77, 0.08, 'sine', 0.08, 0);
    this.tone(1318.51, 0.18, 'sine', 0.09, 0.07);
  }

  public playMilestone(): void {
    this.tone(523.25, 0.12, 'triangle', 0.09, 0);
    this.tone(659.25, 0.12, 'triangle', 0.09, 0.1);
    this.tone(783.99, 0.14, 'triangle', 0.09, 0.2);
    this.tone(1046.5, 0.28, 'sine', 0.11, 0.3);
  }
}

export const soundEngine = new SoundEngine();
