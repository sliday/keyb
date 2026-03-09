// Audio Engine — master clock, beat scheduler, lo-fi drum synth + pattern system + bass

import { PATTERNS, blendStep, patternForPerformance, fillVariant } from './drum-patterns.js';
import { scheduleBassBar, createDrone, rhythmForPerformance, RHYTHM_COUNT } from './bassline.js';
import { LofiTexture } from './lofi-texture.js';

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.bpm = 120;
    this.beatIndex = 0;
    this.nextBeatTime = 0;
    this.isPlaying = false;
    this._intervalId = null;
    this._onBeat = null;

    // Lookahead scheduling
    this._lookAhead = 0.1;     // 100ms
    this._scheduleInterval = 25; // 25ms

    // Master gain
    this._masterGain = null;

    // Piano synth voices (MIDI note → {osc, gain})
    this._voices = new Map();
    this._pianoGain = null;
    this._sound = 'digital-strings'; // digital-strings | lofi-piano | warm-rhodes | neon-synth | vintage-organ
    this._legato = true;         // portamento glide between notes
    this._glideTime = 0.08;      // seconds for pitch glide
    this._glideSpeedMultiplier = 0.15;

    // Drum pattern state
    this._drumGain = null;
    this._currentPattern = 0;
    this._targetPattern = 0;
    this._patternMix = 0;        // 0 = current, 1 = target
    this._performance = 0;       // 0.0–1.0, drives pattern selection
    this._initialPatternRange = 4; // randomize from first N patterns on start
    this._subStep = 0;           // 16th note counter within the beat
    this._barCount = 0;          // bar counter for phrase structure

    // Bassline state
    this._bassGain = null;
    this._bassVolume = 0.5;      // 0.0–1.0, always audible, grows with performance
    this._currentRoot = 'C';
    this._lastBassBar = -1;
    this._chordSchedule = null;

    // Bass pattern crossfade state
    this._currentBassPattern = 0;
    this._targetBassPattern = 0;
    this._bassPatternMix = 0;

    // Drone state
    this._droneGain = null;
    this._drone = null;          // persistent drone object {glide, fadeIn, stop}
    this._lastDroneBar = -1;
    this._currentDroneMidi = null;

    // Noise buffer (shared, created once)
    this._noiseBuffer = null;

    // Lo-fi texture (vinyl crackle + tape hiss)
    this._texture = new LofiTexture();

    // Reverb
    this._reverbGain = null;
    this._dryGain = null;
    this._preMaster = null;
    this._convolver = null;
    this._reverbMix = 0.45;

    // Lead voice
    this._leadGain = null;
    this._leadSound = 'synth-lead';  // synth-lead | warm-lead | tape-lead | bell-lead
    this._leadVolume = 0.15;
    this._lastLeadMidi = 72; // C5 — starting lead register

    // Mastery gate (drives bass/drum/drone complexity)
    this._masteryGate = 2;

    // Arpeggiator state
    this._arpEnabled = false;
    this._arpOrder = 'up';       // up | down | up-down | random
    this._arpRate = '8th';       // 8th | 16th | triplet
    this._arpIndex = 0;
    this._arpDirection = 1;      // 1 or -1, for up-down bounce
    this._arpSubCounter = 0;     // counts sub-steps for rate division
  }

  init() {
    if (this.ctx) return;
    this.ctx = new (window.AudioContext || window.webkitAudioContext)();

    // Pre-master merge point
    this._preMaster = this.ctx.createGain();
    this._preMaster.gain.value = 1.0;

    // Dry path
    this._dryGain = this.ctx.createGain();
    this._dryGain.gain.value = 1 - this._reverbMix;
    this._dryGain.connect(this.ctx.destination);

    // Reverb path
    this._convolver = this.ctx.createConvolver();
    this._convolver.buffer = this._createReverbIR();
    this._reverbGain = this.ctx.createGain();
    this._reverbGain.gain.value = this._reverbMix;
    this._convolver.connect(this._reverbGain);
    this._reverbGain.connect(this.ctx.destination);

    // Route pre-master to both dry and wet
    this._preMaster.connect(this._dryGain);
    this._preMaster.connect(this._convolver);

    this._masterGain = this.ctx.createGain();
    this._masterGain.gain.value = 0.4;
    this._masterGain.connect(this._preMaster);

    this._drumGain = this.ctx.createGain();
    this._drumGain.gain.value = 0.9;
    this._drumGain.connect(this._masterGain);

    this._bassGain = this.ctx.createGain();
    this._bassGain.gain.value = 0.85;
    this._bassGain.connect(this._masterGain);

    this._droneGain = this.ctx.createGain();
    this._droneGain.gain.value = 0.7;
    this._droneGain.connect(this._masterGain);

    this._pianoGain = this.ctx.createGain();
    this._pianoGain.gain.value = 0.3;
    this._pianoGain.connect(this._preMaster);

    this._leadGain = this.ctx.createGain();
    this._leadGain.gain.value = this._leadVolume;
    this._leadGain.connect(this._preMaster);

    // Pre-generate noise buffer
    const bufLen = this.ctx.sampleRate;
    this._noiseBuffer = this.ctx.createBuffer(1, bufLen, this.ctx.sampleRate);
    const data = this._noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufLen; i++) data[i] = Math.random() * 2 - 1;

    this._texture.init(this.ctx, this._masterGain, this._noiseBuffer);
  }

  get currentTime() {
    return this.ctx ? this.ctx.currentTime : 0;
  }

  get secondsPerBeat() {
    return 60 / this.bpm;
  }

  onBeat(callback) {
    this._onBeat = callback;
  }

  start(bpm = 120) {
    this.init();
    if (this.ctx.state === 'suspended') this.ctx.resume();
    this.bpm = bpm;
    this.beatIndex = 0;
    this._subStep = 0;
    this.nextBeatTime = this.ctx.currentTime + 0.05;
    this._nextSubTime = this.nextBeatTime;
    this.isPlaying = true;
    const rndPat = Math.floor(Math.random() * this._initialPatternRange);
    this._currentPattern = rndPat;
    this._targetPattern = rndPat;
    this._patternMix = 1;
    this._performance = 0;
    this._bassVolume = 0.5;
    this._lastBassBar = -1;
    this._currentBassPattern = 0;
    this._targetBassPattern = 0;
    this._bassPatternMix = 0;
    this._barCount = 0;
    this._lastDroneBar = -1;
    this._currentDroneMidi = null;
    if (this._drone) { this._drone.stop(this.ctx.currentTime); this._drone = null; }
    this._drone = createDrone(this.ctx, this._droneGain, this._masteryGate);
    this._texture.start();
    this._startScheduler();
  }

  stop() {
    this.isPlaying = false;
    this._stopScheduler();
    this._texture.stop();
    if (this._drone) { this._drone.stop(this.ctx?.currentTime || 0); this._drone = null; }
  }

  pause() {
    this.isPlaying = false;
    this._stopScheduler();
    if (this.ctx && this.ctx.state === 'running') this.ctx.suspend();
  }

  resume() {
    if (!this.ctx) return;
    if (this.ctx.state === 'suspended') this.ctx.resume();
    this.isPlaying = true;
    this.nextBeatTime = this.ctx.currentTime + 0.05;
    this._nextSubTime = this.nextBeatTime;
    this._startScheduler();
  }

  setBPM(bpm) {
    this.bpm = bpm;
  }

  /**
   * Update performance metric (called from game loop).
   * @param {number} perf - 0.0 (terrible) to 1.0 (perfect)
   * @param {string} chordRoot - Current chord root for bassline
   */
  setPerformance(perf, chordRoot) {
    // Smooth towards target
    this._performance += (perf - this._performance) * 0.05;

    const newTarget = patternForPerformance(this._performance, this._masteryGate);
    if (newTarget !== this._targetPattern && this._patternMix >= 0.95) {
      this._currentPattern = this._targetPattern;
      this._patternMix = 0;
      this._targetPattern = newTarget;
    } else if (newTarget !== this._targetPattern && newTarget !== this._currentPattern) {
      this._targetPattern = newTarget;
      this._patternMix = 0;
    }

    // Crossfade between patterns
    this._patternMix = Math.min(1, this._patternMix + 0.02);

    // Bass pattern crossfade (same logic as drums)
    const newBassTarget = rhythmForPerformance(this._performance, this._masteryGate);
    if (newBassTarget !== this._targetBassPattern && this._bassPatternMix >= 0.95) {
      this._currentBassPattern = this._targetBassPattern;
      this._bassPatternMix = 0;
      this._targetBassPattern = newBassTarget;
    } else if (newBassTarget !== this._targetBassPattern && newBassTarget !== this._currentBassPattern) {
      this._targetBassPattern = newBassTarget;
      this._bassPatternMix = 0;
    }
    this._bassPatternMix = Math.min(1, this._bassPatternMix + 0.02);

    // Bass volume: always audible, grows with performance
    const targetBassVol = 0.5 + 0.5 * Math.min(1, this._performance);
    this._bassVolume += (targetBassVol - this._bassVolume) * 0.05;

    if (chordRoot) this._currentRoot = chordRoot;
  }

  setChordSchedule(schedule) {
    this._chordSchedule = schedule;
  }

  _startScheduler() {
    this._stopScheduler();
    this._intervalId = setInterval(() => this._schedule(), this._scheduleInterval);
  }

  _stopScheduler() {
    if (this._intervalId !== null) {
      clearInterval(this._intervalId);
      this._intervalId = null;
    }
  }

  _schedule() {
    if (!this.isPlaying) return;
    const subDur = this.secondsPerBeat / 4; // 16th note duration

    // Schedule 16th-note substeps
    while (this._nextSubTime < this.ctx.currentTime + this._lookAhead) {
      this._playSubStep(this._nextSubTime, this._subStep);

      // On quarter-note boundaries, fire the beat callback
      if (this._subStep % 4 === 0) {
        if (this._onBeat) {
          this._onBeat(this.beatIndex, this._nextSubTime);
        }

        // Schedule bass on bar boundaries (every 4 beats)
        const barIndex = Math.floor(this.beatIndex / 4);
        if (barIndex > this._lastBassBar && this.beatIndex % 4 === 0) {
          this._lastBassBar = barIndex;
          this._barCount++;
          const barTime = this._nextSubTime;
          const activeChord = this._chordSchedule?.find(c =>
            barTime >= c.targetTime && barTime < c.endTime
          );
          const root = activeChord?.root || this._currentRoot;

          // Look ahead for next chord root
          const barEndTime = barTime + this.secondsPerBeat * 4;
          const nextChord = this._chordSchedule?.find(c =>
            c.targetTime >= barEndTime - 0.1 && c.targetTime < barEndTime + this.secondsPerBeat * 4
          );
          const nextRoot = nextChord?.root || null;

          // Bass pattern with 8-bar phrase nudge
          let bassPattern = this._bassPatternMix >= 0.5
            ? this._targetBassPattern : this._currentBassPattern;
          const barInPhrase = this._barCount % 8;
          if (barInPhrase >= 6) {
            const maxIdx = { 1: 2, 2: 5, 3: 8, 4: 11, 5: 13 }[this._masteryGate] ?? 13;
            bassPattern = Math.min(maxIdx, bassPattern + 1);
          }

          scheduleBassBar(
            this.ctx, this._bassGain,
            barTime, this.secondsPerBeat,
            root, bassPattern, this._performance, this._bassVolume, nextRoot
          );

          // Legato drone — check on every bar, glide when chord changes
          if (this._drone) {
            const chordTones = activeChord?.chordTones || [];
            const NOTE_MAP = { 'C': 0, 'C#': 1, 'Db': 1, 'D': 2, 'D#': 3, 'Eb': 3, 'E': 4, 'F': 5, 'F#': 6, 'Gb': 6, 'G': 7, 'G#': 8, 'Ab': 8, 'A': 9, 'A#': 10, 'Bb': 10, 'B': 11 };
            const toneMidis = chordTones.map(t => {
              const pc = NOTE_MAP[t];
              return pc !== undefined ? 24 + pc : null;
            }).filter(m => m !== null);

            let droneMidi;
            if (this._currentDroneMidi !== null && toneMidis.includes(this._currentDroneMidi)) {
              droneMidi = this._currentDroneMidi; // sustain — same note in new chord
            } else {
              const rootPc = NOTE_MAP[root];
              droneMidi = rootPc !== undefined ? 24 + rootPc : 24;
            }

            if (this._currentDroneMidi === null) {
              this._currentDroneMidi = droneMidi;
              this._drone.fadeIn(droneMidi, barTime, this._bassVolume);
            } else if (droneMidi !== this._currentDroneMidi) {
              this._currentDroneMidi = droneMidi;
              this._drone.glide(droneMidi, barTime, this._bassVolume, this.secondsPerBeat * 2);
            }
          }
        }

        // Schedule lead melody on beat boundaries
        if (this._leadVolume > 0 && this.beatIndex % 4 === 0) {
          this._scheduleLeadOnBeat(this._nextSubTime);
        }

        this.beatIndex++;
      }

      this._subStep++;
      this._nextSubTime += subDur;
    }
  }

  _playSubStep(time, subStep) {
    const step = subStep % 16; // position in 16-step pattern
    let v = blendStep(this._currentPattern, this._targetPattern, this._patternMix, step);

    // Fill variation on every 4th bar of 8-bar phrase
    const barInPhrase = this._barCount % 8;
    if (barInPhrase === 3 || barInPhrase === 7) {
      v = fillVariant(v, step);
    }

    // Ghost snare injection on bars 2 and 6 of phrase
    if ((barInPhrase === 1 || barInPhrase === 5) && step % 2 === 1 && v.s < 0.05) {
      if (Math.random() < 0.3) {
        v = { ...v, s: 0.15 };
      }
    }

    if (v.k > 0.05)  this._kick(time, v.k);
    if (v.s > 0.05)  this._snare(time, v.s);
    if (v.h > 0.05)  this._hihat(time, v.h);
    if (v.oh > 0.05) this._openHat(time, v.oh);
    if (v.r > 0.05)  this._rim(time, v.r);

    // Sidechain-style pump: duck piano gain on drum hits, recover quickly
    const drumVol = Math.max(v.k, v.s * 0.7, v.r * 0.4);
    if (drumVol > 0.1 && this._pianoGain) {
      const dip = 1 - drumVol * 0.25; // subtle 10-25% dip
      const recover = this.secondsPerBeat * 0.3;
      this._pianoGain.gain.setValueAtTime(0.3 * dip, time);
      this._pianoGain.gain.setTargetAtTime(0.3, time + 0.02, recover);
    }

    // Arpeggiator
    if (this._arpEnabled && this._voices.size > 0) {
      this._arpSubCounter++;
      const divisor = this._arpRate === '16th' ? 1 : this._arpRate === 'triplet' ? 1.5 : 2;
      if (this._arpSubCounter >= divisor) {
        this._arpSubCounter -= divisor;
        this._arpStep(time);
      }
    }
  }

  // ── Drum Voices ──

  // Lo-fi kick: sine sweep down
  _kick(time, vel = 0.6) {
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(150, time);
    osc.frequency.exponentialRampToValueAtTime(40, time + 0.12);
    gain.gain.setValueAtTime(vel, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.3);
    osc.connect(gain);
    gain.connect(this._drumGain);
    osc.start(time);
    osc.stop(time + 0.3);
  }

  // Lo-fi snare: filtered noise burst
  _snare(time, vel = 0.3) {
    const noise = this.ctx.createBufferSource();
    noise.buffer = this._noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 3000;
    filter.Q.value = 0.8;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vel * 0.5, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.15);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this._drumGain);
    noise.start(time);
    noise.stop(time + 0.15);

    // Tonal body
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.value = 180;
    const oscGain = this.ctx.createGain();
    oscGain.gain.setValueAtTime(vel * 0.2, time);
    oscGain.gain.exponentialRampToValueAtTime(0.001, time + 0.06);
    osc.connect(oscGain);
    oscGain.connect(this._drumGain);
    osc.start(time);
    osc.stop(time + 0.06);
  }

  // Lo-fi hi-hat: high-pass filtered noise
  _hihat(time, vel = 0.12) {
    const noise = this.ctx.createBufferSource();
    noise.buffer = this._noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 8000;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vel * 0.3, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.04);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this._drumGain);
    noise.start(time);
    noise.stop(time + 0.04);
  }

  // Open hi-hat: longer decay
  _openHat(time, vel = 0.2) {
    const noise = this.ctx.createBufferSource();
    noise.buffer = this._noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 6000;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vel * 0.25, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.2);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this._drumGain);
    noise.start(time);
    noise.stop(time + 0.2);
  }

  // Rim click
  _rim(time, vel = 0.2) {
    const osc = this.ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.value = 800;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1200;
    filter.Q.value = 5;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vel * 0.15, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.03);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this._drumGain);
    osc.start(time);
    osc.stop(time + 0.03);
  }

  // ── Sound Selection ──

  setSound(soundName) {
    this._sound = soundName;
  }

  // ── Piano Synth ──

  noteOn(midiNote, velocity = 100) {
    if (!this.ctx || this._voices.has(midiNote)) return;
    const freq = 440 * Math.pow(2, (midiNote - 69) / 12);
    const vol = (velocity / 127) * 0.35;
    const now = this.ctx.currentTime;

    let voice;
    switch (this._sound) {
      case 'warm-rhodes':  voice = this._voiceRhodes(freq, vol, now); break;
      case 'neon-synth':   voice = this._voiceNeon(freq, vol, now); break;
      case 'vintage-organ': voice = this._voiceOrgan(freq, vol, now); break;
      case 'glass-bells':  voice = this._voiceGlassBells(freq, vol, now); break;
      case 'tape-piano':   voice = this._voiceTapePiano(freq, vol, now); break;
      case 'dream-pad':    voice = this._voiceDreamPad(freq, vol, now); break;
      case 'music-box':    voice = this._voiceMusicBox(freq, vol, now); break;
      case 'digital-strings': voice = this._voiceDigitalStrings(freq, vol, now); break;
      default:             voice = this._voiceLofi(freq, vol, now); break;
    }

    voice._targetFreq = freq;
    voice._originalVol = vol;
    voice._arpMuted = false;
    this._voices.set(midiNote, voice);

    // Lead melody is now beat-scheduled, not triggered by key press
  }

  // Pentatonic lead — sparse, floaty, never clashes with diatonic harmony
  // C major pentatonic: C D E G A (MIDI offsets from C: 0, 2, 4, 7, 9)
  static PENTATONIC = [0, 2, 4, 7, 9];

  _scheduleLeadOnBeat(beatTime) {
    if (!this.ctx) return;
    const spb = this.secondsPerBeat || 0.5;
    const vol = this._leadVolume;
    const GLIDE_TIME = 0.25;

    // Only play when performance is decent (player not struggling)
    if (this._performance < 0.3) return;

    // Play every 2-4 bars (skip most bars for breathing room)
    this._leadBarSkip = (this._leadBarSkip || 0) + 1;
    const interval = 2 + Math.floor(Math.random() * 3); // 2-4 bars
    if (this._leadBarSkip < interval) return;
    this._leadBarSkip = 0;

    // Pick 1-2 pentatonic notes in octave 4-5, biased toward stepwise motion
    const penta = AudioEngine.PENTATONIC;
    const lastMidi = this._lastLeadMidi || (60 + penta[2]); // start around E4
    const lastPC = lastMidi % 12;

    // Find nearest pentatonic tones to last note for smooth motion
    const candidates = [];
    for (const offset of penta) {
      candidates.push(60 + offset); // octave 4
      candidates.push(72 + offset); // octave 5
    }
    // Sort by distance from last note, prefer small intervals
    candidates.sort((a, b) => Math.abs(a - lastMidi) - Math.abs(b - lastMidi));
    // Pick from the 4 nearest (not the same note)
    const nearby = candidates.filter(m => m !== lastMidi).slice(0, 4);
    const note1 = nearby[Math.floor(Math.random() * Math.min(3, nearby.length))];

    // Schedule 1 long note (70% chance) or 2 notes (30% chance)
    const twoNotes = Math.random() < 0.3;
    const dur1 = twoNotes ? (1.5 + Math.random()) * spb : (2.5 + Math.random() * 2) * spb;
    const beatOffset = Math.random() * 0.5 * spb; // slight humanize

    const freq1 = 440 * Math.pow(2, (note1 - 69) / 12);
    const lastFreq = 440 * Math.pow(2, (lastMidi - 69) / 12);
    const startFreq1 = Math.abs(lastMidi - note1) <= 5 ? lastFreq : freq1;
    const t1 = beatTime + beatOffset;

    const v1 = this._createLeadVoice(startFreq1, freq1, vol, t1, GLIDE_TIME);
    v1.gain.gain.cancelScheduledValues(t1);
    v1.gain.gain.setValueAtTime(0.001, t1);
    v1.gain.gain.linearRampToValueAtTime(vol * 0.8, t1 + 0.08);
    v1.gain.gain.setTargetAtTime(vol * 0.5, t1 + dur1 * 0.4, dur1 * 0.3);
    v1.gain.gain.setTargetAtTime(0, t1 + dur1 * 0.75, dur1 * 0.2);
    v1.gain.connect(this._leadGain || this._pianoGain);
    for (const o of v1.oscs) { o.start(t1); o.stop(t1 + dur1 + 0.2); }

    let endMidi = note1;

    if (twoNotes) {
      // Second note: step to neighbor
      const nearby2 = candidates.filter(m => m !== note1 && m !== lastMidi).slice(0, 3);
      const note2 = nearby2[Math.floor(Math.random() * Math.min(2, nearby2.length))] || note1;
      const dur2 = (1.5 + Math.random() * 1.5) * spb;
      const t2 = t1 + dur1 + 0.02;
      const freq2 = 440 * Math.pow(2, (note2 - 69) / 12);

      const v2 = this._createLeadVoice(freq1, freq2, vol, t2, GLIDE_TIME);
      v2.gain.gain.cancelScheduledValues(t2);
      v2.gain.gain.setValueAtTime(0.001, t2);
      v2.gain.gain.linearRampToValueAtTime(vol * 0.7, t2 + 0.08);
      v2.gain.gain.setTargetAtTime(vol * 0.4, t2 + dur2 * 0.4, dur2 * 0.3);
      v2.gain.gain.setTargetAtTime(0, t2 + dur2 * 0.75, dur2 * 0.2);
      v2.gain.connect(this._leadGain || this._pianoGain);
      for (const o of v2.oscs) { o.start(t2); o.stop(t2 + dur2 + 0.2); }
      endMidi = note2;
    }

    this._lastLeadMidi = endMidi;
  }

  _createLeadVoice(startFreq, targetFreq, vol, now, glideDur) {
    switch (this._leadSound) {
      case 'warm-lead': {
        const osc1 = this.ctx.createOscillator();
        osc1.type = 'triangle';
        osc1.frequency.setValueAtTime(startFreq, now);
        osc1.frequency.setTargetAtTime(targetFreq, now, glideDur / 3);
        const osc2 = this.ctx.createOscillator();
        osc2.type = 'sine';
        osc2.frequency.setValueAtTime(startFreq * 1.005, now);
        osc2.frequency.setTargetAtTime(targetFreq * 1.005, now, glideDur / 3);
        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(vol, now);
        gain.gain.setTargetAtTime(0, now + glideDur * 0.3, glideDur * 0.4);
        const mix = this.ctx.createGain();
        mix.gain.value = 0.6;
        osc1.connect(gain);
        osc2.connect(mix);
        mix.connect(gain);
        return { oscs: [osc1, osc2], gain };
      }
      case 'tape-lead': {
        const osc = this.ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(startFreq, now);
        osc.frequency.setTargetAtTime(targetFreq, now, glideDur / 3);
        const lfo = this.ctx.createOscillator();
        lfo.type = 'sine';
        lfo.frequency.value = 4 + Math.random() * 2;
        const lfoGain = this.ctx.createGain();
        lfoGain.gain.value = targetFreq * 0.006;
        lfo.connect(lfoGain);
        lfoGain.connect(osc.frequency);
        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(vol, now);
        gain.gain.setTargetAtTime(0, now + glideDur * 0.3, glideDur * 0.4);
        osc.connect(gain);
        return { oscs: [osc, lfo], gain };
      }
      case 'bell-lead': {
        const osc1 = this.ctx.createOscillator();
        osc1.type = 'sine';
        osc1.frequency.setValueAtTime(startFreq, now);
        osc1.frequency.setTargetAtTime(targetFreq, now, glideDur / 3);
        const osc2 = this.ctx.createOscillator();
        osc2.type = 'sine';
        osc2.frequency.setValueAtTime(startFreq * 2.76, now);
        osc2.frequency.setTargetAtTime(targetFreq * 2.76, now, glideDur / 3);
        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(vol, now);
        gain.gain.setTargetAtTime(0, now + glideDur * 0.3, glideDur * 0.4);
        const mix = this.ctx.createGain();
        mix.gain.setValueAtTime(0.3, now);
        mix.gain.exponentialRampToValueAtTime(0.05, now + glideDur * 0.3);
        osc1.connect(gain);
        osc2.connect(mix);
        mix.connect(gain);
        return { oscs: [osc1, osc2], gain };
      }
      default: { // synth-lead — synthwave/retrowave: detuned saws + LP filter
        const osc1 = this.ctx.createOscillator();
        osc1.type = 'sawtooth';
        osc1.frequency.setValueAtTime(startFreq, now);
        osc1.frequency.setTargetAtTime(targetFreq, now, glideDur / 3);
        const osc2 = this.ctx.createOscillator();
        osc2.type = 'sawtooth';
        osc2.frequency.setValueAtTime(startFreq * 1.007, now);
        osc2.frequency.setTargetAtTime(targetFreq * 1.007, now, glideDur / 3);
        const osc3 = this.ctx.createOscillator();
        osc3.type = 'square';
        osc3.frequency.setValueAtTime(startFreq * 0.5, now); // sub octave
        osc3.frequency.setTargetAtTime(targetFreq * 0.5, now, glideDur / 3);
        const subMix = this.ctx.createGain();
        subMix.gain.value = 0.25;
        const sawMix = this.ctx.createGain();
        sawMix.gain.value = 0.5;
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(targetFreq * 6, now);
        filter.frequency.setTargetAtTime(targetFreq * 2, now + glideDur * 0.2, glideDur * 0.3);
        filter.Q.value = 3;
        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(vol * 0.8, now);
        gain.gain.setTargetAtTime(0, now + glideDur * 0.3, glideDur * 0.4);
        osc1.connect(filter);
        osc2.connect(sawMix);
        sawMix.connect(filter);
        osc3.connect(subMix);
        subMix.connect(filter);
        filter.connect(gain);
        return { oscs: [osc1, osc2, osc3], gain };
      }
    }
  }

  noteOff(midiNote) {
    const voice = this._voices.get(midiNote);
    if (!voice) return;
    const now = this.ctx.currentTime;
    const release = voice.release || 0.15;
    voice.gain.gain.cancelScheduledValues(now);
    voice.gain.gain.setValueAtTime(voice.gain.gain.value, now);
    voice.gain.gain.exponentialRampToValueAtTime(0.001, now + release);
    for (const osc of voice.oscs) osc.stop(now + release);
    this._voices.delete(midiNote);
  }

  // Lo-fi electric piano: triangle + sine overtone
  _voiceLofi(freq, vol, now) {
    const osc1 = this.ctx.createOscillator();
    osc1.type = 'triangle';
    osc1.frequency.value = freq;

    const osc2 = this.ctx.createOscillator();
    osc2.type = 'sine';
    osc2.frequency.value = freq * 2;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(vol * 0.5, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(vol * 0.35, now + 0.3);

    const mixGain = this.ctx.createGain();
    mixGain.gain.value = 0.4;

    osc1.connect(gain);
    osc2.connect(mixGain);
    mixGain.connect(gain);
    gain.connect(this._pianoGain);

    osc1.start(now);
    osc2.start(now);

    return { oscs: [osc1, osc2], gain, release: 0.15 };
  }

  // Warm Rhodes: sine + detuned sine, slow attack, long decay
  _voiceRhodes(freq, vol, now) {
    const osc1 = this.ctx.createOscillator();
    osc1.type = 'sine';
    osc1.frequency.value = freq;

    const osc2 = this.ctx.createOscillator();
    osc2.type = 'sine';
    osc2.frequency.value = freq * 1.003; // slight detune for warmth

    const osc3 = this.ctx.createOscillator();
    osc3.type = 'sine';
    osc3.frequency.value = freq * 2;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(vol * 0.5, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(vol * 0.3, now + 0.6);

    const mixGain = this.ctx.createGain();
    mixGain.gain.value = 0.3;

    const harmGain = this.ctx.createGain();
    harmGain.gain.setValueAtTime(0.25, now);
    harmGain.gain.exponentialRampToValueAtTime(0.05, now + 0.4);

    osc1.connect(gain);
    osc2.connect(mixGain);
    mixGain.connect(gain);
    osc3.connect(harmGain);
    harmGain.connect(gain);
    gain.connect(this._pianoGain);

    osc1.start(now);
    osc2.start(now);
    osc3.start(now);

    return { oscs: [osc1, osc2, osc3], gain, release: 0.4 };
  }

  // Neon Synth: sawtooth + filtered square, bright and punchy
  _voiceNeon(freq, vol, now) {
    const osc1 = this.ctx.createOscillator();
    osc1.type = 'sawtooth';
    osc1.frequency.value = freq;

    const osc2 = this.ctx.createOscillator();
    osc2.type = 'square';
    osc2.frequency.value = freq * 0.998;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(freq * 6, now);
    filter.frequency.exponentialRampToValueAtTime(freq * 2, now + 0.5);
    filter.Q.value = 2;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(vol * 0.4, now + 0.005);
    gain.gain.exponentialRampToValueAtTime(vol * 0.2, now + 0.4);

    const mixGain = this.ctx.createGain();
    mixGain.gain.value = 0.3;

    osc1.connect(filter);
    osc2.connect(mixGain);
    mixGain.connect(filter);
    filter.connect(gain);
    gain.connect(this._pianoGain);

    osc1.start(now);
    osc2.start(now);

    return { oscs: [osc1, osc2], gain, release: 0.1 };
  }

  // Vintage Organ: sine + 2nd & 3rd harmonics, sustained
  _voiceOrgan(freq, vol, now) {
    const osc1 = this.ctx.createOscillator();
    osc1.type = 'sine';
    osc1.frequency.value = freq;

    const osc2 = this.ctx.createOscillator();
    osc2.type = 'sine';
    osc2.frequency.value = freq * 2;

    const osc3 = this.ctx.createOscillator();
    osc3.type = 'sine';
    osc3.frequency.value = freq * 3;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(vol * 0.4, now + 0.01);

    const harm2 = this.ctx.createGain();
    harm2.gain.value = 0.3;
    const harm3 = this.ctx.createGain();
    harm3.gain.value = 0.12;

    osc1.connect(gain);
    osc2.connect(harm2);
    harm2.connect(gain);
    osc3.connect(harm3);
    harm3.connect(gain);
    gain.connect(this._pianoGain);

    osc1.start(now);
    osc2.start(now);
    osc3.start(now);

    return { oscs: [osc1, osc2, osc3], gain, release: 0.08 };
  }

  // Glass Bells: sine with high harmonics, quick decay, bell-like
  _voiceGlassBells(freq, vol, now) {
    const osc1 = this.ctx.createOscillator();
    osc1.type = 'sine';
    osc1.frequency.value = freq;

    const osc2 = this.ctx.createOscillator();
    osc2.type = 'sine';
    osc2.frequency.value = freq * 3.01; // inharmonic partial for bell character

    const osc3 = this.ctx.createOscillator();
    osc3.type = 'sine';
    osc3.frequency.value = freq * 5.03;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(vol * 0.45, now + 0.003);
    gain.gain.exponentialRampToValueAtTime(vol * 0.15, now + 0.8);

    const harm2 = this.ctx.createGain();
    harm2.gain.setValueAtTime(0.3, now);
    harm2.gain.exponentialRampToValueAtTime(0.02, now + 0.5);
    const harm3 = this.ctx.createGain();
    harm3.gain.setValueAtTime(0.15, now);
    harm3.gain.exponentialRampToValueAtTime(0.01, now + 0.3);

    osc1.connect(gain);
    osc2.connect(harm2); harm2.connect(gain);
    osc3.connect(harm3); harm3.connect(gain);
    gain.connect(this._pianoGain);

    osc1.start(now); osc2.start(now); osc3.start(now);
    return { oscs: [osc1, osc2, osc3], gain, release: 0.3 };
  }

  // Tape Piano: triangle with wow/flutter, warm and wobbly
  _voiceTapePiano(freq, vol, now) {
    const osc1 = this.ctx.createOscillator();
    osc1.type = 'triangle';
    osc1.frequency.value = freq;

    // Wow/flutter LFO
    const lfo = this.ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.value = 3.5 + Math.random() * 1.5;
    const lfoGain = this.ctx.createGain();
    lfoGain.gain.value = freq * 0.004; // subtle pitch wobble
    lfo.connect(lfoGain);
    lfoGain.connect(osc1.frequency);

    const osc2 = this.ctx.createOscillator();
    osc2.type = 'sine';
    osc2.frequency.value = freq * 2;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = freq * 3;
    filter.Q.value = 0.7;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(vol * 0.5, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(vol * 0.3, now + 0.5);

    const mixGain = this.ctx.createGain();
    mixGain.gain.value = 0.25;

    osc1.connect(filter);
    osc2.connect(mixGain); mixGain.connect(filter);
    filter.connect(gain);
    gain.connect(this._pianoGain);

    osc1.start(now); osc2.start(now); lfo.start(now);
    return { oscs: [osc1, osc2, lfo], gain, release: 0.2 };
  }

  // Dream Pad: detuned saws through heavy filter, slow attack, lush
  _voiceDreamPad(freq, vol, now) {
    const oscs = [];
    const detunes = [-7, 0, 7, 12];

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(freq * 2, now);
    filter.frequency.linearRampToValueAtTime(freq * 4, now + 0.8);
    filter.Q.value = 1.5;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(vol * 0.3, now + 0.15);

    for (const det of detunes) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = freq;
      osc.detune.value = det;
      const oscGain = this.ctx.createGain();
      oscGain.gain.value = 0.25;
      osc.connect(oscGain);
      oscGain.connect(filter);
      osc.start(now);
      oscs.push(osc);
    }

    filter.connect(gain);
    gain.connect(this._pianoGain);

    return { oscs, gain, release: 0.6 };
  }

  // Music Box: high sine with sharp attack, quick metallic decay
  _voiceMusicBox(freq, vol, now) {
    const osc1 = this.ctx.createOscillator();
    osc1.type = 'sine';
    osc1.frequency.value = freq * 2; // one octave up for music box feel

    const osc2 = this.ctx.createOscillator();
    osc2.type = 'sine';
    osc2.frequency.value = freq * 4.01; // slight inharmonic shimmer

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(vol * 0.45, now + 0.002);
    gain.gain.exponentialRampToValueAtTime(vol * 0.08, now + 1.2);

    const mixGain = this.ctx.createGain();
    mixGain.gain.setValueAtTime(0.2, now);
    mixGain.gain.exponentialRampToValueAtTime(0.02, now + 0.6);

    osc1.connect(gain);
    osc2.connect(mixGain); mixGain.connect(gain);
    gain.connect(this._pianoGain);

    osc1.start(now); osc2.start(now);
    return { oscs: [osc1, osc2], gain, release: 0.25 };
  }

  setGlideEnabled(on) { this._legato = on; }
  setGlideSpeed(mult) { this._glideSpeedMultiplier = mult; }
  setLeadSound(name) { this._leadSound = name; }
  setLeadVolume(vol) { this._leadVolume = vol; if (this._leadGain) this._leadGain.gain.value = vol; }
  setDroneVolume(vol) { if (this._droneGain) this._droneGain.gain.value = vol; }
  setTextureVolume(vol) { this._texture.setVolume(vol); }

  setReverbMix(wet) {
    this._reverbMix = wet;
    if (this._reverbGain) this._reverbGain.gain.value = wet;
    if (this._dryGain) this._dryGain.gain.value = 1 - wet;
  }

  _createReverbIR() {
    const ctx = this.ctx;
    const duration = 2.5;
    const sampleRate = ctx.sampleRate;
    const length = Math.floor(sampleRate * duration);
    const buffer = ctx.createBuffer(2, length, sampleRate);
    const decayRate = 2.8;
    const highCutRate = 4.0;

    for (let ch = 0; ch < 2; ch++) {
      const data = buffer.getChannelData(ch);
      // Fill with shaped noise
      for (let i = 0; i < length; i++) {
        const t = i / sampleRate;
        const envelope = Math.exp(-t * decayRate);
        const highCut = Math.exp(-t * highCutRate);
        // Mix full-band noise with high-cut noise for progressive darkening
        const noise = Math.random() * 2 - 1;
        data[i] = noise * envelope * (0.3 + 0.7 * highCut);
      }
      // One-pole lowpass smoothing pass — darkens tail, removes metallic reflections
      let prev = 0;
      const coeff = 0.7;
      for (let i = 0; i < length; i++) {
        data[i] = prev = prev * coeff + data[i] * (1 - coeff);
      }
    }
    return buffer;
  }

  setMasteryGate(gate) {
    if (gate === this._masteryGate) return;
    this._masteryGate = gate;
    if (this._drone) this._drone.updateGate(gate);
  }

  setArpEnabled(on) {
    this._arpEnabled = on;
    this._arpIndex = 0;
    this._arpDirection = 1;
    this._arpSubCounter = 0;
    // Restore all voice gains when disabling
    if (!on) {
      for (const voice of this._voices.values()) {
        if (voice._arpMuted) {
          voice.gain.gain.cancelScheduledValues(this.ctx?.currentTime || 0);
          voice.gain.gain.setTargetAtTime(voice._originalVol || 0.1, this.ctx?.currentTime || 0, 0.005);
          voice._arpMuted = false;
        }
      }
    }
  }
  setArpOrder(order) { this._arpOrder = order; this._arpIndex = 0; this._arpDirection = 1; }
  setArpRate(rate) { this._arpRate = rate; }

  _arpStep(time) {
    const held = [...this._voices.keys()].sort((a, b) => a - b);
    if (held.length === 0) return;

    // Build sequence based on order
    let sequence;
    switch (this._arpOrder) {
      case 'down':
        sequence = [...held].reverse();
        break;
      case 'up-down': {
        if (held.length === 1) { sequence = held; break; }
        const up = [...held];
        const down = [...held].reverse().slice(1, -1); // skip endpoints to avoid double-hit
        sequence = [...up, ...down];
        break;
      }
      case 'random':
        sequence = held;
        break;
      default: // up
        sequence = held;
    }

    if (sequence.length === 0) return;

    // Pick the active note
    let activeIdx;
    if (this._arpOrder === 'random') {
      activeIdx = Math.floor(Math.random() * sequence.length);
    } else {
      this._arpIndex = this._arpIndex % sequence.length;
      activeIdx = this._arpIndex;
      this._arpIndex++;
    }
    const activeNote = sequence[activeIdx];

    // Mute/unmute voices with quick ramps
    for (const [midi, voice] of this._voices) {
      if (!voice._originalVol) voice._originalVol = voice.gain.gain.value || 0.1;
      if (midi === activeNote) {
        if (voice._arpMuted) {
          voice.gain.gain.cancelScheduledValues(time);
          voice.gain.gain.setTargetAtTime(voice._originalVol, time, 0.005);
          voice._arpMuted = false;
        }
      } else {
        if (!voice._arpMuted) {
          voice.gain.gain.cancelScheduledValues(time);
          voice.gain.gain.setTargetAtTime(0.001, time, 0.005);
          voice._arpMuted = true;
        }
      }
    }
  }

  // Digital Strings: 3 detuned saws through LP filter, slow attack, rich sustain
  _voiceDigitalStrings(freq, vol, now) {
    const oscs = [];
    const detunes = [-8, 0, 8];

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(freq * 1.5, now);
    filter.frequency.linearRampToValueAtTime(freq * 3, now + 0.4);
    filter.Q.value = 0.8;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(vol * 0.45, now + 0.08);
    gain.gain.linearRampToValueAtTime(vol * 0.35, now + 0.5);

    for (const det of detunes) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = freq;
      osc.detune.value = det;
      const oscGain = this.ctx.createGain();
      oscGain.gain.value = 0.33;
      osc.connect(oscGain);
      oscGain.connect(filter);
      osc.start(now);
      oscs.push(osc);
    }

    filter.connect(gain);
    gain.connect(this._pianoGain);

    return { oscs, gain, release: 0.35 };
  }
}
