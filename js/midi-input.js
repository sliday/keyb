// MIDI Input — Web MIDI note-on/off tracking

export class MidiInput {
  constructor() {
    this.activeNotes = new Set();
    this.available = false;
    this.deviceName = null;
    this._access = null;
    this._onNoteChange = null;
    this._onStateChange = null;
  }

  onNoteChange(callback) {
    this._onNoteChange = callback;
  }

  onStateChange(callback) {
    this._onStateChange = callback;
  }

  async init() {
    if (!navigator.requestMIDIAccess) {
      console.warn('Web MIDI API not supported');
      return false;
    }
    try {
      this._access = await navigator.requestMIDIAccess();
      this._connectInputs();
      this._access.onstatechange = () => {
        this._connectInputs();
        if (this._onStateChange) this._onStateChange();
      };
      return this.available;
    } catch (e) {
      console.warn('MIDI access denied:', e);
      return false;
    }
  }

  _connectInputs() {
    let found = false;
    for (const input of this._access.inputs.values()) {
      input.onmidimessage = (e) => this._onMessage(e);
      if (!found) {
        this.deviceName = input.name;
        found = true;
      }
    }
    this.available = found;
  }

  _onMessage(event) {
    const [status, note, velocity] = event.data;
    const command = status & 0xf0;

    if (command === 0x90 && velocity > 0) {
      this.activeNotes.add(note);
      if (this._onNoteChange) this._onNoteChange('on', note, velocity);
    } else if (command === 0x80 || (command === 0x90 && velocity === 0)) {
      this.activeNotes.delete(note);
      if (this._onNoteChange) this._onNoteChange('off', note, 0);
    }
  }

  getActiveNotes() {
    return [...this.activeNotes];
  }

  /** Get active note names using Tonal (available globally) */
  getActiveNoteNames() {
    return this.getActiveNotes().map(m => {
      if (window.Tonal) return window.Tonal.Midi.midiToNoteName(m, { sharps: true });
      // Fallback
      const names = ['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'];
      return names[m % 12] + (Math.floor(m / 12) - 1);
    });
  }

  /** Get pitch classes only (no octave) */
  getActivePitchClasses() {
    const names = ['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'];
    return [...new Set(this.getActiveNotes().map(m => names[m % 12]))];
  }

  clear() {
    this.activeNotes.clear();
  }
}
