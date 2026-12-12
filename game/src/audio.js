// audio.js — generated WebAudio: drips, bells, pickups and wraith whispers. No files.

export class AtlasAudio {
  constructor() {
    this.context = null;
    this.master = null;
    this.muted = false;
    this.ambientTimer = 0;
  }

  ensure() {
    if (this.context) {
      if (this.context.state === 'suspended') this.context.resume();
      return true;
    }
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return false;
    this.context = new AudioCtor();
    this.master = this.context.createGain();
    this.master.gain.value = this.muted ? 0 : 0.42;
    this.master.connect(this.context.destination);
    return true;
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.42;
    return this.muted;
  }

  tone(frequency, duration = 0.16, type = 'sine', volume = 0.16, slideTo = null, delay = 0) {
    if (!this.ensure()) return;
    const start = this.context.currentTime + delay;
    const oscillator = this.context.createOscillator();
    const gain = this.context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, start);
    if (slideTo) oscillator.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), start + duration);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + 0.018);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    oscillator.connect(gain).connect(this.master);
    oscillator.start(start);
    oscillator.stop(start + duration + 0.03);
  }

  noise(duration = 0.2, volume = 0.08, frequency = 900, delay = 0) {
    if (!this.ensure()) return;
    const start = this.context.currentTime + delay;
    const length = Math.max(1, Math.floor(this.context.sampleRate * duration));
    const buffer = this.context.createBuffer(1, length, this.context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = this.context.createBufferSource();
    const filter = this.context.createBiquadFilter();
    const gain = this.context.createGain();
    source.buffer = buffer;
    filter.type = 'bandpass';
    filter.frequency.value = frequency;
    filter.Q.value = 0.8;
    gain.gain.value = volume;
    source.connect(filter).connect(gain).connect(this.master);
    source.start(start);
  }

  step(inWater = false) {
    this.noise(inWater ? 0.13 : 0.055, inWater ? 0.055 : 0.022, inWater ? 520 : 240);
  }

  pickup(kind) {
    if (kind === 'astrolabe') {
      [523.25, 659.25, 783.99, 1046.5].forEach((note, i) => this.tone(note, 0.34, 'triangle', 0.13, null, i * 0.075));
    } else if (kind === 'key') {
      this.tone(880, 0.12, 'square', 0.045);
      this.tone(1318.5, 0.2, 'triangle', 0.09, null, 0.07);
    } else if (kind === 'relic') {
      this.tone(987.77, 0.22, 'sine', 0.11, 1479.98);
    } else {
      this.tone(659.25, 0.16, 'triangle', 0.09, 880);
    }
  }

  gate() {
    this.noise(0.42, 0.11, 180);
    this.tone(92, 0.5, 'sawtooth', 0.045, 61);
  }

  lever() {
    this.tone(196, 0.18, 'square', 0.05, 147);
    this.noise(0.3, 0.07, 420, 0.08);
  }

  flare() {
    this.noise(0.55, 0.13, 1900);
    this.tone(1567.98, 0.42, 'sine', 0.055, 2093);
  }

  hurt() {
    this.tone(220, 0.28, 'sawtooth', 0.11, 110);
    this.noise(0.22, 0.09, 700);
  }

  wraith() {
    this.tone(739.99, 0.7, 'sine', 0.035, 554.37);
    this.tone(1108.73, 0.62, 'sine', 0.022, 830.61, 0.08);
  }

  bell() {
    this.tone(392, 1.1, 'sine', 0.09);
    this.tone(587.33, 0.9, 'sine', 0.045, null, 0.02);
    this.tone(783.99, 0.65, 'sine', 0.025, null, 0.04);
  }

  victory() {
    [392, 523.25, 659.25, 783.99, 1046.5].forEach((note, i) => {
      this.tone(note, 0.55, 'triangle', 0.11, null, i * 0.11);
    });
  }

  update(dt) {
    if (!this.context || this.muted) return;
    this.ambientTimer -= dt;
    if (this.ambientTimer <= 0) {
      this.ambientTimer = 2.4 + Math.random() * 3.8;
      if (Math.random() < 0.72) this.tone(1180 + Math.random() * 520, 0.18, 'sine', 0.018, 620);
      else this.noise(0.5, 0.018, 360);
    }
  }
}
