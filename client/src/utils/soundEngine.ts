const MUTE_STORAGE_KEY = 'leilao_resenha_muted';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted: boolean;

  constructor() {
    try {
      this.muted = localStorage.getItem(MUTE_STORAGE_KEY) === 'true';
    } catch {
      this.muted = false;
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(val: boolean): void {
    this.muted = val;
    try {
      localStorage.setItem(MUTE_STORAGE_KEY, String(val));
    } catch {
      // ignore storage errors
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  private ensureCtx(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private tone(
    freq: number,
    duration: number,
    type: OscillatorType = 'sine',
    gainPeak = 0.14,
    startDelay = 0,
    endFreq?: number
  ): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;

    const now = ctx.currentTime + startDelay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public playClick(): void {
    this.tone(520, 0.06, 'triangle', 0.08, 0, 620);
  }

  public playBid(bidAmount: number): void {
    // Pitch escalates subtly with bid competition to build adrenaline
    const base = 420 + Math.min(28, bidAmount) * 14;
    this.tone(base, 0.09, 'triangle', 0.15, 0, base * 1.18);
    this.tone(base * 1.5, 0.12, 'sine', 0.1, 0.04);
  }

  public playTick(urgent: boolean): void {
    if (urgent) {
      this.tone(920, 0.07, 'square', 0.09, 0);
      this.tone(1160, 0.07, 'triangle', 0.08, 0.07);
    } else {
      this.tone(660, 0.045, 'sine', 0.06, 0);
    }
  }

  public playGavelWin(): void {
    // Double wooden knock + celebratory chord
    this.tone(180, 0.08, 'triangle', 0.24, 0, 80);
    this.tone(170, 0.09, 'triangle', 0.24, 0.11, 75);
    this.tone(523.25, 0.24, 'triangle', 0.12, 0.18);
    this.tone(659.25, 0.28, 'triangle', 0.12, 0.23);
    this.tone(783.99, 0.36, 'sine', 0.14, 0.28);
  }

  public playNoBid(): void {
    // Comical descending trombone
    this.tone(310, 0.18, 'sawtooth', 0.08, 0, 290);
    this.tone(275, 0.18, 'sawtooth', 0.08, 0.2, 255);
    this.tone(235, 0.34, 'sawtooth', 0.08, 0.4, 185);
  }

  public playRouletteTick(): void {
    this.tone(740, 0.035, 'triangle', 0.07, 0, 580);
  }

  public playThemeReveal(): void {
    this.tone(440, 0.14, 'triangle', 0.12, 0);
    this.tone(554.37, 0.14, 'triangle', 0.12, 0.1);
    this.tone(659.25, 0.16, 'triangle', 0.14, 0.2);
    this.tone(880, 0.4, 'sine', 0.16, 0.3);
  }

  public playEventAlert(): void {
    this.tone(380, 0.14, 'sawtooth', 0.09, 0, 760);
    this.tone(760, 0.22, 'triangle', 0.12, 0.14, 980);
  }

  public playVictoryFanfare(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5];
    const delays = [0, 0.1, 0.2, 0.32, 0.48, 0.6];
    const durs = [0.12, 0.12, 0.14, 0.18, 0.12, 0.55];
    notes.forEach((n, i) => {
      this.tone(n, durs[i], 'triangle', 0.15, delays[i]);
    });
  }
}

export const soundEngine = new SoundEngine();
