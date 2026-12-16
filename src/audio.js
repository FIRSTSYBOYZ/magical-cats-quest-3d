// Synthesized Cozy Magical Soundscape (Web Audio API — zero external MP3 dependencies!)

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.enabled = false;
    this.windGain = null;
  }

  ensure() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC();
      const buf = this.ctx.createBuffer(1, this.ctx.sampleRate * 2, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < data.length; i++) {
        const w = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + w * 0.029;
        b1 = 0.985 * b1 + w * 0.032;
        b2 = 0.950 * b2 + w * 0.048;
        data[i] = (b0 + b1 + b2) * 0.13;
      }
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const flt = this.ctx.createBiquadFilter();
      flt.type = 'bandpass';
      flt.frequency.value = 480;
      flt.Q.value = 0.85;
      this.windGain = this.ctx.createGain();
      this.windGain.gain.value = 0;
      src.connect(flt);
      flt.connect(this.windGain);
      this.windGain.connect(this.ctx.destination);
      src.start();
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }

  toggle() {
    this.enabled = !this.enabled;
    if (this.enabled) {
      this.ensure();
      this.windGain.gain.setTargetAtTime(0.05, this.ctx.currentTime, 0.4);
      this.playFanfare(1);
    } else if (this.windGain && this.ctx) {
      this.windGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.25);
    }
    return this.enabled;
  }

  playChime(freq, volume = 0.08, delay = 0) {
    if (!this.enabled) return;
    this.ensure();
    const now = this.ctx.currentTime + delay;
    [1, 2.0].forEach((m, idx) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = idx === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq * m, now);
      const pk = volume * (idx === 0 ? 1 : 0.24);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(pk, now + 0.018);
      g.gain.exponentialRampToValueAtTime(0.0001, now + (idx === 0 ? 1.05 : 0.5));
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 1.15);
    });
  }

  playFanfare(combo = 1) {
    const s = 1 + Math.min(8, combo - 1) * 0.045;
    this.playChime(523.25 * s, 0.085, 0);
    this.playChime(659.25 * s, 0.085, 0.07);
    this.playChime(783.99 * s, 0.095, 0.14);
    this.playChime(1046.5 * s, 0.105, 0.21);
  }

  playWingWhoosh() {
    if (!this.enabled) return;
    this.ensure();
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(165, now);
    osc.frequency.exponentialRampToValueAtTime(64, now + 0.17);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(0.065, now + 0.04);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.19);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.21);
  }

  playMeow(baseFreq) {
    if (!this.enabled) return;
    this.ensure();
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(baseFreq * 0.88, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.32, now + 0.10);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.04, now + 0.26);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(0.08, now + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.30);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.33);
  }

  playPurrPop(freq) {
    if (!this.enabled) return;
    this.ensure();
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq * 0.72, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.18, now + 0.08);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(0.065, now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  playSqueak() {
    if (!this.enabled) return;
    this.ensure();
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1120, now);
    osc.frequency.exponentialRampToValueAtTime(1780, now + 0.06);
    osc.frequency.exponentialRampToValueAtTime(980, now + 0.13);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(0.055, now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.16);
  }
}
