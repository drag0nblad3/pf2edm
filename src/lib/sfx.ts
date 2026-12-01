class SoundEngine {
  private ctx: AudioContext | null = null;
  public muted = false;

  private ensureCtx(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    try {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType = 'triangle',
    gainVal = 0.08,
    endFreq?: number,
    delay = 0
  ) {
    try {
      const ctx = this.ensureCtx();
      if (!ctx) return;
      const now = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (endFreq !== undefined) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
      }
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(gainVal, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    } catch {
      // Ignore audio playback errors in restricted contexts
    }
  }

  public diceRoll() {
    this.playTone(260, 0.05, 'triangle', 0.05, 190, 0);
    this.playTone(340, 0.05, 'triangle', 0.04, 240, 0.05);
    this.playTone(310, 0.06, 'sine', 0.05, 420, 0.11);
  }

  public step() {
    this.playTone(150, 0.06, 'sine', 0.05, 95);
  }

  public hit() {
    this.playTone(220, 0.11, 'sawtooth', 0.06, 90);
    this.playTone(440, 0.08, 'triangle', 0.05, 180, 0.02);
  }

  public crit() {
    this.playTone(523.25, 0.14, 'triangle', 0.08, 523.25, 0);
    this.playTone(659.25, 0.16, 'triangle', 0.08, 659.25, 0.07);
    this.playTone(783.99, 0.24, 'sine', 0.09, 1046.5, 0.14);
  }

  public miss() {
    this.playTone(210, 0.12, 'sine', 0.04, 130);
  }

  public shieldBlock() {
    this.playTone(320, 0.16, 'square', 0.05, 160);
    this.playTone(640, 0.18, 'triangle', 0.05, 380, 0.01);
  }

  public spell() {
    this.playTone(380, 0.18, 'sine', 0.06, 760);
    this.playTone(570, 0.22, 'triangle', 0.05, 880, 0.06);
  }

  public heal() {
    this.playTone(440, 0.16, 'sine', 0.06, 554.37);
    this.playTone(659.25, 0.22, 'sine', 0.06, 880, 0.08);
  }

  public victory() {
    this.playTone(392, 0.15, 'triangle', 0.07, 392, 0);
    this.playTone(493.88, 0.15, 'triangle', 0.07, 493.88, 0.12);
    this.playTone(587.33, 0.18, 'triangle', 0.08, 587.33, 0.24);
    this.playTone(783.99, 0.34, 'sine', 0.09, 783.99, 0.36);
  }
}

export const sfx = new SoundEngine();

export function playSfx(
  kind: 'hit' | 'crit' | 'miss' | 'heal' | 'move' | 'click' | 'victory' | 'spell' | 'shieldBlock'
) {
  switch (kind) {
    case 'hit': sfx.hit(); break;
    case 'crit': sfx.crit(); break;
    case 'miss': sfx.miss(); break;
    case 'heal': sfx.heal(); break;
    case 'move': sfx.step(); break;
    case 'click': sfx.diceRoll(); break;
    case 'victory': sfx.victory(); break;
    case 'spell': sfx.spell(); break;
    case 'shieldBlock': sfx.shieldBlock(); break;
  }
}

