/**
 * Procedural Web Audio API sound engine for "Le Studio des Courbes".
 * Zero external audio files; gracefully unlocks AudioContext on first user gesture.
 */
class AnalysisSoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;

  private slopeOsc: OscillatorNode | null = null;
  private slopeGain: GainNode | null = null;
  private slopeStopTimer: number | null = null;

  private latheOsc: OscillatorNode | null = null;
  private latheGain: GainNode | null = null;
  private latheStopTimer: number | null = null;

  private lastBeepTime = 0;

  private getContext(): AudioContext | null {
    if (this.muted || typeof window === "undefined") return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      try {
        this.ctx = new AudioCtx();
      } catch {
        return null;
      }
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (muted) {
      this.stopContinuous();
    }
  }

  public stopContinuous(): void {
    if (this.slopeGain && this.ctx) {
      this.slopeGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.03);
    }
    if (this.latheGain && this.ctx) {
      this.latheGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.04);
    }
  }

  /**
   * Soft continuous oscillator whose pitch follows the tangent slope f'(x0).
   * Stable pure A4 (440Hz) when f'(x0) = 0.
   */
  public updateSlopeTone(slope: number, active: boolean): void {
    if (!active || this.muted) {
      if (this.slopeGain && this.ctx) {
        this.slopeGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.04);
      }
      return;
    }

    const ctx = this.getContext();
    if (!ctx) return;

    if (!this.slopeOsc || !this.slopeGain) {
      this.slopeOsc = ctx.createOscillator();
      this.slopeGain = ctx.createGain();
      this.slopeOsc.type = "sine";
      this.slopeGain.gain.setValueAtTime(0.0001, ctx.currentTime);
      this.slopeOsc.connect(this.slopeGain);
      this.slopeGain.connect(ctx.destination);
      this.slopeOsc.start();
    }

    const clampedSlope = Math.max(-5, Math.min(5, slope));
    const freq = 440 * Math.pow(2, clampedSlope / 6);
    this.slopeOsc.frequency.setTargetAtTime(freq, ctx.currentTime, 0.03);
    this.slopeGain.gain.setTargetAtTime(0.032, ctx.currentTime, 0.03);

    if (this.slopeStopTimer !== null) {
      window.clearTimeout(this.slopeStopTimer);
    }
    this.slopeStopTimer = window.setTimeout(() => {
      if (this.slopeGain && this.ctx) {
        this.slopeGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.06);
      }
    }, 180);
  }

  /**
   * Harmonic locking chime when continuity is welded or TVI/360° solid is validated.
   */
  public playWeldChime(): void {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const notes = [587.33, 880, 1174.66]; // D5 - A5 - D6
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const t0 = now + idx * 0.045;

      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, t0);

      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.linearRampToValueAtTime(0.085, t0 + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.48);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + 0.52);
    });
  }

  /**
   * Futuristic pottery-wheel hum during 3D revolution angle changes, with chime at 360°.
   */
  public updateLatheHum(angleDeg: number, active: boolean): void {
    if (!active || this.muted) {
      if (this.latheGain && this.ctx) {
        this.latheGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.05);
      }
      return;
    }

    const ctx = this.getContext();
    if (!ctx) return;

    if (!this.latheOsc || !this.latheGain) {
      this.latheOsc = ctx.createOscillator();
      this.latheGain = ctx.createGain();
      this.latheOsc.type = "triangle";
      this.latheGain.gain.setValueAtTime(0.0001, ctx.currentTime);
      this.latheOsc.connect(this.latheGain);
      this.latheGain.connect(ctx.destination);
      this.latheOsc.start();
    }

    const freq = 135 + (angleDeg / 360) * 165;
    this.latheOsc.frequency.setTargetAtTime(freq, ctx.currentTime, 0.03);
    this.latheGain.gain.setTargetAtTime(0.04, ctx.currentTime, 0.03);

    if (this.latheStopTimer !== null) {
      window.clearTimeout(this.latheStopTimer);
    }
    this.latheStopTimer = window.setTimeout(() => {
      if (this.latheGain && this.ctx) {
        this.latheGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.06);
      }
    }, 200);
  }

  /**
   * Crisp blocking beep on angular points (non-differentiability) or domain boundary (x <= 0).
   */
  public playBlockBeep(): void {
    const nowMs = performance.now();
    if (nowMs - this.lastBeepTime < 220) return;
    this.lastBeepTime = nowMs;

    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(210, now);
    osc.frequency.exponentialRampToValueAtTime(125, now + 0.16);

    gain.gain.setValueAtTime(0.07, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + 0.2);
  }
}

export const analysisSound = new AnalysisSoundEngine();
