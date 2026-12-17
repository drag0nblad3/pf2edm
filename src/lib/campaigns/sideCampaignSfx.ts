/**
 * Synthesized Web Audio API feedback cues exclusively for the three standalone
 * side campaigns (Beyond the Frontier, Fightin' 'Round the World, The World Beneath).
 * Isolated from src/lib/sfx.ts so main campaign files remain completely untouched.
 */

const MUTE_STORAGE_KEY = 'pf2edm.sideCampaigns.sfxMuted.v1';

export type SideCampaignSfxKind =
  | 'arenaBell'
  | 'crowdSwell'
  | 'stoneLatch'
  | 'warhorn'
  | 'receiptStamp'
  | 'scoutPing';

class SideCampaignSoundEngine {
  private ctx: AudioContext | null = null;
  private muted: boolean;

  constructor() {
    this.muted = this.readSavedMute();
  }

  private readSavedMute(): boolean {
    if (typeof window === 'undefined') return false;
    try {
      return window.localStorage.getItem(MUTE_STORAGE_KEY) === '1';
    } catch {
      return false;
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(next: boolean): void {
    this.muted = next;
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(MUTE_STORAGE_KEY, next ? '1' : '0');
      } catch {
        // Ignore storage errors in sandboxed iframes
      }
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  private ensureCtx(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    try {
      if (!this.ctx) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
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

  private tone(
    freq: number,
    duration: number,
    type: OscillatorType,
    gainVal: number,
    endFreq?: number,
    delay = 0,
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
      gain.gain.linearRampToValueAtTime(gainVal, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.025);
    } catch {
      // Ignore audio errors in restricted browsers
    }
  }

  public play(kind: SideCampaignSfxKind): void {
    switch (kind) {
      case 'arenaBell':
        // Bright brass boxing bell strike + resonant overtone
        this.tone(880, 0.36, 'triangle', 0.09, 872, 0);
        this.tone(1760, 0.28, 'sine', 0.06, 1740, 0.01);
        this.tone(1318.5, 0.22, 'sine', 0.04, 1310, 0.015);
        break;
      case 'crowdSwell':
        // Warm rising triad fanfare for podiums and big crowd pop
        this.tone(392, 0.14, 'triangle', 0.06, 440, 0);
        this.tone(523.25, 0.16, 'triangle', 0.07, 587.33, 0.1);
        this.tone(659.25, 0.28, 'sine', 0.08, 783.99, 0.2);
        break;
      case 'stoneLatch':
        // Heavy subterranean stone mechanism grind + crisp lock click
        this.tone(115, 0.18, 'sawtooth', 0.05, 82, 0);
        this.tone(170, 0.12, 'triangle', 0.05, 128, 0.1);
        this.tone(420, 0.08, 'square', 0.04, 340, 0.22);
        break;
      case 'warhorn':
        // Deep frontier brass horn for expeditions and siege rallies
        this.tone(196, 0.32, 'sawtooth', 0.055, 196, 0);
        this.tone(293.66, 0.44, 'triangle', 0.075, 293.66, 0.16);
        break;
      case 'scoutPing':
        // Subtle Wayfinder / reconnaissance ping
        this.tone(587.33, 0.09, 'sine', 0.05, 783.99, 0);
        this.tone(880, 0.14, 'sine', 0.045, 987.77, 0.07);
        break;
      case 'receiptStamp':
        // Clean ledger / contract stamp thud
        this.tone(240, 0.07, 'triangle', 0.06, 140, 0);
        this.tone(520, 0.09, 'sine', 0.04, 620, 0.06);
        break;
    }
  }
}

export const sideCampaignSfx = new SideCampaignSoundEngine();

export function playSideCampaignSfx(kind: SideCampaignSfxKind): void {
  sideCampaignSfx.play(kind);
}
