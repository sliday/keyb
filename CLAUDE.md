# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What This Is

A Guitar Hero-style browser game for learning jazz chords. Players hold falling chords on a MIDI keyboard (or computer keyboard fallback) before they cross a hit line. Built with vanilla JS, Web Audio API synthesis (no samples), and DAUB UI.

## Deploy

```bash
npx wrangler pages deploy . --project-name=lo-fi-chords-defence
```

Live at: https://lo-fi-chords-defence.pages.dev

## Development

No build step. Open `index.html` directly or serve with any static server:

```bash
npx serve .
```

No tests, no linter, no bundler. All JS is ES modules loaded from `js/main.js`.

## Architecture

**Entry point:** `index.html` loads DAUB UI + Tonal.js from CDN, then `js/main.js` as module.

**Module graph (imports flow down):**

```
main.js              — game loop, UI wiring, settings, mastery viz
  audio-engine.js    — Web Audio master clock, beat scheduler, synth voices (9 sounds), lead/arp
    drum-patterns.js — 24 drum patterns, performance-based blending
    bassline.js      — 14 bass patterns, 5-tier drone system
    lofi-texture.js  — vinyl crackle/noise generator
  game-state.js      — state machine (menu/playing/paused/over), score, combo, life, mastery
  progression.js     — chord queue, progression templates, mastery-gated family resolution
  chord-data.js      — chord library (voicings as MIDI arrays), families, progression templates
  scoring.js         — chord matching (pitch class comparison), voice leading, timing windows
  renderer.js        — canvas rendering (falling chords, fire trails, hit effects)
  piano-view.js      — on-screen piano keyboard with target highlighting
  melody-guide.js    — scale degree hint display
  midi-input.js      — Web MIDI API wrapper
  keyboard-input.js  — computer keyboard → MIDI note mapping (Z-M = C3-B3, Q-U = C4-B4)
```

**Key concepts:**

- **Mastery system:** Per-family (C, Dm, Em, F, G, Am) stage progression. Stages: Note → Interval → Triad → 7th → Extension. `noteCountGate` (2-5) caps max chord complexity globally. Gate advances when 60% of families master current level.
- **Chord resolution:** `chord-data.js` defines `CHORD_FAMILIES` with stages mapping to `CHORD_LIBRARY` keys. `resolveFamily()`/`resolveFamilyKey()` pick the chord variant matching the family's current mastery stage.
- **Audio scheduling:** Beat-based lookahead scheduler in `audio-engine.js`. Drums, bass, drone complexity all scale with `masteryGate` and `performance` (life + combo).
- **Progression templates:** In `chord-data.js`, gated by `minGate`. `progression.js` picks templates matching current mastery gate using weighted random selection.
- **Scoring:** `scoring.js` `evaluateChord()` compares player pitch classes against chord library entry. Timing windows: Perfect/Good/OK based on time delta. Voice leading bonus for smooth transitions.
- **Settings:** Persisted to `localStorage` key `lofi-settings`. Mastery persisted to `lofi-chords-mastery`.

## External Dependencies (CDN)

- **DAUB UI** (`daub-ui@latest`) — CSS component framework (modals, buttons, navbar)
- **Tonal.js** (`tonal@6.2.0`) — chord detection, note/interval math (accessed via `window.Tonal`)
