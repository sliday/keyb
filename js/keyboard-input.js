// Keyboard Input — QWERTY fallback, same API as MidiInput

// Lower row: Z-M = C3(48) to B3(59) white keys
// S,D,G,H,J = black keys C#3,D#3,F#3,G#3,A#3
// Upper row: Q-U = C4(60) to B4(71) white keys
// 2,3,5,6,7 = black keys C#4,D#4,F#4,G#4,A#4

const KEY_MAP = {
  // Octave 3 white keys
  'z': 48, 'x': 50, 'c': 52, 'v': 53, 'b': 55, 'n': 57, 'm': 59,
  // Octave 3 black keys
  's': 49, 'd': 51, 'g': 54, 'h': 56, 'j': 58,
  // Octave 4 white keys
  'q': 60, 'w': 62, 'e': 64, 'r': 65, 't': 67, 'y': 69, 'u': 71,
  // Octave 4 black keys
  '2': 61, '3': 63, '5': 66, '6': 68, '7': 70,
};

export class KeyboardInput {
  constructor() {
    this.activeNotes = new Set();
    this._onNoteChange = null;
    this._boundDown = (e) => this._onKeyDown(e);
    this._boundUp = (e) => this._onKeyUp(e);
  }

  onNoteChange(callback) {
    this._onNoteChange = callback;
  }

  init() {
    document.addEventListener('keydown', this._boundDown);
    document.addEventListener('keyup', this._boundUp);
  }

  _onKeyDown(e) {
    if (e.repeat) return;
    const midi = KEY_MAP[e.key.toLowerCase()];
    if (midi === undefined) return;
    e.preventDefault();
    this.activeNotes.add(midi);
    if (this._onNoteChange) this._onNoteChange('on', midi, 100);
  }

  _onKeyUp(e) {
    const midi = KEY_MAP[e.key.toLowerCase()];
    if (midi === undefined) return;
    e.preventDefault();
    this.activeNotes.delete(midi);
    if (this._onNoteChange) this._onNoteChange('off', midi, 0);
  }

  getActiveNotes() {
    return [...this.activeNotes];
  }

  getActiveNoteNames() {
    return this.getActiveNotes().map(m => {
      if (window.Tonal) return window.Tonal.Midi.midiToNoteName(m, { sharps: true });
      const names = ['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'];
      return names[m % 12] + (Math.floor(m / 12) - 1);
    });
  }

  getActivePitchClasses() {
    const names = ['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'];
    return [...new Set(this.getActiveNotes().map(m => names[m % 12]))];
  }

  clear() {
    this.activeNotes.clear();
  }

  destroy() {
    document.removeEventListener('keydown', this._boundDown);
    document.removeEventListener('keyup', this._boundUp);
  }
}
