// Piano View — 2-octave CSS piano (C3-B4) with pitch-class mapping
// Any MIDI input gets mapped into this 2-octave range for visualization.

import { ALL_NOTES as NOTE_NAMES } from './chord-data.js';
const OCTAVE_START = 3;
const OCTAVE_COUNT = 2; // C3–B4

const WHITE_INDICES = [0, 2, 4, 5, 7, 9, 11];
const BLACK_INDICES = [1, 3, 6, 8, 10];

const BLACK_OFFSETS = {
  1: 0.6,
  3: 1.7,
  6: 3.6,
  8: 4.65,
  10: 5.7,
};

// Map any MIDI note into the 2-octave display range (C3=48 to B4=71)
function mapToDisplayRange(midi) {
  const pc = midi % 12;
  // Try C3 octave first (48-59), then C4 (60-71)
  const c3 = 48 + pc; // MIDI 48-59
  const c4 = 60 + pc; // MIDI 60-71
  // Pick whichever is closer to the original
  if (Math.abs(midi - c4) <= Math.abs(midi - c3)) return c4;
  return c3;
}

export class PianoView {
  constructor(containerEl) {
    this.container = containerEl;
    this.keys = new Map();
    this.keyPositions = new Map();
    this.whiteKeyCount = WHITE_INDICES.length * OCTAVE_COUNT;
    this._activeByPC = new Map(); // pitch class -> count of active notes

    this._build();
    this._observer = new ResizeObserver(() => this._recalcPositions());
    this._observer.observe(this.container);
  }

  _build() {
    while (this.container.firstChild) this.container.removeChild(this.container.firstChild);

    for (let oct = 0; oct < OCTAVE_COUNT; oct++) {
      const baseOct = OCTAVE_START + oct;
      for (const idx of WHITE_INDICES) {
        const midi = (baseOct + 1) * 12 + idx;
        const el = document.createElement('div');
        el.className = 'piano-key piano-key--white';
        el.dataset.midi = midi;
        if (idx === 0) {
          const label = document.createElement('span');
          label.textContent = 'C' + baseOct;
          el.appendChild(label);
        }
        this.container.appendChild(el);
        this.keys.set(midi, el);
      }
    }

    for (let oct = 0; oct < OCTAVE_COUNT; oct++) {
      const baseOct = OCTAVE_START + oct;
      for (const idx of BLACK_INDICES) {
        const midi = (baseOct + 1) * 12 + idx;
        const el = document.createElement('div');
        el.className = 'piano-key piano-key--black';
        el.dataset.midi = midi;
        const whitesBefore = oct * WHITE_INDICES.length;
        const leftFraction = (whitesBefore + BLACK_OFFSETS[idx]) / this.whiteKeyCount;
        el.style.left = `${leftFraction * 100}%`;
        el.style.width = `${(0.65 / this.whiteKeyCount) * 100}%`;
        this.container.appendChild(el);
        this.keys.set(midi, el);
      }
    }

    this._recalcPositions();
  }

  _recalcPositions() {
    const containerRect = this.container.getBoundingClientRect();
    this.keyPositions.clear();
    for (const [midi, el] of this.keys) {
      const r = el.getBoundingClientRect();
      this.keyPositions.set(midi, {
        x: r.left - containerRect.left + r.width / 2,
        width: r.width,
        left: r.left - containerRect.left,
      });
    }
  }

  getKeyX(midi) {
    const mapped = mapToDisplayRange(midi);
    const pos = this.keyPositions.get(mapped);
    return pos ? pos.x : null;
  }

  getKeyPos(midi) {
    const mapped = mapToDisplayRange(midi);
    return this.keyPositions.get(mapped) || null;
  }

  setActive(midi, active) {
    const pc = midi % 12;
    const count = this._activeByPC.get(pc) || 0;
    if (active) {
      this._activeByPC.set(pc, count + 1);
    } else {
      this._activeByPC.set(pc, Math.max(0, count - 1));
    }
    const isActive = (this._activeByPC.get(pc) || 0) > 0;
    // Light up both octaves for this pitch class
    const c3 = 48 + pc;
    const c4 = 60 + pc;
    const el3 = this.keys.get(c3);
    const el4 = this.keys.get(c4);
    if (el3) el3.classList.toggle('active', isActive);
    if (el4) el4.classList.toggle('active', isActive);
  }

  clearActive() {
    this._activeByPC.clear();
    for (const el of this.keys.values()) {
      el.classList.remove('active');
    }
  }

  /** Highlight target keys for the current chord voicing (mapped to display range) */
  setTargets(midiNotes) {
    for (const el of this.keys.values()) {
      el.classList.remove('piano-key--target', 'piano-key--correct');
    }
    if (!midiNotes) return;
    const targetPCs = new Set(midiNotes.map(m => m % 12));
    for (const pc of targetPCs) {
      // Highlight in both octaves
      for (const base of [48, 60]) {
        const el = this.keys.get(base + pc);
        if (el) {
          el.classList.add('piano-key--target');
          if (el.classList.contains('active')) {
            el.classList.add('piano-key--correct');
          }
        }
      }
    }
  }

  /** Set the piano skin theme */
  setSkin(skinName) {
    this.container.dataset.skin = skinName;
  }

  getWidth() {
    return this.container.getBoundingClientRect().width;
  }

  destroy() {
    this._observer.disconnect();
  }
}
