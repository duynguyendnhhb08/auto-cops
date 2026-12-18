import type { SfxType, SupportedLanguage } from '../types/storyboard';

class CrimeAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private voiceGain: GainNode | null = null;
  private mediaDest: MediaStreamAudioDestinationNode | null = null;
  private ambientOsc: OscillatorNode | null = null;
  private ambientGain: GainNode | null = null;
  private activeVoiceSource: AudioBufferSourceNode | null = null;
  private voiceBufferCache = new Map<string, AudioBuffer>();
  private volume = 0.75;
  private muted = false;

  ensureContext(): AudioContext {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 1.0;
      this.masterGain.connect(this.ctx.destination);

      this.mediaDest = this.ctx.createMediaStreamDestination();
      this.masterGain.connect(this.mediaDest);

      // Separate SFX gain (so mute SFX button doesn't mute AI voiceover!)
      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = this.muted ? 0 : this.volume;
      this.sfxGain.connect(this.masterGain);

      // Dedicated AI Voiceover gain (clear & prominent over ambient/SFX)
      this.voiceGain = this.ctx.createGain();
      this.voiceGain.gain.value = 1.15;
      this.voiceGain.connect(this.masterGain);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  async resumeContext(): Promise<AudioContext> {
    const ctx = this.ensureContext();
    if (ctx.state === 'suspended') {
      try {
        await ctx.resume();
      } catch {
        // ignore
      }
    }
    return ctx;
  }

  getAudioStream(): MediaStream {
    this.ensureContext();
    return this.mediaDest!.stream;
  }

  /**
   * Creates a fresh MediaStreamAudioDestinationNode dedicated to a single video export.
   * Stopping its tracks after export will NEVER kill audio for subsequent exports!
   */
  async createExportAudioStream(): Promise<{ stream: MediaStream; cleanup: () => void }> {
    const ctx = await this.resumeContext();
    const dest = ctx.createMediaStreamDestination();
    this.masterGain!.connect(dest);

    // Connect a near-silent constant keep-alive oscillator so MediaRecorder's audio encoder
    // ALWAYS receives continuous PCM samples even during brief silences between scenes.
    const keepAliveOsc = ctx.createOscillator();
    const keepAliveGain = ctx.createGain();
    keepAliveOsc.frequency.value = 1;
    keepAliveGain.gain.value = 0.00001;
    keepAliveOsc.connect(keepAliveGain);
    keepAliveGain.connect(dest);
    keepAliveOsc.start();

    let cleaned = false;
    const cleanup = () => {
      if (cleaned) return;
      cleaned = true;
      try {
        keepAliveOsc.stop();
        keepAliveOsc.disconnect();
        keepAliveGain.disconnect();
      } catch {
        // ignore
      }
      try {
        this.masterGain?.disconnect(dest);
      } catch {
        // ignore
      }
      dest.stream.getTracks().forEach((t) => {
        try {
          t.stop();
        } catch {
          // ignore
        }
      });
    };

    return { stream: dest.stream, cleanup };
  }

  setVolume(v: number) {
    this.volume = Math.max(0, Math.min(1, v));
    if (this.sfxGain && !this.muted) {
      this.sfxGain.gain.value = this.volume;
    }
  }

  setMuted(m: boolean) {
    this.muted = m;
    if (this.sfxGain) {
      this.sfxGain.gain.value = this.muted ? 0 : this.volume;
    }
  }

  clearVoiceBufferCache() {
    this.stopVoice();
    this.voiceBufferCache.clear();
  }

  async loadVoiceBuffer(url: string): Promise<AudioBuffer> {
    const cached = this.voiceBufferCache.get(url);
    if (cached) return cached;
    const ctx = this.ensureContext();
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Không tải được audio voice (${res.status})`);
    const arrayBuf = await res.arrayBuffer();
    const audioBuf = await ctx.decodeAudioData(arrayBuf.slice(0));
    this.voiceBufferCache.set(url, audioBuf);
    return audioBuf;
  }

  stopVoice() {
    if (this.activeVoiceSource) {
      try {
        this.activeVoiceSource.stop();
        this.activeVoiceSource.disconnect();
      } catch {
        // ignore
      }
      this.activeVoiceSource = null;
    }
  }

  async playVoiceUrl(url: string, offsetSec = 0): Promise<number> {
    this.stopVoice();
    const ctx = this.ensureContext();
    const buffer = await this.loadVoiceBuffer(url);
    const safeOffset = Math.max(0, Math.min(buffer.duration - 0.05, offsetSec));
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.connect(this.voiceGain!);
    src.start(0, safeOffset);
    this.activeVoiceSource = src;
    src.onended = () => {
      if (this.activeVoiceSource === src) {
        this.activeVoiceSource = null;
      }
    };
    return buffer.duration;
  }

  startAmbientDrone() {
    const ctx = this.ensureContext();
    if (this.ambientOsc) return;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.value = 55;
    filter.type = 'lowpass';
    filter.frequency.value = 140;
    gain.gain.value = 0.055;
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain!);
    osc.start();
    this.ambientOsc = osc;
    this.ambientGain = gain;
  }

  stopAmbientDrone() {
    if (this.ambientOsc) {
      try {
        this.ambientOsc.stop();
        this.ambientOsc.disconnect();
      } catch {
        // ignore
      }
      this.ambientOsc = null;
    }
    if (this.ambientGain) {
      this.ambientGain.disconnect();
      this.ambientGain = null;
    }
  }

  private createNoiseBuffer(ctx: AudioContext, durationSec: number): AudioBuffer {
    const sampleRate = ctx.sampleRate;
    const length = Math.max(1, Math.floor(sampleRate * durationSec));
    const buffer = ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  playSfx(type: SfxType, duration = 2.0) {
    const ctx = this.ensureContext();
    const now = ctx.currentTime;
    const out = this.sfxGain!;

    if (type === 'siren') {
      const dur = Math.max(1.2, Math.min(6, duration));
      const osc = ctx.createOscillator();
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      const gain = ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(760, now);

      lfo.type = 'sine';
      lfo.frequency.setValueAtTime(1.4, now);
      lfoGain.gain.setValueAtTime(270, now);

      lfo.connect(lfoGain);
      lfoGain.connect(osc.frequency);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.18, now + 0.15);
      gain.gain.setValueAtTime(0.18, now + dur - 0.3);
      gain.gain.linearRampToValueAtTime(0.001, now + dur);

      osc.connect(gain);
      gain.connect(out);
      osc.start(now);
      lfo.start(now);
      osc.stop(now + dur);
      lfo.stop(now + dur);
    } else if (type === 'radio') {
      // Police walkie-talkie chirp + static squelch
      const noise = ctx.createBufferSource();
      noise.buffer = this.createNoiseBuffer(ctx, 0.35);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 2100;
      bp.Q.value = 3;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.18, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
      noise.connect(bp);
      bp.connect(g);
      g.connect(out);
      noise.start(now);

      const beep = ctx.createOscillator();
      const bg = ctx.createGain();
      beep.type = 'sine';
      beep.frequency.setValueAtTime(1480, now + 0.03);
      beep.frequency.setValueAtTime(1920, now + 0.1);
      bg.gain.setValueAtTime(0.12, now + 0.03);
      bg.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      beep.connect(bg);
      bg.connect(out);
      beep.start(now + 0.03);
      beep.stop(now + 0.23);
    } else if (type === 'gunshot') {
      // Punchy transient noise + sub impact
      const noise = ctx.createBufferSource();
      noise.buffer = this.createNoiseBuffer(ctx, 0.45);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(3200, now);
      lp.frequency.exponentialRampToValueAtTime(220, now + 0.4);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.65, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
      noise.connect(lp);
      lp.connect(g);
      g.connect(out);
      noise.start(now);

      const sub = ctx.createOscillator();
      const sg = ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(150, now);
      sub.frequency.exponentialRampToValueAtTime(32, now + 0.18);
      sg.gain.setValueAtTime(0.55, now);
      sg.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
      sub.connect(sg);
      sg.connect(out);
      sub.start(now);
      sub.stop(now + 0.21);
    } else if (type === 'taser') {
      const dur = Math.max(0.6, Math.min(2.2, duration));
      const osc = ctx.createOscillator();
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      const bp = ctx.createBiquadFilter();
      const g = ctx.createGain();

      osc.type = 'sawtooth';
      osc.frequency.value = 115;
      lfo.type = 'square';
      lfo.frequency.value = 26;
      lfoGain.gain.value = 95;
      lfo.connect(lfoGain);
      lfoGain.connect(osc.frequency);

      bp.type = 'highpass';
      bp.frequency.value = 900;

      g.gain.setValueAtTime(0.26, now);
      g.gain.setValueAtTime(0.26, now + dur - 0.1);
      g.gain.linearRampToValueAtTime(0.001, now + dur);

      osc.connect(bp);
      bp.connect(g);
      g.connect(out);
      osc.start(now);
      lfo.start(now);
      osc.stop(now + dur);
      lfo.stop(now + dur);
    } else if (type === 'handcuffs') {
      // Triple metallic ratchet clicks
      [0, 0.12, 0.22].forEach((offset) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(3400 + offset * 1200, now + offset);
        osc.frequency.exponentialRampToValueAtTime(1200, now + offset + 0.05);
        g.gain.setValueAtTime(0.2, now + offset);
        g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.06);
        osc.connect(g);
        g.connect(out);
        osc.start(now + offset);
        osc.stop(now + offset + 0.065);
      });
    } else if (type === 'car_screech') {
      const osc = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const bp = ctx.createBiquadFilter();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc2.type = 'triangle';
      osc.frequency.setValueAtTime(1350, now);
      osc.frequency.linearRampToValueAtTime(980, now + 0.85);
      osc2.frequency.setValueAtTime(1410, now);
      osc2.frequency.linearRampToValueAtTime(1020, now + 0.85);
      bp.type = 'bandpass';
      bp.frequency.value = 1200;
      bp.Q.value = 5;
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.2, now + 0.08);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.9);
      osc.connect(bp);
      osc2.connect(bp);
      bp.connect(g);
      g.connect(out);
      osc.start(now);
      osc2.start(now);
      osc.stop(now + 0.92);
      osc2.stop(now + 0.92);
    } else if (type === 'alarm') {
      const dur = Math.max(1.0, Math.min(5, duration));
      const pulses = Math.floor(dur / 0.35);
      for (let i = 0; i < pulses; i++) {
        const start = now + i * 0.35;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(980, start);
        osc.frequency.setValueAtTime(740, start + 0.15);
        g.gain.setValueAtTime(0.13, start);
        g.gain.exponentialRampToValueAtTime(0.001, start + 0.28);
        osc.connect(g);
        g.connect(out);
        osc.start(start);
        osc.stop(start + 0.29);
      }
    } else if (type === 'footsteps_run' || type === 'footsteps_walk') {
      const stepInterval = type === 'footsteps_run' ? 0.24 : 0.48;
      const steps = Math.max(2, Math.floor(Math.min(5, duration) / stepInterval));
      for (let i = 0; i < steps; i++) {
        const start = now + i * stepInterval;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(110 + (i % 2) * 18, start);
        osc.frequency.exponentialRampToValueAtTime(40, start + 0.08);
        g.gain.setValueAtTime(0.22, start);
        g.gain.exponentialRampToValueAtTime(0.001, start + 0.09);
        osc.connect(g);
        g.connect(out);
        osc.start(start);
        osc.stop(start + 0.1);
      }
    } else if (type === 'door_slam') {
      const noise = ctx.createBufferSource();
      noise.buffer = this.createNoiseBuffer(ctx, 0.25);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 320;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.5, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      noise.connect(lp);
      lp.connect(g);
      g.connect(out);
      noise.start(now);
    } else if (type === 'roar') {
      // Deep predator growl + harsh throat noise roar
      const dur = Math.max(1.0, Math.min(2.6, duration));
      const osc = ctx.createOscillator();
      const lfo = ctx.createOscillator();
      const lfoG = ctx.createGain();
      const lp = ctx.createBiquadFilter();
      const g = ctx.createGain();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(145, now);
      osc.frequency.exponentialRampToValueAtTime(68, now + dur);

      lfo.type = 'sine';
      lfo.frequency.value = 24;
      lfoG.gain.value = 22;
      lfo.connect(lfoG);
      lfoG.connect(osc.frequency);

      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(620, now);
      lp.frequency.exponentialRampToValueAtTime(180, now + dur);

      g.gain.setValueAtTime(0.01, now);
      g.gain.linearRampToValueAtTime(0.38, now + 0.18);
      g.gain.exponentialRampToValueAtTime(0.001, now + dur);

      osc.connect(lp);
      lp.connect(g);
      g.connect(out);
      osc.start(now);
      lfo.start(now);
      osc.stop(now + dur + 0.05);
      lfo.stop(now + dur + 0.05);

      const noise = ctx.createBufferSource();
      noise.buffer = this.createNoiseBuffer(ctx, dur);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(480, now);
      bp.Q.value = 1.8;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.01, now);
      ng.gain.linearRampToValueAtTime(0.28, now + 0.15);
      ng.gain.exponentialRampToValueAtTime(0.001, now + dur);
      noise.connect(bp);
      bp.connect(ng);
      ng.connect(out);
      noise.start(now);
    } else if (type === 'dog_bark') {
      // Double sharp K9 search dog bark
      [0, 0.34].forEach((offset) => {
        const osc = ctx.createOscillator();
        const bp = ctx.createBiquadFilter();
        const g = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(340, now + offset);
        osc.frequency.exponentialRampToValueAtTime(150, now + offset + 0.16);
        bp.type = 'bandpass';
        bp.frequency.value = 680;
        bp.Q.value = 2.0;
        g.gain.setValueAtTime(0.32, now + offset);
        g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.18);
        osc.connect(bp);
        bp.connect(g);
        g.connect(out);
        osc.start(now + offset);
        osc.stop(now + offset + 0.2);
      });
    } else if (type === 'drone_hum') {
      // Quadcopter whirr + sonar thermal scan beep
      const dur = Math.max(1.2, Math.min(4.5, duration));
      const osc = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc2.type = 'sine';
      osc.frequency.value = 195;
      osc2.frequency.value = 204;
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.09, now + 0.25);
      g.gain.setValueAtTime(0.09, now + dur - 0.3);
      g.gain.linearRampToValueAtTime(0.001, now + dur);
      osc.connect(g);
      osc2.connect(g);
      g.connect(out);
      osc.start(now);
      osc2.start(now);
      osc.stop(now + dur);
      osc2.stop(now + dur);

      // Subtle thermal ping
      const ping = ctx.createOscillator();
      const pg = ctx.createGain();
      ping.type = 'sine';
      ping.frequency.setValueAtTime(1760, now + 0.8);
      pg.gain.setValueAtTime(0.1, now + 0.8);
      pg.gain.exponentialRampToValueAtTime(0.001, now + 1.05);
      ping.connect(pg);
      pg.connect(out);
      ping.start(now + 0.8);
      ping.stop(now + 1.1);
    } else if (type === 'suspense_hit') {
      // Documentary bass boom
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(92, now);
      osc.frequency.exponentialRampToValueAtTime(34, now + 1.1);
      g.gain.setValueAtTime(0.42, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 1.25);
      osc.connect(g);
      g.connect(out);
      osc.start(now);
      osc.stop(now + 1.3);
    }
  }
}

export const audioEngine = new CrimeAudioEngine();

// Web Speech API TTS Narration Helper
export function stopNarration() {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

const LANG_BCP47: Record<SupportedLanguage, string> = {
  vi: 'vi-VN',
  en: 'en-US',
  ja: 'ja-JP',
  ko: 'ko-KR',
  de: 'de-DE',
};

export function speakNarration(text: string, lang: SupportedLanguage, rate = 1.05) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window) || !text.trim()) return;
  window.speechSynthesis.cancel();
  const utter = new SpeechSynthesisUtterance(text);
  const locale = LANG_BCP47[lang] || 'en-US';
  utter.lang = locale;
  utter.rate = rate;

  const voices = window.speechSynthesis.getVoices();
  const prefix = locale.split('-')[0].toLowerCase();
  const preferred = voices.find((v) => v.lang.toLowerCase().startsWith(prefix));
  if (preferred) {
    utter.voice = preferred;
  }
  window.speechSynthesis.speak(utter);
}
