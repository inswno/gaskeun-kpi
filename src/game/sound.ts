// Lightweight Web Audio API sound synthesizer for crisp tabletop feedback
class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(val: boolean): void {
    this.muted = val;
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    return this.muted;
  }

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

  private tone(
    freq: number,
    duration: number,
    type: OscillatorType = 'triangle',
    gainVal = 0.08,
    delay = 0,
    endFreq?: number
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainVal, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public diceRoll(): void {
    for (let i = 0; i < 6; i++) {
      this.tone(180 + Math.random() * 140, 0.045, 'square', 0.03, i * 0.065, 110);
    }
    this.tone(240, 0.09, 'triangle', 0.07, 0.42, 130);
  }

  public step(): void {
    this.tone(360, 0.06, 'triangle', 0.06, 0, 260);
  }

  public correct(): void {
    this.tone(523.25, 0.11, 'triangle', 0.09, 0);
    this.tone(659.25, 0.12, 'triangle', 0.09, 0.08);
    this.tone(783.99, 0.2, 'triangle', 0.1, 0.16);
  }

  public wrong(): void {
    this.tone(220, 0.16, 'sawtooth', 0.055, 0, 170);
    this.tone(165, 0.22, 'sawtooth', 0.05, 0.12, 120);
  }

  public coin(): void {
    this.tone(880, 0.08, 'sine', 0.08, 0);
    this.tone(1174.66, 0.18, 'sine', 0.08, 0.07);
  }

  public alert(): void {
    this.tone(440, 0.1, 'square', 0.04, 0, 380);
    this.tone(330, 0.16, 'square', 0.04, 0.12, 270);
  }

  public tick(): void {
    this.tone(680, 0.028, 'triangle', 0.035, 0, 420);
  }

  public wheelTick(): void {
    this.tone(520 + Math.random() * 120, 0.025, 'square', 0.035, 0, 240);
  }

  public click(): void {
    this.tone(480, 0.04, 'triangle', 0.04, 0, 320);
  }

  public fanfare(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.tone(n, 0.24 + (idx === 3 ? 0.3 : 0), 'triangle', 0.085, idx * 0.11);
    });
  }
}

export const sound = new SoundEngine();
