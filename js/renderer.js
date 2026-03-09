// Renderer — Canvas falling blocks, life bar, fire trails for correct notes

import { ALL_NOTES as NOTE_NAMES } from './chord-data.js';

const BLOCK_HEIGHT = 28;
const GHOST_HEIGHT = 20;
const BLOCK_RADIUS = 6;
const GHOST_RADIUS = 4;
const HIT_LINE_Y_RATIO = 0.91; // hit line at 91% of canvas height (slightly above bottom)
const MIDI_LOW = 36;
const MIDI_HIGH = 96;

const COLORS = {
  root: '#c2956b',
  third: '#7dcea0',
  fifth: '#7db5ce',
  seventh: '#ceb57d',
  extension: '#b57dce',
};

// Fire particles pool
const MAX_PARTICLES = 200;

export class Renderer {
  constructor(canvas, pianoView) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.pianoView = pianoView;
    this._dpr = window.devicePixelRatio || 1;
    this._resize();
    this._particles = [];
    this._time = 0;

    this._resizeObserver = new ResizeObserver(() => this._resize());
    this._resizeObserver.observe(canvas.parentElement);
  }

  _resize() {
    const parent = this.canvas.parentElement;
    const w = parent.clientWidth;
    const h = parent.clientHeight;
    this.canvas.width = w * this._dpr;
    this.canvas.height = h * this._dpr;
    this.canvas.style.width = w + 'px';
    this.canvas.style.height = h + 'px';
    this.ctx.setTransform(this._dpr, 0, 0, this._dpr, 0, 0);
    this.width = w;
    this.height = h;
  }

  render(visibleChords, currentTime, activeNotes, lifePercent, correctNotes, engagedChord) {
    this._time = currentTime;
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.width, this.height);

    this._drawLanes(ctx);
    this._drawHitLine(ctx);

    // Trails + fire for active notes (fire only on correct ones)
    if (activeNotes && activeNotes.length > 0) {
      const correctSet = new Set(correctNotes || []);
      this._drawTrails(ctx, activeNotes, correctSet);
    }

    // Update and draw fire particles
    this._updateParticles(ctx);

    // Chord blocks
    for (const chord of visibleChords) {
      this._drawChordBlock(ctx, chord, currentTime, chord === engagedChord);
    }
  }

  // ── Life Bar ──
  _drawLifeBar(ctx, pct) {
    const barW = 6;
    const barH = this.height - 20;
    const x = 4;
    const y = 10;
    const fillH = barH * pct;

    // Background
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    this._roundRect(ctx, x, y, barW, barH, 3);
    ctx.fill();

    // Fill — color shifts from green → yellow → red
    let color;
    if (pct > 0.6) color = '#7dcea0';
    else if (pct > 0.3) color = '#ceb57d';
    else color = '#ce7d7d';

    // Glow
    ctx.shadowColor = color;
    ctx.shadowBlur = 8;
    ctx.fillStyle = color;
    this._roundRect(ctx, x, y + barH - fillH, barW, fillH, 3);
    ctx.fill();
    ctx.shadowBlur = 0;

    // Pulse when low
    if (pct < 0.3) {
      const pulse = 0.3 + 0.3 * Math.sin(this._time * 6);
      ctx.globalAlpha = pulse;
      ctx.fillStyle = '#ce7d7d';
      this._roundRect(ctx, x - 2, y + barH - fillH - 2, barW + 4, fillH + 4, 4);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  }

  // ── Note Trails with Fire Effect ──
  _drawTrails(ctx, activeNotes, correctSet) {
    for (const midi of activeNotes) {
      const pos = this.pianoView.getKeyPos(midi);
      if (!pos) continue;
      const isCorrect = correctSet.has(midi);
      const cx = this._pianoToCanvasX(pos.x);
      const w = this._pianoToCanvasW(pos.width);
      const hitY = this.height * HIT_LINE_Y_RATIO;
      const trailH = hitY * (isCorrect ? 0.6 : 0.3);

      if (isCorrect) {
        // FIRE trail for correct notes
        const fireColors = [
          'rgba(255, 100, 20, 0.7)',
          'rgba(255, 160, 40, 0.5)',
          'rgba(255, 220, 80, 0.3)',
          'rgba(255, 255, 200, 0)',
        ];
        const grad = ctx.createLinearGradient(cx, hitY, cx, hitY - trailH);
        grad.addColorStop(0, fireColors[0]);
        grad.addColorStop(0.25, fireColors[1]);
        grad.addColorStop(0.6, fireColors[2]);
        grad.addColorStop(1, fireColors[3]);
        ctx.fillStyle = grad;

        // Flickering width
        const flicker = 1 + 0.15 * Math.sin(this._time * 15 + midi);
        ctx.fillRect(cx - w * 0.5 * flicker, hitY - trailH, w * flicker, trailH);

        // White-hot core
        const coreGrad = ctx.createLinearGradient(cx, hitY, cx, hitY - trailH * 0.4);
        coreGrad.addColorStop(0, 'rgba(255, 255, 240, 0.8)');
        coreGrad.addColorStop(1, 'rgba(255, 200, 100, 0)');
        ctx.fillStyle = coreGrad;
        ctx.fillRect(cx - w * 0.2, hitY - trailH * 0.4, w * 0.4, trailH * 0.4);

        // Spawn fire particles
        if (this._particles.length < MAX_PARTICLES && Math.random() < 0.4) {
          this._particles.push({
            x: cx + (Math.random() - 0.5) * w * 0.8,
            y: hitY - Math.random() * trailH * 0.3,
            vx: (Math.random() - 0.5) * 0.5,
            vy: -1 - Math.random() * 2,
            life: 0.5 + Math.random() * 0.5,
            maxLife: 0.5 + Math.random() * 0.5,
            size: 2 + Math.random() * 3,
          });
        }

        // Base glow
        ctx.beginPath();
        ctx.arc(cx, hitY, w * 0.7, 0, Math.PI * 2);
        const glowGrad = ctx.createRadialGradient(cx, hitY, 0, cx, hitY, w * 0.7);
        glowGrad.addColorStop(0, 'rgba(255, 140, 40, 0.5)');
        glowGrad.addColorStop(1, 'rgba(255, 100, 20, 0)');
        ctx.fillStyle = glowGrad;
        ctx.fill();
      } else {
        // Normal subtle trail for wrong/neutral notes
        const grad = ctx.createLinearGradient(cx, hitY, cx, hitY - trailH);
        grad.addColorStop(0, 'rgba(194, 149, 107, 0.35)');
        grad.addColorStop(0.3, 'rgba(194, 149, 107, 0.15)');
        grad.addColorStop(1, 'rgba(194, 149, 107, 0)');
        ctx.fillStyle = grad;
        ctx.fillRect(cx - w * 0.35, hitY - trailH, w * 0.7, trailH);
      }
    }
  }

  _updateParticles(ctx) {
    const dt = 0.016;
    for (let i = this._particles.length - 1; i >= 0; i--) {
      const p = this._particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.life -= dt;
      if (p.life <= 0) {
        this._particles.splice(i, 1);
        continue;
      }
      const t = p.life / p.maxLife;
      const r = Math.round(255);
      const g = Math.round(100 + 120 * t);
      const b = Math.round(20 * t);
      ctx.globalAlpha = t * 0.8;
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * t, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // ── Lanes ──
  _drawLanes(ctx) {
    ctx.strokeStyle = 'rgba(255,255,255,0.03)';
    ctx.lineWidth = 1;
    for (let midi = MIDI_LOW; midi <= MIDI_HIGH; midi++) {
      const pos = this.pianoView.getKeyPos(midi);
      if (!pos) continue;
      const x = this._pianoToCanvasX(pos.x);
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, this.height);
      ctx.stroke();
    }
  }

  // ── Hit Line ──
  _drawHitLine(ctx) {
    const y = this.height * HIT_LINE_Y_RATIO;
    ctx.strokeStyle = 'rgba(194, 149, 107, 0.25)';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(this.width, y);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // ── Chord Block (continuous bar) ──
  _drawChordBlock(ctx, chord, currentTime, engaged) {
    ctx.save();
    try {
      const fallSpan = chord.targetTime - chord.spawnTime;
      const progress = (currentTime - chord.spawnTime) / fallSpan;
      const hitY = this.height * HIT_LINE_Y_RATIO;
      const yHead = progress * hitY; // leading edge reaches hit line at targetTime

      // Compute bar height from chord duration (with gap between consecutive chords)
      const durationSec = (chord.endTime || chord.targetTime) - chord.targetTime;
      const pxPerSec = hitY / fallSpan;
      const GAP_PX = 8;
      const barHeight = Math.max(BLOCK_HEIGHT, durationSec * pxPerSec - GAP_PX);

      const yTop = yHead - barHeight; // trailing edge (tail, above head)
      const yBottom = yHead;          // head position

      if (yTop > this.height + BLOCK_HEIGHT || yBottom < -barHeight) return;

      const voicing = chord.chordData?.voicings[chord.voicingIndex] || [];
      const isPassing = chord.passing || false;
      const alpha = chord.evaluated ? (chord.hit ? 0.15 : 0.3) : (isPassing ? 0.7 : 1);

      // Ghost indicators (head area only, not full bar)
      if (!chord.evaluated) {
        const ghostH = BLOCK_HEIGHT;
        const pitchClasses = new Set(voicing.map(m => m % 12));
        const voicingSet = new Set(voicing);
        for (const pc of pitchClasses) {
          const pcInOctave = pc >= 0 ? pc : pc + 12;
          for (let octMidi = MIDI_LOW + pcInOctave - (MIDI_LOW % 12); octMidi <= MIDI_HIGH; octMidi += 12) {
            if (octMidi < MIDI_LOW) continue;
            if (voicingSet.has(octMidi)) continue;
            const gPos = this.pianoView.getKeyPos(octMidi);
            if (!gPos) continue;
            const gx = this._pianoToCanvasX(gPos.left);
            const gw = this._pianoToCanvasW(gPos.width);
            const origIdx = voicing.findIndex(m => m % 12 === pc);
            const color = this._getNoteColor(origIdx, voicing.length);
            ctx.globalAlpha = 0.12;
            ctx.fillStyle = color;
            this._roundRect(ctx, gx, yBottom - ghostH, gw, ghostH, GHOST_RADIUS);
            ctx.fill();
          }
        }
      }

      // Main bars
      const passingColor = '#dbb870'; // gold/amber for passing chords
      for (let i = 0; i < voicing.length; i++) {
        const midi = voicing[i];
        const pos = this.pianoView.getKeyPos(midi);
        if (!pos) continue;

        const x = this._pianoToCanvasX(pos.left);
        const w = this._pianoToCanvasW(pos.width);
        const color = isPassing ? passingColor : this._getNoteColor(i, voicing.length);

        // Bar body
        ctx.globalAlpha = alpha * (isPassing ? 0.35 : 0.6);
        ctx.fillStyle = color;
        this._roundRect(ctx, x, yTop, w, barHeight, BLOCK_RADIUS);
        ctx.fill();

        // Head cap
        const headH = Math.min(BLOCK_HEIGHT, barHeight);
        if (isPassing) {
          // Dashed outline for passing chords + shimmer
          const shimmer = 0.5 + 0.3 * Math.sin(this._time * 6 + i);
          ctx.globalAlpha = alpha * shimmer;
          ctx.strokeStyle = passingColor;
          ctx.lineWidth = 2;
          ctx.setLineDash([4, 3]);
          this._roundRect(ctx, x, yBottom - headH, w, headH, BLOCK_RADIUS);
          ctx.stroke();
          ctx.setLineDash([]);
        } else {
          // Solid fill for normal chords
          ctx.globalAlpha = alpha;
          ctx.fillStyle = color;
          this._roundRect(ctx, x, yBottom - headH, w, headH, BLOCK_RADIUS);
          ctx.fill();

          // Gradient overlay on head
          const grad = ctx.createLinearGradient(x, yBottom - headH, x, yBottom);
          grad.addColorStop(0, 'rgba(255,255,255,0.15)');
          grad.addColorStop(1, 'rgba(0,0,0,0.1)');
          ctx.fillStyle = grad;
          this._roundRect(ctx, x, yBottom - headH, w, headH, BLOCK_RADIUS);
          ctx.fill();
        }

        // Note name on the head
        const noteName = NOTE_NAMES[midi % 12];
        ctx.globalAlpha = alpha;
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 11px Cabin, system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(noteName, x + w / 2, yBottom - headH / 2);

        // Engaged glow — pulsing outline when player holds correct chord
        if (engaged) {
          const pulse = 0.5 + 0.5 * Math.sin(this._time * 8);
          ctx.globalAlpha = 0.3 + 0.4 * pulse;
          ctx.strokeStyle = isPassing ? passingColor : '#7dcea0';
          ctx.lineWidth = 2;
          ctx.shadowColor = isPassing ? passingColor : '#7dcea0';
          ctx.shadowBlur = 10 + 6 * pulse;
          this._roundRect(ctx, x - 1, yTop - 1, w + 2, barHeight + 2, BLOCK_RADIUS);
          ctx.stroke();
          ctx.shadowBlur = 0;
        }
      }
    } finally {
      ctx.restore();
    }
  }

  _getNoteColor(index, total) {
    if (index === 0) return COLORS.root;
    if (index === 1) return COLORS.third;
    if (index === total - 1) return COLORS.seventh;
    if (index === 2) return COLORS.fifth;
    return COLORS.extension;
  }

  _pianoToCanvasX(pianoX) {
    const pianoWidth = this.pianoView.getWidth();
    return (pianoX / pianoWidth) * this.width;
  }

  _pianoToCanvasW(pianoW) {
    const pianoWidth = this.pianoView.getWidth();
    return (pianoW / pianoWidth) * this.width;
  }

  _roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  renderCountdown(label) {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.width, this.height);
    this._drawLanes(ctx);
    if (!label) return;
    ctx.save();
    ctx.fillStyle = '#f0ece4';
    ctx.font = 'bold 120px Fraunces, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(194, 149, 107, 0.6)';
    ctx.shadowBlur = 40;
    ctx.fillText(label, this.width / 2, this.height / 2);
    ctx.shadowBlur = 0;
    ctx.restore();
  }

  destroy() {
    this._resizeObserver.disconnect();
  }
}
