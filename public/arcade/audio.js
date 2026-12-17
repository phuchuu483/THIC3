// Procedural Web Audio API synthesizer for arcade SFX & Geometry Dash rhythm beats
class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = localStorage.getItem('poki_muted') === '1';
  }

  ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  setMuted(m) {
    this.muted = !!m;
    localStorage.setItem('poki_muted', this.muted ? '1' : '0');
  }

  toggleMute() {
    this.setMuted(!this.muted);
    return this.muted;
  }

  playTone(freq, duration = 0.1, type = 'sine', volume = 0.16, freqEnd = null, delay = 0) {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (freqEnd !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
    }
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playNoise(duration = 0.18, volume = 0.18, filterFreq = 800) {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const bufferSize = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;

    const gain = ctx.createGain();
    const now = ctx.currentTime;
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);
  }

  click() {
    this.playTone(580, 0.05, 'triangle', 0.12, 420);
  }

  jump() {
    this.playTone(260, 0.14, 'square', 0.1, 620);
  }

  doubleJump() {
    this.playTone(420, 0.13, 'triangle', 0.14, 880);
  }

  coin() {
    this.playTone(987, 0.07, 'sine', 0.14);
    this.playTone(1318, 0.16, 'sine', 0.14, null, 0.06);
  }

  hook() {
    this.playTone(320, 0.07, 'triangle', 0.14, 720);
  }

  bounce() {
    this.playTone(180, 0.22, 'sine', 0.2, 640);
  }

  shoot() {
    this.playTone(720, 0.06, 'sawtooth', 0.08, 180);
  }

  hit() {
    this.playTone(170, 0.07, 'square', 0.11, 70);
  }

  crash() {
    this.playNoise(0.28, 0.24, 650);
    this.playTone(150, 0.25, 'sawtooth', 0.15, 42);
  }

  win() {
    const notes = [523, 659, 784, 1046];
    notes.forEach((n, i) => this.playTone(n, 0.18, 'triangle', 0.15, null, i * 0.085));
  }

  levelUp() {
    const notes = [440, 554, 659, 880];
    notes.forEach((n, i) => this.playTone(n, 0.15, 'sine', 0.14, null, i * 0.07));
  }

  clear(combo = 1) {
    const base = 440 + Math.min(combo, 6) * 80;
    this.playTone(base, 0.12, 'triangle', 0.16, base * 1.25);
    this.playTone(base * 1.5, 0.18, 'sine', 0.14, null, 0.07);
  }

  merge(val = 4) {
    const pitch = 240 + Math.min(Math.log2(val), 11) * 65;
    this.playTone(pitch, 0.1, 'triangle', 0.14, pitch * 1.18);
  }

  beat(step) {
    if (this.muted) return;
    // Punchy synthwave kick + bassline for Geometry Dash
    if (step % 4 === 0) {
      this.playTone(135, 0.11, 'sine', 0.18, 42);
    }
    if (step % 4 === 2) {
      this.playNoise(0.05, 0.06, 3500);
    }
    const bassNotes = [110, 110, 130.8, 146.8, 98, 98, 130.8, 123.5];
    const note = bassNotes[Math.floor(step / 2) % bassNotes.length];
    if (step % 2 === 0) {
      this.playTone(note, 0.1, 'sawtooth', 0.055);
    }
  }
}

export const sfx = new SoundEngine();
