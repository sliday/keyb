// Lo-Fi Texture — vinyl crackle + tape hiss + warm crackle layered over master output

export class LofiTexture {
  constructor() {
    this._ctx = null;
    this._output = null;
    this._running = false;
    this._crackleGain = null;
    this._hissGain = null;
    this._hissSource = null;
    this._noiseBuffer = null;
    this._volume = 0.5;
    this._crackleTimer = null;
    this._warmCrackleGain = null;
    this._warmTimer = null;
  }

  init(ctx, output, noiseBuffer) {
    this._ctx = ctx;
    this._output = output;
    this._noiseBuffer = noiseBuffer;

    // Crackle bus (5x quieter)
    this._crackleGain = ctx.createGain();
    this._crackleGain.gain.value = this._volume * 0.012;
    this._crackleGain.connect(output);

    // Hiss bus: constant filtered noise (5x quieter)
    this._hissGain = ctx.createGain();
    this._hissGain.gain.value = this._volume * 0.004;
    this._hissGain.connect(output);

    // Warm crackle bus: low-mid record surface noise
    this._warmCrackleGain = ctx.createGain();
    this._warmCrackleGain.gain.value = this._volume * 0.015;
    this._warmCrackleGain.connect(output);
  }

  start() {
    if (this._running || !this._ctx) return;
    this._running = true;
    this._startHiss();
    this._scheduleCrackle();
    this._scheduleWarmCrackle();
  }

  stop() {
    this._running = false;
    if (this._crackleTimer !== null) {
      clearTimeout(this._crackleTimer);
      this._crackleTimer = null;
    }
    if (this._warmTimer !== null) {
      clearTimeout(this._warmTimer);
      this._warmTimer = null;
    }
    if (this._hissSource) {
      try { this._hissSource.stop(); } catch {}
      this._hissSource = null;
    }
  }

  setVolume(v) {
    this._volume = v;
    if (this._crackleGain) this._crackleGain.gain.value = v * 0.012;
    if (this._hissGain) this._hissGain.gain.value = v * 0.004;
    if (this._warmCrackleGain) this._warmCrackleGain.gain.value = v * 0.015;
  }

  _startHiss() {
    const ctx = this._ctx;
    const src = ctx.createBufferSource();
    src.buffer = this._noiseBuffer;
    src.loop = true;

    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 4000;

    src.connect(hp);
    hp.connect(this._hissGain);
    src.start();
    this._hissSource = src;
  }

  _scheduleCrackle() {
    if (!this._running) return;
    this._pop();
    const delay = 50 + Math.random() * 150; // 50-200ms
    this._crackleTimer = setTimeout(() => this._scheduleCrackle(), delay);
  }

  _pop() {
    const ctx = this._ctx;
    const now = ctx.currentTime;

    const src = ctx.createBufferSource();
    src.buffer = this._noiseBuffer;
    src.playbackRate.value = 0.8 + Math.random() * 0.4;

    const duration = 0.005 + Math.random() * 0.01; // 5-15ms
    const offset = Math.random() * (this._noiseBuffer.duration - duration);

    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 3000 + Math.random() * 5000; // 3000-8000Hz

    const gain = ctx.createGain();
    const popVol = 0.3 + Math.random() * 0.7; // relative pop loudness
    gain.gain.setValueAtTime(popVol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    src.connect(hp);
    hp.connect(gain);
    gain.connect(this._crackleGain);
    src.start(now, offset, duration + 0.01);
  }

  _scheduleWarmCrackle() {
    if (!this._running) return;
    this._warmPop();
    const delay = 100 + Math.random() * 300; // 100-400ms
    this._warmTimer = setTimeout(() => this._scheduleWarmCrackle(), delay);
  }

  _warmPop() {
    const ctx = this._ctx;
    const now = ctx.currentTime;

    const duration = 0.015 + Math.random() * 0.025; // 15-40ms
    const offset = Math.random() * (this._noiseBuffer.duration - duration);

    const src = ctx.createBufferSource();
    src.buffer = this._noiseBuffer;
    src.playbackRate.value = 0.5 + Math.random() * 0.5; // 0.5-1.0 slower = warmer

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 200 + Math.random() * 1300; // 200-1500 Hz
    bp.Q.value = 0.8 + Math.random() * 0.7; // Q 0.8-1.5

    const gain = ctx.createGain();
    const popVol = 0.2 + Math.random() * 0.5; // 0.2-0.7 subtler
    // Soft attack: 3ms linear ramp up
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(popVol, now + 0.003);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    src.connect(bp);
    bp.connect(gain);
    gain.connect(this._warmCrackleGain);
    src.start(now, offset, duration + 0.01);

    // 15% chance "dust thump" — deep low rumble
    if (Math.random() < 0.15) {
      const thumpDur = 0.03 + Math.random() * 0.03; // 30-60ms
      const thumpOffset = Math.random() * (this._noiseBuffer.duration - thumpDur);

      const thumpSrc = ctx.createBufferSource();
      thumpSrc.buffer = this._noiseBuffer;
      thumpSrc.playbackRate.value = 0.3 + Math.random() * 0.3;

      const thumpBp = ctx.createBiquadFilter();
      thumpBp.type = 'bandpass';
      thumpBp.frequency.value = 80 + Math.random() * 170; // 80-250 Hz
      thumpBp.Q.value = 0.5;

      const thumpGain = ctx.createGain();
      thumpGain.gain.setValueAtTime(0.001, now);
      thumpGain.gain.linearRampToValueAtTime(0.4, now + 0.003);
      thumpGain.gain.exponentialRampToValueAtTime(0.001, now + thumpDur);

      thumpSrc.connect(thumpBp);
      thumpBp.connect(thumpGain);
      thumpGain.connect(this._warmCrackleGain);
      thumpSrc.start(now, thumpOffset, thumpDur + 0.01);
    }
  }
}
