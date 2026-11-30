// daynight.js — the day-night rhythm of Hollowmere: a 90-second day, a
// 60-second night, the light that drains away at dusk and the dark that
// makes the campfire the only safe place.

import { DAY_LEN, NIGHT_LEN, VIEW_W, VIEW_H } from './world.js';

export function daylightOf(state) {
  if (state.phase === 'day') {
    const f = state.phaseT / DAY_LEN;
    if (f < 0.55) return 1;
    if (f < 0.8) return 1 - ((f - 0.55) / 0.25) * 0.55;
    return 0.45 - ((f - 0.8) / 0.2) * 0.3;
  }
  const f = state.phaseT / NIGHT_LEN;
  if (f < 0.7) return 0.15;
  return 0.15 + ((f - 0.7) / 0.3) * 0.3;
}

export function phaseLabel(state) {
  if (state.phase === 'day') {
    const f = state.phaseT / DAY_LEN;
    if (f < 0.3) return `Day ${state.day} — Morning`;
    if (f < 0.65) return `Day ${state.day} — Afternoon`;
    return `Day ${state.day} — Dusk`;
  }
  return `Night ${state.day} — the wolves are out`;
}

// Advances the clock. Returns an array of events: 'nightfall', 'dawn',
// and 'win' when the lit beacon sees a dawn.
export function advanceDayNight(state, dt) {
  const events = [];
  state.phaseT += dt;
  if (state.phase === 'day' && state.phaseT >= DAY_LEN) {
    state.phase = 'night';
    state.phaseT = 0;
    events.push('nightfall');
  } else if (state.phase === 'night' && state.phaseT >= NIGHT_LEN) {
    state.phase = 'day';
    state.phaseT = 0;
    state.day += 1;
    for (const b of state.world.bushes) b.picks = 3;
    events.push('dawn');
    if (state.beacon.lit) events.push('win');
  }
  return events;
}

// Warm tint at dusk, cold tint at night. Drawn over the world, under the HUD.
export function drawSkyTint(ctx, state) {
  const dl = daylightOf(state);
  if (dl > 0.85) return;
  if (state.phase === 'day') {
    ctx.fillStyle = `rgba(214, 110, 44, ${(0.85 - dl) * 0.28})`;
  } else {
    ctx.fillStyle = `rgba(10, 16, 44, ${(0.85 - dl) * 0.30})`;
  }
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}

let darkCanvas = null;

function getDarkCanvas() {
  if (!darkCanvas) {
    darkCanvas = document.createElement('canvas');
    darkCanvas.width = VIEW_W;
    darkCanvas.height = VIEW_H;
  }
  return darkCanvas;
}

// Darkness with holes punched for every light. `lights` are screen-space
// { x, y, r, soft } entries; r is the fully-lit radius.
export function drawDarkness(ctx, state, lights) {
  const dl = daylightOf(state);
  if (dl > 0.75) return;
  const alpha = Math.min(0.88, (0.75 - dl) * 1.5);
  const dc = getDarkCanvas();
  const dctx = dc.getContext('2d');
  dctx.clearRect(0, 0, VIEW_W, VIEW_H);
  dctx.globalCompositeOperation = 'source-over';
  dctx.fillStyle = `rgba(5, 8, 20, ${alpha})`;
  dctx.fillRect(0, 0, VIEW_W, VIEW_H);
  dctx.globalCompositeOperation = 'destination-out';
  for (const L of lights) {
    const g = dctx.createRadialGradient(L.x, L.y, L.r * 0.25, L.x, L.y, L.r);
    g.addColorStop(0, 'rgba(0,0,0,1)');
    g.addColorStop(0.7, 'rgba(0,0,0,0.85)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    dctx.fillStyle = g;
    dctx.beginPath();
    dctx.arc(L.x, L.y, L.r, 0, Math.PI * 2);
    dctx.fill();
  }
  ctx.drawImage(dc, 0, 0);
}
