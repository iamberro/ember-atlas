// Ember Atlas — tiny synthesized sound effects (WebAudio, no files).
// Every sound is an oscillator blip made in code, so the game ships zero
// audio assets and never touches the network. Created lazily on the first
// user gesture, as browsers require; M toggles mute.
export class Sfx {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  ensure() {
    if (!this.ctx) {
      try {
        this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      } catch {
        this.ctx = null;
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  }

  blip(freq, dur, type = 'sine', vol = 0.12, slide = 0) {
    if (this.muted || !this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + dur);
  }

  scan() { this.blip(880, 0.12, 'sine', 0.1, 220); }
  surveyed() { this.blip(523, 0.12, 'triangle', 0.14); setTimeout(() => this.blip(784, 0.2, 'triangle', 0.14), 110); }
  mine() { this.blip(220, 0.1, 'square', 0.07, -60); }
  dock() { this.blip(392, 0.12, 'triangle', 0.12); setTimeout(() => this.blip(523, 0.18, 'triangle', 0.12), 100); }
  hurt() { this.blip(140, 0.25, 'sawtooth', 0.14, -70); }
  win() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => this.blip(f, 0.25, 'triangle', 0.14), i * 130)); }
  lose() { [400, 300, 200, 120].forEach((f, i) => setTimeout(() => this.blip(f, 0.3, 'sawtooth', 0.1), i * 160)); }
}
