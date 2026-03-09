# keyb.dev — Lo-Fi Chords Hero

> Guitar Hero meets jazz theory — hold falling chords on your keyboard while lo-fi beats play

![Gameplay Screenshot](screenshots/gameplay.png)

## Play Now

**[keyb.dev](https://keyb.dev)** or [lo-fi-chords-defence.pages.dev](https://lo-fi-chords-defence.pages.dev)

## What Is This?

A browser game that teaches jazz chords through gameplay. Chords fall down the screen — hold the right notes on a MIDI keyboard (or your computer keyboard) before they cross the hit line. A lo-fi beat plays in the background, and the music gets more complex as you improve.

## Features

- **MIDI keyboard support** via Web MIDI API, with computer keyboard fallback
- **9 synth sounds** — Lo-Fi Piano, Neon Synth, Warm Rhodes, Glass Bell, Tape Keys, Analog Pad, FM Electric, Soft Wurli, Bright Clav
- **Progressive mastery** — Note → Interval → Triad → 7th → Extension, per chord family
- **24 drum patterns** and **14 bass patterns** with performance-based blending
- **5-tier drone system** that evolves with your skill
- **12 keys × 4 scales** — Major, Minor, Dorian, Mixolydian
- **Voice leading bonuses** for smooth chord transitions
- **All audio synthesized** — zero samples, works offline
- **Synthwave lead voice** with detuned saws + sub square + LP filter

## Keyboard Controls

Two octaves mapped to your QWERTY keyboard:

```
Octave 4:  2  3     5  6  7        ← black keys
          Q  W  E  R  T  Y  U      ← white keys (C4–B4)

Octave 3:  S  D     G  H  J        ← black keys
          Z  X  C  V  B  N  M      ← white keys (C3–B3)
```

Or connect any MIDI keyboard — it just works.

## Tech Stack

| Layer | Tech |
|-------|------|
| Language | Vanilla JavaScript (ES modules) |
| Audio | Web Audio API — all synthesis, no samples |
| Music theory | [Tonal.js](https://github.com/tonaljs/tonal) 6.2 |
| UI framework | [DAUB UI](https://daub-ui.pages.dev) |
| Hosting | Cloudflare Pages |
| Tests | Vitest (184 passing) |

## Development

No build step. Open `index.html` directly or serve with any static server:

```bash
npx serve .
```

Run tests:

```bash
npm test
```

## Deploy

```bash
npx wrangler pages deploy . --project-name=lo-fi-chords-defence
```

## Architecture

```
main.js              — game loop, UI wiring, settings, mastery viz
  audio-engine.js    — Web Audio master clock, beat scheduler, 9 synth voices
    drum-patterns.js — 24 drum patterns, performance-based blending
    bassline.js      — 14 bass patterns, 5-tier drone system
    lofi-texture.js  — vinyl crackle/noise generator
  game-state.js      — state machine, score, combo, life, mastery
  progression.js     — chord queue, progression templates, modulation
  chord-data.js      — chord library (voicings as MIDI arrays), families
  scoring.js         — chord matching, voice leading, timing windows
  renderer.js        — canvas rendering (falling chords, fire trails, effects)
  piano-view.js      — on-screen piano with target highlighting
  melody-guide.js    — scale degree hint display
  midi-input.js      — Web MIDI API wrapper
  keyboard-input.js  — computer keyboard → MIDI note mapping
```

## License

MIT
