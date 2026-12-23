// Audio: every sound is synthesised with WebAudio — engine hum that follows
// speed, countdown beeps, pickup chime, boost whoosh, hit thud, fanfare.

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.engineOsc = null;
    this.engineGain = null;
  }

  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.engineOsc = this.ctx.createOscillator();
    this.engineOsc.type = 'sawtooth';
    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = 900;
    this.engineOsc.connect(filter).connect(this.engineGain).connect(this.ctx.destination);
    this.engineOsc.start();
  }

  setEngine(speedRatio, boosting) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    this.engineOsc.frequency.setTargetAtTime(55 + speedRatio * 165 + (boosting ? 40 : 0), t, 0.08);
    this.engineGain.gain.setTargetAtTime(speedRatio > 0.02 ? 0.028 : 0, t, 0.12);
  }

  tone(freq, dur, type = 'sine', gain = 0.12, slideTo = null, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(this.ctx.destination);
    osc.start(t0); osc.stop(t0 + dur + 0.02);
  }

  countdown(final) { this.tone(final ? 880 : 440, final ? 0.5 : 0.18, 'square', 0.1); }
  pickup() { this.tone(660, 0.12, 'sine', 0.12); this.tone(990, 0.18, 'sine', 0.12, null, 0.09); }
  boost() { this.tone(220, 0.45, 'sawtooth', 0.09, 880); }
  hit() { this.tone(160, 0.35, 'triangle', 0.16, 55); }
  blocked() { this.tone(520, 0.2, 'triangle', 0.12, 760); }
  lap() { this.tone(784, 0.16, 'sine', 0.12); this.tone(1046, 0.24, 'sine', 0.12, null, 0.13); }
  fanfare() { [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.34, 'triangle', 0.14, null, i * 0.16)); }
  toggleMute() {
    this.muted = !this.muted;
    if (this.engineGain) this.engineGain.gain.value = 0;
    return this.muted;
  }
}
