// Melody Guide — one cell per white key, aligned to piano, colored by note function

import { ALL_NOTES as NOTE_NAMES } from './chord-data.js';
const WHITE_INDICES = [0, 2, 4, 5, 7, 9, 11]; // C D E F G A B
const OCTAVE_START = 3;
const OCTAVE_COUNT = 2;

const CLASSES = {
  chordTone: 'melody-cell--chord-tone',
  tension: 'melody-cell--tension',
  avoid: 'melody-cell--avoid',
  passing: 'melody-cell--passing',
};

export class MelodyGuide {
  constructor(containerEl) {
    this.container = containerEl;
    this.cells = []; // { el, pitchClass }
    this._build();
  }

  _build() {
    while (this.container.firstChild) this.container.removeChild(this.container.firstChild);
    this.cells = [];

    // One cell per white key across 2 octaves (C3–B4)
    for (let oct = 0; oct < OCTAVE_COUNT; oct++) {
      for (const idx of WHITE_INDICES) {
        const pc = NOTE_NAMES[idx];
        const cell = document.createElement('div');
        cell.className = 'melody-cell';
        cell.textContent = pc;
        this.container.appendChild(cell);
        this.cells.push({ el: cell, pitchClass: pc });
      }
    }
  }

  update(chordInfo) {
    if (!chordInfo) {
      this.clear();
      return;
    }

    const chordToneSet = new Set(chordInfo.chordTones || []);
    const tensionSet = new Set(chordInfo.tensions || []);
    const avoidSet = new Set(chordInfo.avoid || []);

    for (const { el, pitchClass } of this.cells) {
      el.classList.remove(...Object.values(CLASSES));

      if (chordToneSet.has(pitchClass)) {
        el.classList.add(CLASSES.chordTone);
      } else if (tensionSet.has(pitchClass)) {
        el.classList.add(CLASSES.tension);
      } else if (avoidSet.has(pitchClass)) {
        el.classList.add(CLASSES.avoid);
      } else {
        el.classList.add(CLASSES.passing);
      }
    }
  }

  clear() {
    for (const { el } of this.cells) {
      el.classList.remove(...Object.values(CLASSES));
    }
  }
}
