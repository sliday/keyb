// Main — entry point, module wiring, game loop (hold-based Guitar Hero style)

import { AudioEngine } from './audio-engine.js';
import { MidiInput } from './midi-input.js';
import { KeyboardInput } from './keyboard-input.js';
import { PianoView } from './piano-view.js';
import { MelodyGuide } from './melody-guide.js';
import { Renderer } from './renderer.js';
import { GameState, STATES, DIATONIC_FAMILIES } from './game-state.js';
import { Progression } from './progression.js';
import { evaluateChord } from './scoring.js';
import { CHORD_FAMILIES, CHORD_LIBRARY, maxStage } from './chord-data.js';

// ── Modules ──
const audio = new AudioEngine();
const midi = new MidiInput();
const keyboard = new KeyboardInput();
const gameState = new GameState();
const progression = new Progression();

let pianoView, melodyGuide, renderer;
let lastPlayedNotes = [];
let lastFrameTime = 0;
let holdAccum = 0; // accumulate hold points display
let lastDetectedNotes = []; // for debouncing chord detection
let countdown = { active: false, startTime: 0, duration: 3 };
let lastHitVoicing = null;  // voicing from last successful hit (for fire trail grace period)
let lastHitTime = 0;        // when last hit occurred
let resumeIgnoreUntil = 0;  // ignore input for 100ms after resume

// ── DOM refs ──
const $ = (id) => document.getElementById(id);

// ── Settings ──
function loadSettings() {
  try {
    return JSON.parse(localStorage.getItem('lofi-settings')) || {};
  } catch { return {}; }
}

function saveSettings(settings) {
  localStorage.setItem('lofi-settings', JSON.stringify(settings));
}

function applySettings(settings) {
  if (settings.sound) {
    audio.setSound(settings.sound);
    // Sync sound picker UI
    const picker = $('sound-picker');
    if (picker) {
      picker.querySelectorAll('.sound-btn').forEach(b => {
        b.classList.toggle('active', b.dataset.sound === settings.sound);
      });
    }
  }
  if (settings.glide !== undefined) audio.setGlideEnabled(settings.glide);
  if (settings.glideSpeed !== undefined) audio.setGlideSpeed(settings.glideSpeed);
  if (settings.droneVol !== undefined) audio.setDroneVolume(settings.droneVol);
  if (settings.textureVol !== undefined) audio.setTextureVolume(settings.textureVol);
  if (settings.reverb !== undefined) audio.setReverbMix(settings.reverb);
  if (settings.leadSound) audio.setLeadSound(settings.leadSound);
  if (settings.leadVol !== undefined) audio.setLeadVolume(settings.leadVol);
  if (settings.arp !== undefined) audio.setArpEnabled(settings.arp);
  if (settings.arpOrder) audio.setArpOrder(settings.arpOrder);
  if (settings.arpRate) audio.setArpRate(settings.arpRate);
}

// ── Init ──
async function init() {
  if (window.DAUB) {
    DAUB.setFamily('dracula');
    DAUB.setScheme('dark');
    DAUB.setTexture('noise');
    document.documentElement.style.setProperty('--db-temperature', '0.15');
  }

  pianoView = new PianoView($('piano'));
  melodyGuide = new MelodyGuide($('melody-guide'));
  renderer = new Renderer($('game-canvas'), pianoView);

  keyboard.init();

  let midiConnectedName = null;
  function onMidiConnected() {
    if (midiConnectedName === midi.deviceName) return;
    midiConnectedName = midi.deviceName;
    $('midi-status').textContent = midi.deviceName;
    $('midi-status').classList.add('db-badge--new');
    $('midi-alert').style.display = 'none';
    $('midi-retry-btn').style.display = 'none';
    showToast('MIDI connected: ' + midi.deviceName);
  }

  const midiSupported = !!navigator.requestMIDIAccess;
  const midiAvailable = await midi.init();
  if (midiAvailable) {
    onMidiConnected();
  } else if (!midiSupported) {
    $('midi-status').textContent = 'Not supported';
    $('midi-retry-btn').style.display = 'none';
    $('midi-alert-title').textContent = 'MIDI not supported in this browser — use computer keys:';
  }

  // Handle late MIDI connection (Safari permission dialog, hot-plug)
  midi.onStateChange(() => {
    if (midi.available && midi.deviceName) onMidiConnected();
  });

  // MIDI retry button in settings
  $('midi-retry-btn').addEventListener('click', async () => {
    $('midi-retry-btn').textContent = '...';
    const ok = await midi.init();
    if (ok) {
      onMidiConnected();
      $('midi-retry-btn').style.display = 'none';
    } else {
      $('midi-retry-btn').textContent = 'Connect';
      showToast('No MIDI device found');
    }
  });

  // Note change — highlight keys + play sound (no evaluation here anymore)
  const onNote = (type, midiNote, velocity) => {
    pianoView.setActive(midiNote, type === 'on');
    if (type === 'on') {
      audio.init();
      audio.noteOn(midiNote, velocity);
    } else {
      audio.noteOff(midiNote);
    }
  };
  midi.onNoteChange(onNote);
  keyboard.onNoteChange(onNote);

  // Mouse click on piano keys
  const pianoEl = $('piano');
  let mouseHeldNote = null;
  pianoEl.addEventListener('mousedown', (e) => {
    const key = e.target.closest('.piano-key');
    if (!key) return;
    e.preventDefault();
    const midi = parseInt(key.dataset.midi, 10);
    mouseHeldNote = midi;
    onNote('on', midi, 100);
  });
  document.addEventListener('mouseup', () => {
    if (mouseHeldNote !== null) {
      onNote('off', mouseHeldNote, 0);
      mouseHeldNote = null;
    }
  });

  // Touch support for piano keys
  const touchHeldNotes = new Map();
  pianoEl.addEventListener('touchstart', (e) => {
    e.preventDefault();
    for (const touch of e.changedTouches) {
      const key = document.elementFromPoint(touch.clientX, touch.clientY)?.closest('.piano-key');
      if (!key) continue;
      const midiNote = parseInt(key.dataset.midi, 10);
      touchHeldNotes.set(touch.identifier, midiNote);
      onNote('on', midiNote, 100);
    }
  }, { passive: false });

  pianoEl.addEventListener('touchend', (e) => {
    for (const touch of e.changedTouches) {
      const midiNote = touchHeldNotes.get(touch.identifier);
      if (midiNote !== undefined) {
        onNote('off', midiNote, 0);
        touchHeldNotes.delete(touch.identifier);
      }
    }
  });

  pianoEl.addEventListener('touchcancel', (e) => {
    for (const touch of e.changedTouches) {
      const midiNote = touchHeldNotes.get(touch.identifier);
      if (midiNote !== undefined) {
        onNote('off', midiNote, 0);
        touchHeldNotes.delete(touch.identifier);
      }
    }
  });

  // Sound picker
  const soundPicker = $('sound-picker');
  if (soundPicker) {
    soundPicker.addEventListener('click', (e) => {
      const btn = e.target.closest('.sound-btn');
      if (!btn) return;
      soundPicker.querySelectorAll('.sound-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      audio.init();
      audio.setSound(btn.dataset.sound);
      // Sync to settings
      $('setting-sound').value = btn.dataset.sound;
      const s = loadSettings();
      s.sound = btn.dataset.sound;
      saveSettings(s);
    });
  }

  // Load mastery from localStorage
  gameState.loadMastery();
  renderMasteryViz();
  syncMasteryPicker();

  // Audio beat handler — pass mastery object instead of level
  audio.onBeat((beatIndex, beatTime) => {
    const completed = progression.onBeat(beatIndex, beatTime, gameState.mastery, audio.secondsPerBeat);
    if (completed) {
      gameState.recordProgressionResult(progression.lastHitRate);
      gameState.completeProgression();
      audio.setBPM(gameState.bpm);
      // Check for key modulation
      const mod = progression.consumeModulationEvent();
      if (mod) {
        showToast(`Key: ${mod.from} → ${mod.to}`);
        if (loadSettings().autoRandomize !== false) {
          randomizeInstruments(true);
        }
      }
    }
  });

  // Prevent modal close on outside click
  for (const id of ['start-modal', 'gameover-modal']) {
    $(id).addEventListener('click', (e) => {
      if (e.target === $(id)) e.stopPropagation();
    });
  }

  // Load and apply saved settings
  const savedSettings = loadSettings();
  audio.init();
  applySettings(savedSettings);

  // Populate settings modal from saved values
  if (savedSettings.sound) $('setting-sound').value = savedSettings.sound;
  if (savedSettings.glide !== undefined) $('setting-glide').checked = savedSettings.glide;
  if (savedSettings.glideSpeed !== undefined) $('setting-glide-speed').value = savedSettings.glideSpeed;
  if (savedSettings.droneVol !== undefined) $('setting-drone-vol').value = savedSettings.droneVol;
  if (savedSettings.textureVol !== undefined) $('setting-texture-vol').value = savedSettings.textureVol;
  if (savedSettings.reverb !== undefined) $('setting-reverb').value = savedSettings.reverb;
  if (savedSettings.leadSound) $('setting-lead-sound').value = savedSettings.leadSound;
  if (savedSettings.leadVol !== undefined) $('setting-lead-vol').value = savedSettings.leadVol;
  if (savedSettings.arp !== undefined) $('setting-arp').checked = savedSettings.arp;
  if (savedSettings.arpOrder) $('setting-arp-order').value = savedSettings.arpOrder;
  if (savedSettings.arpRate) $('setting-arp-rate').value = savedSettings.arpRate;
  if (savedSettings.autoRandomize !== undefined) $('setting-auto-randomize').checked = savedSettings.autoRandomize;
  else $('setting-auto-randomize').checked = true; // default on
  if (savedSettings.key) $('setting-key').value = savedSettings.key;
  if (savedSettings.scale) $('setting-scale').value = savedSettings.scale;

  // Settings control handlers
  const settingChanged = () => {
    const s = {
      sound: $('setting-sound').value,
      glide: $('setting-glide').checked,
      glideSpeed: parseFloat($('setting-glide-speed').value),
      droneVol: parseFloat($('setting-drone-vol').value),
      textureVol: parseFloat($('setting-texture-vol').value),
      reverb: parseFloat($('setting-reverb').value),
      leadSound: $('setting-lead-sound').value,
      leadVol: parseFloat($('setting-lead-vol').value),
      arp: $('setting-arp').checked,
      arpOrder: $('setting-arp-order').value,
      arpRate: $('setting-arp-rate').value,
      autoRandomize: $('setting-auto-randomize').checked,
      key: $('setting-key').value,
      scale: $('setting-scale').value,
    };
    saveSettings(s);
    applySettings(s);
  };

  for (const id of ['setting-sound', 'setting-glide', 'setting-glide-speed', 'setting-drone-vol', 'setting-texture-vol', 'setting-reverb', 'setting-lead-sound', 'setting-lead-vol', 'setting-arp', 'setting-arp-order', 'setting-arp-rate', 'setting-auto-randomize', 'setting-key', 'setting-scale']) {
    $(id).addEventListener('input', settingChanged);
  }

  // Randomize instruments (reusable)
  function randomizeInstruments(silent) {
    const pick = arr => arr[Math.floor(Math.random() * arr.length)];
    const sounds = ['digital-strings','lofi-piano','warm-rhodes','neon-synth','vintage-organ','glass-bells','tape-piano','dream-pad','music-box'];
    const leads = ['synth-lead','warm-lead','tape-lead','bell-lead'];

    const current = loadSettings();
    const s = {
      ...current,
      sound: pick(sounds),
      leadSound: pick(leads),
      arp: Math.random() > 0.7,
      arpOrder: pick(['up','down','up-down','random']),
      arpRate: pick(['8th','16th','triplet']),
    };

    saveSettings(s);
    applySettings(s);

    $('setting-sound').value = s.sound;
    $('setting-lead-sound').value = s.leadSound;
    $('setting-arp').checked = s.arp;
    $('setting-arp-order').value = s.arpOrder;
    $('setting-arp-rate').value = s.arpRate;

    const picker = $('sound-picker');
    if (picker) {
      picker.querySelectorAll('.sound-btn').forEach(b => {
        b.classList.toggle('active', b.dataset.sound === s.sound);
      });
    }

    if (!silent) showToast('Randomized!');
  }

  $('randomize-btn').addEventListener('click', () => randomizeInstruments(false));

  // Settings drawer (no pause — tweak live)
  $('settings-btn').addEventListener('click', () => {
    const drawer = $('settings-drawer');
    const open = drawer.getAttribute('aria-hidden') === 'false';
    drawer.setAttribute('aria-hidden', open ? 'true' : 'false');
  });

  $('settings-close-btn').addEventListener('click', () => {
    $('settings-drawer').setAttribute('aria-hidden', 'true');
  });

  // Reset mastery progress button
  const resetBtn = $('reset-mastery-btn');
  if (resetBtn) {
    resetBtn.addEventListener('click', () => {
      if (confirm('Reset all chord mastery progress? This cannot be undone.')) {
        gameState.resetMastery();
        renderMasteryViz();
        const presetEl = $('mastery-preset');
        if (presetEl) presetEl.value = 'current';
      }
    });
  }

  // Mastery preset selector (settings drawer)
  const presetEl = $('mastery-preset');
  if (presetEl) {
    presetEl.addEventListener('change', () => {
      const val = presetEl.value;
      if (val !== 'current') {
        applyMasteryPreset(val);
        presetEl.value = 'current';
        syncMasteryPicker();
      }
    });
  }

  // Mastery picker (start modal)
  const picker = $('mastery-picker');
  if (picker) {
    picker.addEventListener('click', (e) => {
      const btn = e.target.closest('.mastery-pick');
      if (!btn) return;
      applyMasteryPreset(btn.dataset.preset);
      syncMasteryPicker();
    });
  }

  $('start-btn').addEventListener('click', startGame);
  $('restart-btn').addEventListener('click', startGame);
  $('help-btn').addEventListener('click', () => {
    if (gameState.isPlaying) pauseGame();
    $('pause-overlay').style.display = 'none';
    renderMasteryViz();
    syncMasteryPicker();
    $('start-modal').setAttribute('aria-hidden', 'false');
  });

  document.addEventListener('keydown', (e) => {
    if (e.code === 'Space' && !e.repeat) {
      e.preventDefault();
      if (gameState.isPlaying) pauseGame();
      else if (gameState.isPaused) resumeGame();
    }
    if (e.code === 'Escape') {
      if (gameState.isPlaying || gameState.isPaused) quitToMenu();
    }
  });

  requestAnimationFrame(gameLoop);
}

// ── Game controls ──
function startGame() {
  if (window.DAUB) DAUB.closeModal('start-modal');
  if (window.DAUB) DAUB.closeModal('gameover-modal');
  $('start-modal').setAttribute('aria-hidden', 'true');
  $('gameover-modal').setAttribute('aria-hidden', 'true');

  gameState.reset();
  progression.reset();
  lastPlayedNotes = [];
  lastFrameTime = 0;
  holdAccum = 0;
  lastHitVoicing = null;
  lastHitTime = 0;

  // Start countdown — audio begins after it ends
  countdown = { active: true, startTime: performance.now(), duration: 3 };
  setOverlaysVisible(false);
  renderMasteryViz();
  updateUI();
}

function pauseGame() {
  gameState.pause();
  audio.pause();
  $('pause-overlay').style.display = '';
}

function resumeGame() {
  keyboard.clear();
  midi.clear();
  holdAccum = 0;
  resumeIgnoreUntil = performance.now() + 100;
  gameState.resume();
  audio.resume();
  $('pause-overlay').style.display = 'none';
}

function quitToMenu() {
  gameState.reset();
  audio.stop();
  setOverlaysVisible(false);
  $('pause-overlay').style.display = 'none';
  $('start-modal').setAttribute('aria-hidden', 'false');
}

function showGameOver() {
  audio.stop();
  gameState.saveMastery();
  setOverlaysVisible(false);
  $('final-score').textContent = gameState.score.toLocaleString();
  $('stat-perfect').textContent = gameState.stats.perfect;
  $('stat-good').textContent = gameState.stats.good;
  $('stat-ok').textContent = gameState.stats.ok;
  $('stat-miss').textContent = gameState.stats.miss;
  $('stat-max-combo').textContent = gameState.maxCombo;

  const prev = parseInt(localStorage.getItem('lofi-chords-high') || '0', 10);
  const high = Math.max(prev, gameState.score);
  localStorage.setItem('lofi-chords-high', high);
  $('stat-high-score').textContent = high.toLocaleString();

  // Mastery summary
  const masteryEl = $('mastery-summary');
  if (masteryEl) {
    const stageLabels = ['Note', 'Interval', 'Triad', '7th', 'Ext'];
    const families = gameState.mastery?.families || {};
    clearEl(masteryEl);
    for (const [id, v] of Object.entries(families)) {
      if (v.attempts > 0 || v.stage > 0) {
        const chip = document.createElement('span');
        chip.className = 'mastery-chip';
        chip.textContent = `${id}: ${stageLabels[v.stage] || v.stage}`;
        masteryEl.appendChild(chip);
      }
    }
    if (masteryEl.childElementCount === 0) {
      masteryEl.textContent = 'No mastery data yet';
    }
  }

  renderMasteryViz();
  $('gameover-modal').setAttribute('aria-hidden', 'false');
  if (window.DAUB) DAUB.openModal('gameover-modal');
}

// ── Hold-based evaluation (Guitar Hero style) ──
function getActiveInput() {
  if (performance.now() < resumeIgnoreUntil) return { notes: [], pitchClasses: [] };
  const notes = [...midi.getActiveNotes(), ...keyboard.getActiveNotes()];
  const names = ['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'];
  const pitchClasses = [...new Set(notes.map(m => names[m % 12]))];
  return { notes, pitchClasses };
}

function checkHoldMatch(pitchClasses, chordSymbol, chordData) {
  if (pitchClasses.length < 1) return false;
  const result = evaluateChord(pitchClasses, chordSymbol, 0, [], [], 0, chordData);
  return result.match;
}

// ── UI updates ──
const NOTE_COLORS = ['root', 'third', 'fifth', 'seventh', 'extension'];

function updateUI() {
  $('score-display').textContent = gameState.score.toLocaleString();
  $('combo-display').textContent = 'x' + gameState.comboMultiplier.toFixed(2);
  $('level-display').textContent = gameState.level;
  $('bpm-display').textContent = gameState.bpm;
  const keyEl = $('key-indicator');
  if (keyEl) keyEl.textContent = progression.currentKey;

  // Update horizontal life bar
  const pct = gameState.lifePercent || 1;
  const bar = $('life-bar');
  if (bar) {
    bar.style.width = (pct * 100) + '%';
    bar.style.backgroundColor = pct > 0.6 ? '#7dcea0' : pct > 0.3 ? '#ceb57d' : '#ce7d7d';
    bar.style.boxShadow = pct < 0.3
      ? '0 0 12px rgba(206, 125, 125, 0.6)'
      : '0 0 8px rgba(125, 206, 160, 0.4)';
  }
}

function setOverlaysVisible(visible) {
  for (const id of ['chord-sequence', 'player-chord-box']) {
    $(id)?.classList.toggle('visible', visible);
  }
}

function getSlashSymbol(chord) {
  if (!chord || !chord.chordData) return '';
  let displaySymbol = chord.symbol;
  const voicing = chord.chordData.voicings?.[chord.voicingIndex];
  if (voicing && voicing.length >= 3) {
    const bassPC = voicing[0] % 12;
    const noteNames = ['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'];
    const enharmonic = { Db:1, Eb:3, Fb:4, Gb:6, Ab:8, Bb:10 };
    const rootName = chord.chordData.root;
    const rootPC = enharmonic[rootName] ?? noteNames.indexOf(rootName);
    if (rootPC >= 0 && bassPC !== rootPC) {
      displaySymbol += '/' + noteNames[bassPC];
    }
  }
  return displaySymbol;
}

function updateChordDisplay(currentChord, nextChord, afterChord) {
  setOverlaysVisible(true);

  // Current
  if (currentChord && currentChord.chordData) {
    $('chord-name-display').textContent = getSlashSymbol(currentChord);
    fillNoteChips($('chord-notes-display'), currentChord.chordData.chordTones, false);
  } else {
    $('chord-name-display').textContent = '';
    clearEl($('chord-notes-display'));
  }

  // Next
  const seqNext = $('seq-next');
  const sepNext = seqNext?.previousElementSibling; // the › separator before next
  if (nextChord && nextChord.chordData) {
    $('next-chord-display').textContent = getSlashSymbol(nextChord);
    fillNoteChips($('next-chord-notes'), nextChord.chordData.chordTones, true);
    seqNext.style.display = '';
    if (sepNext) sepNext.style.display = '';
  } else {
    $('next-chord-display').textContent = '';
    clearEl($('next-chord-notes'));
    seqNext.style.display = 'none';
    if (sepNext) sepNext.style.display = 'none';
  }

  // After
  const seqAfter = $('seq-after');
  const sepAfter = seqAfter?.previousElementSibling; // the › separator before after
  if (afterChord && afterChord.chordData) {
    $('after-chord-display').textContent = getSlashSymbol(afterChord);
    fillNoteChips($('after-chord-notes'), afterChord.chordData.chordTones, true);
    seqAfter.style.display = '';
    if (sepAfter) sepAfter.style.display = '';
  } else {
    $('after-chord-display').textContent = '';
    clearEl($('after-chord-notes'));
    seqAfter.style.display = 'none';
    if (sepAfter) sepAfter.style.display = 'none';
  }
}

function fillNoteChips(container, tones, small) {
  clearEl(container);
  const sliced = (tones || []).slice(0, 5);
  sliced.forEach((tone, i) => {
    const chip = document.createElement('span');
    const colorClass = NOTE_COLORS[Math.min(i, NOTE_COLORS.length - 1)];
    chip.className = 'chord-note-chip chord-note-chip--' + colorClass + (small ? ' chord-note-chip--sm' : '');
    chip.textContent = tone;
    container.appendChild(chip);
  });
}

function showToast(msg, duration = 3000) {
  const container = $('toast-container');
  if (!container) return;
  // Cap at 3 visible toasts
  while (container.children.length >= 3) container.firstChild.remove();
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = msg;
  container.appendChild(el);
  el.addEventListener('animationend', (e) => {
    if (e.animationName === 'toastOut') el.remove();
  });
  setTimeout(() => el.remove(), duration + 100); // fallback
}

function clearEl(el) {
  while (el.firstChild) el.removeChild(el.firstChild);
}

// ── Mastery Visualizer ──
function renderMasteryViz() {
  const stageLabels = ['Note', 'Interval', 'Triad', '7th', 'Ext'];
  for (const containerId of ['mastery-viz-start', 'mastery-viz-settings']) {
    const container = $(containerId);
    if (!container) continue;
    clearEl(container);

    const families = gameState.mastery?.families || {};
    const familyIds = [...DIATONIC_FAMILIES];
    if (gameState.mastery?.chromaticUnlocked) {
      for (const id of Object.keys(CHORD_FAMILIES)) {
        if (!familyIds.includes(id) && families[id]) familyIds.push(id);
      }
    }

    for (const famId of familyIds) {
      const famData = families[famId];
      if (!famData) continue;
      const family = CHORD_FAMILIES[famId];
      if (!family) continue;
      const maxS = maxStage(famId);

      const gate = gameState.mastery?.noteCountGate || 2;
      const maxVisible = Math.min(maxS, gate - 1); // stage s needs s+1 notes, so cap at gate-1
      for (let s = 1; s <= maxVisible; s++) {
        const chip = document.createElement('span');
        const chordKey = family.stages[s];
        const chordEntry = chordKey ? CHORD_LIBRARY[chordKey] : null;
        chip.textContent = (chordEntry ? chordEntry.symbol : null) || stageLabels[s] || `S${s}`;
        if (s < famData.stage) {
          chip.className = 'mastery-stage mastery-stage--past';
        } else if (s === famData.stage) {
          chip.className = 'mastery-stage mastery-stage--current';
        } else {
          chip.className = 'mastery-stage';
        }
        container.appendChild(chip);
      }
    }
  }
}

const MASTERY_PRESETS = {
  beginner: { stage: 1, gate: 2 },
  intermediate: { stage: 2, gate: 3 },
  advanced: { stage: 3, gate: 4 },
  expert: { stage: 4, gate: 5 },
};

function applyMasteryPreset(presetName) {
  const preset = MASTERY_PRESETS[presetName];
  if (!preset) return;
  for (const fam of DIATONIC_FAMILIES) {
    const f = gameState.mastery.families[fam];
    if (!f) continue;
    f.stage = preset.stage;
    f.hits = 0;
    f.attempts = 0;
  }
  gameState.mastery.noteCountGate = preset.gate;
  gameState.bpm = 78;
  gameState.saveMastery();
  renderMasteryViz();
}

function syncMasteryPicker() {
  const picker = $('mastery-picker');
  if (!picker) return;
  const gate = gameState.mastery.noteCountGate;
  const presetForGate = { 2: 'beginner', 3: 'intermediate', 4: 'advanced', 5: 'expert' };
  const active = presetForGate[gate] || 'beginner';
  picker.querySelectorAll('.mastery-pick').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.preset === active);
  });
}

function updatePlayerKeysDisplay(activeNotes, targetChord) {
  // Debounce — only update when notes change
  const key = activeNotes.join(',');
  const prevKey = lastDetectedNotes.join(',');
  if (key === prevKey) return;
  lastDetectedNotes = [...activeNotes];

  const display = $('player-chord-display');
  const notesEl = $('player-chord-notes');
  const box = $('player-chord-box');
  if (!display) return;

  display.textContent = '';

  if (activeNotes.length === 0) {
    clearEl(notesEl);
    box.className = 'chord-overlay chord-overlay--player';
    return;
  }

  // Show pressed key names as chips (no chord auto-detection)
  const names = ['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'];
  const pitchClasses = [...new Set(activeNotes.map(m => names[m % 12]))];
  clearEl(notesEl);
  pitchClasses.forEach((pc, i) => {
    const chip = document.createElement('span');
    const colorClass = NOTE_COLORS[Math.min(i, NOTE_COLORS.length - 1)];
    chip.className = 'chord-note-chip chord-note-chip--sm chord-note-chip--' + colorClass;
    chip.textContent = pc;
    notesEl.appendChild(chip);
  });

  // Match feedback
  let matchState = 'neutral';
  if (pitchClasses.length >= 1 && targetChord) {
    const targetKey = targetChord.libraryKey || targetChord.symbol;
    const result = evaluateChord(pitchClasses, targetKey, 0, [], [], 0, targetChord.chordData);
    matchState = result.match ? 'match' : 'mismatch';
  }
  box.className = 'chord-overlay chord-overlay--player' +
    (matchState === 'match' ? ' chord-preview--match' : '') +
    (matchState === 'mismatch' ? ' chord-preview--mismatch' : '');

  // Also glow the target box on match
  const targetBox = document.getElementById('seq-current');
  if (targetBox) {
    targetBox.classList.toggle('chord-preview--match', matchState === 'match');
  }
}

function showFeedback(label, points, hint) {
  const container = document.querySelector('.canvas-wrap');

  // Remove previous instances to prevent stacking
  container.querySelectorAll('.feedback-floater').forEach(el => el.remove());
  container.querySelectorAll('.timing-hint').forEach(el => el.remove());
  container.querySelectorAll('.score-pop').forEach(el => el.remove());

  // Main label — center
  const el = document.createElement('div');
  el.className = 'feedback-floater feedback-floater--' + label.toLowerCase();
  el.textContent = label;
  container.appendChild(el);
  setTimeout(() => el.remove(), 800);

  // Timing hint — left side
  if (hint && label !== 'Miss') {
    const hintEl = document.createElement('div');
    hintEl.className = 'timing-hint timing-hint--' + (hint === 'On time!' ? 'ontime' : hint === 'Too soon' ? 'early' : 'late');
    hintEl.textContent = hint;
    container.appendChild(hintEl);
    setTimeout(() => hintEl.remove(), 800);
  }

  // Points — right side
  if (points > 0) {
    const pop = document.createElement('div');
    pop.className = 'score-pop';
    pop.textContent = '+' + points;
    container.appendChild(pop);
    setTimeout(() => pop.remove(), 600);
  }
}

// ── Game loop ──
function gameLoop(timestamp) {
  // Countdown phase — render countdown, then start game
  if (countdown.active) {
    const elapsed = (timestamp - countdown.startTime) / 1000;
    const remaining = countdown.duration - elapsed;
    if (remaining <= 0) {
      countdown.active = false;
      gameState.play();
      audio.start(gameState.bpm);
      renderer.renderCountdown(null); // clear
    } else {
      const label = remaining > 2 ? '3' : remaining > 1 ? '2' : remaining > 0 ? '1' : 'GO!';
      renderer.renderCountdown(label);
    }
    requestAnimationFrame(gameLoop);
    return;
  }
  if (gameState.isPlaying) {
    const currentTime = audio.currentTime;
    const dt = lastFrameTime > 0 ? Math.min((timestamp - lastFrameTime) / 1000, 0.1) : 0.016;
    lastFrameTime = timestamp;

    const { notes: activeNotes, pitchClasses } = getActiveInput();
    const allUnevaluated = progression.queue.filter(c => !c.evaluated)
      .sort((a, b) => a.targetTime - b.targetTime);
    // currentChord = the chord to evaluate (nearest unevaluated)
    const currentChord = allUnevaluated.find(c => currentTime <= c.targetTime + 2.0) || allUnevaluated[0] || null;
    const nextChord = allUnevaluated.find(c => c !== currentChord && currentTime <= c.targetTime + 2.0) || null;
    const afterChord = allUnevaluated.find(c => c !== currentChord && c !== nextChord) || null;
    const spb = audio.secondsPerBeat || 0.5;
    let isHoldingCorrect = false;

    // ── Hold check: is player holding the current chord's notes? ──
    if (currentChord && !currentChord.evaluated) {
      const matchKey = currentChord.libraryKey || currentChord.symbol;
      const holdMatch = checkHoldMatch(pitchClasses, matchKey, currentChord.chordData);

      if (holdMatch) {
        isHoldingCorrect = true;

        // If chord is at or past hit line → evaluate it as a hit
        // Scale early window with BPM so it never exceeds ~0.9 beats
        const earlyWindow = Math.min(0.45, audio.secondsPerBeat * 0.9);
        if (currentTime >= currentChord.targetTime - earlyWindow) {
          const timeDelta = Math.abs(currentTime - currentChord.targetTime);
          const result = evaluateChord(pitchClasses, matchKey, timeDelta, lastPlayedNotes, activeNotes, currentChord.stage, currentChord.chordData);

          if (result.match) {
            let points;
            if (currentChord.passing) {
              // Passing chord: half points, no mastery update, no combo break on miss
              const halfPoints = Math.round(result.points * 0.5);
              points = gameState.addHit(result.timing, halfPoints);
              gameState.stats.passing++;
            } else {
              points = gameState.addHit(result.timing, result.points);
            }
            progression.markEvaluated(currentChord);
            currentChord.hit = true;
            holdAccum = 0;
            lastPlayedNotes = activeNotes;
            lastHitVoicing = currentChord.chordData?.voicings[currentChord.voicingIndex] || [];
            lastHitTime = currentTime;

            // Update mastery only for non-passing chords
            if (!currentChord.passing) {
              const prevGate = gameState.mastery.noteCountGate;
              const masteryEvent = gameState.updateMastery(currentChord.familyId, true);
              const newGate = gameState.mastery.noteCountGate;
              if (masteryEvent) {
                if (masteryEvent.type === 'stage_up') {
                  showToast('Chord Learned!');
                } else if (masteryEvent.type === 'chromatic_unlock') {
                  showToast('Chromatic Chords Unlocked!');
                }
                renderMasteryViz();
              }
              // Gate advanced — new chord type unlocked
              if (newGate > prevGate) {
                const gateLabels = { 3: 'Triads', 4: '7th Chords', 5: 'Extensions' };
                showToast(`${gateLabels[newGate] || 'New Chords'} Unlocked!`);
              }
            }

            // Timing hint: early/late/on-time
            const signed = currentTime - currentChord.targetTime;
            let hint = '';
            if (result.timing.label === 'Perfect') {
              hint = 'On time!';
            } else if (signed < -0.1) {
              hint = 'Too soon';
            } else if (signed > 0.1) {
              hint = 'Too late';
            } else {
              hint = 'On time!';
            }
            const label = currentChord.passing ? result.timing.label + ' (bonus)' : result.timing.label;
            showFeedback(label, points, hint);
          }
        } else {
          // Holding correct chord before it arrives — sustain points
          holdAccum += dt;
          if (holdAccum >= 0.5) {
            gameState.addHoldPoints(holdAccum);
            holdAccum = 0;
          }
        }
      } else {
        holdAccum = 0;
      }
    }

    // ── Sustain check: reward holding a chord AFTER it was hit ──
    if (!isHoldingCorrect && pitchClasses.length > 0) {
      // Find the most recent hit chord that's still in its active window
      const sustainChord = progression.queue
        .filter(c => c.hit && c.evaluated && currentTime <= c.endTime)
        .sort((a, b) => b.targetTime - a.targetTime)[0];
      if (sustainChord) {
        const sustainKey = sustainChord.libraryKey || sustainChord.symbol;
        if (checkHoldMatch(pitchClasses, sustainKey)) {
          isHoldingCorrect = true;
          holdAccum += dt;
          if (holdAccum >= 0.5) {
            gameState.addHoldPoints(holdAccum);
            holdAccum = 0;
          }
        }
      }
    }

    // ── Miss check: chord passed without being hit ──
    for (const chord of progression.queue) {
      if (!chord.evaluated && currentTime > chord.targetTime + 2.0) {
        chord.evaluated = true;
        if (chord.passing) {
          // Passing chord miss: no penalty, no combo break, no life drain
        } else {
          gameState.addHit({ label: 'Miss', points: 0 }, 0);
          gameState.updateMastery(chord.familyId, false);
          showFeedback('Miss', 0);
        }
      }
    }

    // ── Life energy tick ──
    gameState.tickLife(dt, isHoldingCorrect);

    // ── Feed performance + mastery gate to audio engine ──
    const perf = (gameState.lifePercent * 0.4) + (Math.min(gameState.combo, 12) / 12 * 0.6);
    const chordRoot = currentChord?.chordData?.root || 'C';
    audio.setPerformance(perf, chordRoot);
    audio.setMasteryGate(gameState.mastery.noteCountGate);

    // Feed chord schedule to audio engine for bass root sync
    const schedule = progression.queue
      .filter(c => !c.passing && (!c.evaluated || c.hit))
      .map(c => ({ targetTime: c.targetTime, endTime: c.endTime, root: c.chordData?.root || 'C', chordTones: c.chordData?.chordTones || [] }));
    audio.setChordSchedule(schedule);

    if (gameState.isOver) {
      showGameOver();
    }

    // ── Update UI ──
    updateUI();
    updateChordDisplay(currentChord, nextChord, afterChord);
    updatePlayerKeysDisplay(activeNotes, currentChord);
    const targetVoicing = currentChord?.chordData?.voicings[currentChord?.voicingIndex] || [];
    if (currentChord && currentChord.chordData) {
      melodyGuide.update(currentChord.chordData);
      pianoView.setTargets(targetVoicing);
    } else {
      pianoView.setTargets(null);
    }

    // ── Render ──
    const visible = progression.getVisibleChords(currentTime);
    // Build correct-notes set from current target + recently hit chord (1.5s grace)
    const targetPCs = new Set(targetVoicing.map(m => m % 12));
    if (lastHitVoicing && currentTime - lastHitTime < 1.5) {
      for (const m of lastHitVoicing) targetPCs.add(m % 12);
    }
    const correctNotes = activeNotes.filter(m => targetPCs.has(m % 12));
    renderer.render(visible, currentTime, activeNotes, gameState.lifePercent, correctNotes, isHoldingCorrect ? currentChord : null);

    progression.cleanup(currentTime);
  }

  requestAnimationFrame(gameLoop);
}

// ── Boot ──
init();
