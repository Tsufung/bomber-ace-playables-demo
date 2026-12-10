/**
 * Zero-dependency Web Audio API procedural sound synthesizer.
 * Obeys YouTube Playables `onAudioEnabledChange`, `onPause`, and `onResume` immediately.
 */
export class SoundEngine {
  private ctx: AudioContext | null = null;
  private systemAudioEnabled = true;
  private paused = false;

  private getContext(): AudioContext | null {
    if (!this.systemAudioEnabled || this.paused) return null;
    if (!this.ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public setSystemAudioEnabled(enabled: boolean): void {
    this.systemAudioEnabled = enabled;
    if (!enabled && this.ctx && this.ctx.state === 'running') {
      void this.ctx.suspend();
    } else if (enabled && !this.paused && this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
    if (paused && this.ctx && this.ctx.state === 'running') {
      void this.ctx.suspend();
    } else if (!paused && this.systemAudioEnabled && this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  private tone(
    f0: number,
    f1: number,
    dur: number,
    type: OscillatorType = 'triangle',
    vol = 0.08
  ): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f0, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(25, f1), now + dur);

    gain.gain.setValueAtTime(0.0008, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + dur);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  public playClick(): void {
    this.tone(540, 800, 0.06, 'sine', 0.07);
  }

  public playBombPlace(): void {
    this.tone(240, 120, 0.09, 'triangle', 0.1);
  }

  public playPowerUp(): void {
    this.tone(520, 880, 0.1, 'sine', 0.09);
    setTimeout(() => this.tone(780, 1180, 0.14, 'triangle', 0.09), 70);
  }

  public playExplosion(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const dur = 0.34;
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 1.7);
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(620, ctx.currentTime);
    filter.frequency.exponentialRampToValueAtTime(75, ctx.currentTime + dur);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.2, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start();
  }

  public playKnockout(): void {
    this.tone(360, 110, 0.28, 'sawtooth', 0.1);
  }

  public playStageClear(): void {
    const notes = [523, 659, 784, 1046];
    notes.forEach((n, i) => {
      setTimeout(() => this.tone(n, n * 1.03, 0.2, 'triangle', 0.09), i * 95);
    });
  }
}
