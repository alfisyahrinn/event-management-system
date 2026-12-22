import type { EventSettings } from '../types/index.ts';

export type SoundEffectType =
  | 'opening'
  | 'cardEntrance'
  | 'cardSelect'
  | 'spinTick'
  | 'drumroll'
  | 'countdown'
  | 'cardFlip'
  | 'reveal'
  | 'celebration'
  | 'grandPrize'
  | 'closing'
  | 'rfidTko'
  | 'rfidTkno'
  | 'rfidDuplicate'
  | 'rfidError';

class PimAudioManager {
  private ctx: AudioContext | null = null;
  private customUrls: Partial<Record<SoundEffectType, string>> = {};

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  unlock(): boolean {
    const ctx = this.ensureContext();
    if (!ctx) return false;
    try {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      g.gain.value = 0.0001;
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.02);
      return true;
    } catch {
      return false;
    }
  }

  setCustomAudio(type: SoundEffectType, dataUrl: string | undefined) {
    if (!dataUrl) {
      delete this.customUrls[type];
    } else {
      this.customUrls[type] = dataUrl;
    }
  }

  private effectiveGain(settings: EventSettings['audio'], kind: 'music' | 'sfx'): number {
    if (settings.muted) return 0;
    const master = Math.max(0, Math.min(1, settings.masterVolume / 100));
    const sub = Math.max(
      0,
      Math.min(1, (kind === 'music' ? settings.musicVolume : settings.sfxVolume) / 100),
    );
    return master * sub;
  }

  private playTone(
    ctx: AudioContext,
    freq: number,
    startOffset: number,
    duration: number,
    gainVal: number,
    type: OscillatorType = 'triangle',
    endFreq?: number,
  ) {
    if (gainVal <= 0.0005) return;
    const now = ctx.currentTime + startOffset;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainVal, now + Math.min(0.025, duration * 0.25));
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  private playNoiseBurst(
    ctx: AudioContext,
    startOffset: number,
    duration: number,
    gainVal: number,
    filterFreq = 1200,
  ) {
    if (gainVal <= 0.0005) return;
    const bufferSize = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    filter.Q.value = 1.4;
    const gain = ctx.createGain();
    const now = ctx.currentTime + startOffset;
    gain.gain.setValueAtTime(gainVal, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    source.start(now);
    source.stop(now + duration + 0.02);
  }

  play(effect: SoundEffectType, settings: EventSettings['audio'], pitchMultiplier = 1) {
    const vol = this.effectiveGain(
      settings,
      effect === 'opening' || effect === 'closing' ? 'music' : 'sfx',
    );
    if (vol <= 0.001) return;

    const custom = this.customUrls[effect];
    if (custom) {
      const audio = new Audio(custom);
      audio.volume = Math.min(1, vol);
      audio.play().catch(() => {});
      return;
    }

    const ctx = this.ensureContext();
    if (!ctx) return;

    switch (effect) {
      case 'opening': {
        [261.63, 329.63, 392.0, 523.25].forEach((f, i) => {
          this.playTone(ctx, f, i * 0.11, 1.35, vol * 0.22, 'triangle');
        });
        [392.0, 493.88, 587.33, 783.99].forEach((f) => {
          this.playTone(ctx, f, 0.55, 1.6, vol * 0.16, 'sine');
        });
        break;
      }
      case 'cardEntrance': {
        this.playTone(ctx, 220, 0, 0.28, vol * 0.18, 'sine', 660);
        this.playNoiseBurst(ctx, 0, 0.22, vol * 0.08, 1800);
        break;
      }
      case 'cardSelect': {
        this.playTone(ctx, 392.0, 0, 0.12, vol * 0.18, 'triangle', 587.33);
        this.playTone(ctx, 587.33, 0.08, 0.18, vol * 0.16, 'sine', 783.99);
        break;
      }
      case 'spinTick': {
        // Rhythmic mechanical reel tick: pitch & warmth track current reel velocity
        const p = Math.max(0.75, Math.min(1.55, pitchMultiplier));
        const freq = 460 * p;
        const tickGain = vol * (0.11 + (p - 0.75) * 0.07);
        this.playTone(ctx, freq, 0, 0.042, tickGain, 'triangle', freq * 0.78);
        this.playNoiseBurst(ctx, 0, 0.022, tickGain * 0.45, 1600 * p);
        break;
      }
      case 'drumroll': {
        let t = 0;
        let step = 0.18;
        while (t < 1.85) {
          this.playNoiseBurst(ctx, t, 0.065, vol * (0.1 + t * 0.1), 900 + t * 400);
          this.playTone(ctx, 110 + t * 35, t, 0.09, vol * 0.15, 'triangle', 70);
          t += step;
          step = Math.max(0.055, step * 0.9);
        }
        break;
      }
      case 'countdown': {
        // Disabled per user request (no 3-2-1 countdown audio)
        break;
      }
      case 'cardFlip': {
        this.playNoiseBurst(ctx, 0, 0.22, vol * 0.16, 2200);
        this.playTone(ctx, 300, 0, 0.22, vol * 0.18, 'sine', 960);
        break;
      }
      case 'reveal': {
        const chord = [523.25, 659.25, 783.99, 1046.5];
        chord.forEach((f, i) => {
          this.playTone(ctx, f, i * 0.05, 1.4, vol * 0.22, 'triangle');
        });
        this.playTone(ctx, 1318.5, 0.22, 1.2, vol * 0.14, 'sine');
        break;
      }
      case 'celebration': {
        const notes = [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5];
        notes.forEach((f, i) => {
          this.playTone(ctx, f, i * 0.12, 0.55, vol * 0.18, 'triangle');
        });
        break;
      }
      case 'grandPrize': {
        [130.81, 196.0, 261.63].forEach((f) => {
          this.playTone(ctx, f, 0, 1.8, vol * 0.22, 'sawtooth');
        });
        [392.0, 493.88, 587.33, 783.99].forEach((f, i) => {
          this.playTone(ctx, f, 0.35 + i * 0.08, 1.9, vol * 0.2, 'triangle');
        });
        [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => {
          this.playTone(ctx, f, 1.15 + i * 0.06, 2.2, vol * 0.2, 'sine');
        });
        this.playNoiseBurst(ctx, 1.1, 0.6, vol * 0.14, 3400);
        break;
      }
      case 'closing': {
        [392.0, 493.88, 587.33, 783.99, 987.77].forEach((f, i) => {
          this.playTone(ctx, f, i * 0.14, 1.9, vol * 0.18, 'sine');
        });
        break;
      }
      case 'rfidTko': {
        this.playTone(ctx, 659.25, 0, 0.15, vol * 0.26, 'sine');
        this.playTone(ctx, 987.77, 0.12, 0.26, vol * 0.26, 'sine');
        break;
      }
      case 'rfidTkno': {
        this.playTone(ctx, 523.25, 0, 0.16, vol * 0.24, 'sine');
        this.playTone(ctx, 659.25, 0.14, 0.22, vol * 0.22, 'sine');
        break;
      }
      case 'rfidDuplicate': {
        this.playTone(ctx, 440, 0, 0.15, vol * 0.25, 'triangle');
        this.playTone(ctx, 440, 0.18, 0.2, vol * 0.25, 'triangle');
        break;
      }
      case 'rfidError': {
        this.playTone(ctx, 220, 0, 0.22, vol * 0.26, 'sawtooth', 165);
        this.playTone(ctx, 165, 0.22, 0.28, vol * 0.24, 'sawtooth', 120);
        break;
      }
    }
  }
}

export const audioManager = new PimAudioManager();
