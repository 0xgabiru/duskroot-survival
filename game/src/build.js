// build.js — turning gathered wood and stone into safety: a campfire that
// holds the dark back, a shelter the wolves will not enter, and the beacon
// that ends the whole ordeal at dawn.

import { burstParticles, addFloater, screenX, screenY } from './world.js';
import { playBuild, playRoast } from './audio.js';

export const BUILD_RECIPES = {
  campfire: { wood: 5, stone: 3, label: 'Campfire', hint: 'light + roast + heal' },
  shelter: { wood: 8, stone: 0, label: 'Shelter', hint: 'wolves will not enter' },
  beacon: { wood: 15, stone: 10, label: 'Beacon', hint: 'day 3+, at the beacon site' },
};

export function canAfford(state, kind) {
  const r = BUILD_RECIPES[kind];
  return state.inv.wood >= r.wood && state.inv.stone >= r.stone;
}

function payCost(state, kind) {
  const r = BUILD_RECIPES[kind];
  state.inv.wood -= r.wood;
  state.inv.stone -= r.stone;
}

// Build menu choices (Q, then 1 / 2 / 3). Campfire and shelter rise where
// RIN stands; the beacon only rises at its stone ring on the hill.
export function tryBuild(state, kind) {
  const p = state.player;
  if (!canAfford(state, kind)) {
    const r = BUILD_RECIPES[kind];
    state.message = `Need ${r.wood} wood and ${r.stone} stone for a ${r.label.toLowerCase()}.`;
    state.messageT = 0;
    return false;
  }
  if (kind === 'campfire') {
    if (state.campfires.some((c) => Math.hypot(c.x - p.x, c.y - p.y) < 120)) {
      state.message = 'Too close to another campfire.';
      state.messageT = 0;
      return false;
    }
    payCost(state, kind);
    const bx = p.x + Math.cos(p.facing) * 70;
    const by = p.y + Math.sin(p.facing) * 70;
    state.campfires.push({ x: bx, y: by, lit: true, phase: Math.random() * 6 });
    state.stats.built += 1;
    playBuild();
    burstParticles(state, bx, by - 10, { count: 18, color: ['#ffcf5e', '#ff8c3a', '#8a5a2e'], speed: 120, size: 5 });
    state.message = 'Campfire lit — the dark keeps its distance here.';
    state.messageT = 0;
    return true;
  }
  if (kind === 'shelter') {
    if (state.shelters.some((s) => Math.hypot(s.x - p.x, s.y - p.y) < 140)) {
      state.message = 'Too close to another shelter.';
      state.messageT = 0;
      return false;
    }
    payCost(state, kind);
    const bx = p.x + Math.cos(p.facing) * 80;
    const by = p.y + Math.sin(p.facing) * 80;
    state.shelters.push({ x: bx, y: by });
    state.stats.built += 1;
    playBuild();
    burstParticles(state, bx, by - 20, { count: 16, color: ['#c9a06a', '#8a5a2e'], speed: 110, size: 5 });
    state.message = 'Shelter raised — wolves will not come inside its ring.';
    state.messageT = 0;
    return true;
  }
  // Beacon: only at the site, only from day 3, and it takes hammering.
  const bs = state.world.beaconSite;
  if (Math.hypot(bs.x - p.x, bs.y - p.y) > 150) {
    state.message = 'The beacon can only rise at the stone ring on the hill.';
    state.messageT = 0;
    return false;
  }
  if (state.day < 3) {
    state.message = 'The beacon frame is too big to raise before day 3.';
    state.messageT = 0;
    return false;
  }
  tryBuildBeacon(state);
  return state.beacon.building;
}

// Start (or continue) the beacon at its site. Materials are paid once.
export function tryBuildBeacon(state) {
  if (state.beacon.built) return;
  if (!state.beacon.building) {
    if (state.day < 3) {
      state.message = 'The beacon can only be raised from day 3.';
      state.messageT = 0;
      return;
    }
    if (!canAfford(state, 'beacon')) {
      state.message = 'The beacon needs 15 wood and 10 stone.';
      state.messageT = 0;
      return;
    }
    payCost(state, 'beacon');
    state.beacon.building = true;
    state.beacon.progress = 0;
    state.message = 'Beacon frame started — hammer it 3 times (E).';
    state.messageT = 0;
  }
  hammerBeacon(state);
}

export function hammerBeacon(state) {
  if (!state.beacon.building || state.beacon.built) return;
  state.beacon.progress += 1;
  playBuild();
  const bs = state.world.beaconSite;
  burstParticles(state, bs.x, bs.y - 40, { count: 14, color: ['#c9a06a', '#ffd27a'], speed: 130, size: 5 });
  addFloater(state, bs.x, bs.y - 90, `Beacon ${state.beacon.progress}/3`, '#ffd27a');
  if (state.beacon.progress >= 3) {
    state.beacon.built = true;
    state.beacon.building = false;
    state.stats.built += 1;
    state.message = 'Beacon built! Light it at night — dawn after that is rescue.';
    state.messageT = 0;
  }
}

export function lightBeacon(state) {
  if (!state.beacon.built || state.beacon.lit) return;
  state.beacon.lit = true;
  playRoast();
  const bs = state.world.beaconSite;
  burstParticles(state, bs.x, bs.y - 60, { count: 30, color: ['#ffcf5e', '#ff8c3a', '#ffe9a8'], speed: 200, size: 6, gravity: -120 });
  state.message = 'The beacon burns! Survive until dawn and the ship will see it.';
  state.messageT = 0;
}

function drawCampfire(ctx, state, c, time) {
  const sx = screenX(state, c.x), sy = screenY(state, c.y);
  const z = state.camera.zoom;
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(sx, sy + 6 * z, 30 * z, 11 * z, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#7d7f85';
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(sx + Math.cos(a) * 24 * z, sy + Math.sin(a) * 9 * z, 5 * z, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = '#5d3a22';
  ctx.lineWidth = 5 * z;
  ctx.beginPath();
  ctx.moveTo(sx - 16 * z, sy + 2 * z); ctx.lineTo(sx + 16 * z, sy - 2 * z);
  ctx.moveTo(sx + 16 * z, sy + 2 * z); ctx.lineTo(sx - 16 * z, sy - 2 * z);
  ctx.stroke();
  const flick = Math.sin(time * 9 + c.phase) * 0.25 + Math.sin(time * 23 + c.phase * 2) * 0.12;
  const fh = (26 + flick * 8) * z;
  ctx.fillStyle = '#ff8c3a';
  ctx.beginPath();
  ctx.moveTo(sx, sy - 8 * z - fh);
  ctx.quadraticCurveTo(sx + 13 * z, sy - 12 * z, sx + 6 * z, sy);
  ctx.quadraticCurveTo(sx, sy + 4 * z, sx - 6 * z, sy);
  ctx.quadraticCurveTo(sx - 13 * z, sy - 12 * z, sx, sy - 8 * z - fh);
  ctx.fill();
  ctx.fillStyle = '#ffd27a';
  ctx.beginPath();
  ctx.moveTo(sx, sy - 6 * z - fh * 0.55);
  ctx.quadraticCurveTo(sx + 7 * z, sy - 8 * z, sx + 3 * z, sy);
  ctx.quadraticCurveTo(sx, sy + 3 * z, sx - 3 * z, sy);
  ctx.quadraticCurveTo(sx - 7 * z, sy - 8 * z, sx, sy - 6 * z - fh * 0.55);
  ctx.fill();
}

function drawShelter(ctx, state, s) {
  const sx = screenX(state, s.x), sy = screenY(state, s.y);
  const z = state.camera.zoom;
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(sx, sy + 8 * z, 46 * z, 14 * z, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#8a5a2e';
  ctx.beginPath();
  ctx.moveTo(sx - 44 * z, sy + 6 * z);
  ctx.lineTo(sx, sy - 52 * z);
  ctx.lineTo(sx + 44 * z, sy + 6 * z);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#a8763e';
  for (let i = -2; i <= 2; i++) {
    ctx.fillRect(sx + i * 16 * z - 3 * z, sy - 44 * z + Math.abs(i) * 9 * z, 6 * z, 48 * z - Math.abs(i) * 9 * z);
  }
  ctx.fillStyle = '#3d2b1a';
  ctx.beginPath();
  ctx.moveTo(sx - 30 * z, sy + 6 * z);
  ctx.lineTo(sx, sy - 34 * z);
  ctx.lineTo(sx + 30 * z, sy + 6 * z);
  ctx.closePath();
  ctx.fill();
}

function drawBeacon(ctx, state, time) {
  const bs = state.world.beaconSite;
  const sx = screenX(state, bs.x), sy = screenY(state, bs.y);
  const z = state.camera.zoom;
  ctx.fillStyle = '#6f6f75';
  ctx.beginPath();
  ctx.ellipse(sx, sy + 4 * z, 40 * z, 14 * z, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#8d9299';
  ctx.beginPath();
  ctx.ellipse(sx, sy, 34 * z, 12 * z, 0, 0, Math.PI * 2);
  ctx.fill();
  if (state.beacon.building) {
    ctx.strokeStyle = '#c9a06a';
    ctx.lineWidth = 6 * z;
    const h = 20 + state.beacon.progress * 18;
    ctx.beginPath();
    ctx.moveTo(sx - 18 * z, sy); ctx.lineTo(sx - 8 * z, sy - h * z);
    ctx.moveTo(sx + 18 * z, sy); ctx.lineTo(sx + 8 * z, sy - h * z);
    ctx.moveTo(sx, sy); ctx.lineTo(sx, sy - (h + 12) * z);
    ctx.stroke();
    return;
  }
  if (!state.beacon.built) return;
  ctx.strokeStyle = '#5d3a22';
  ctx.lineWidth = 7 * z;
  ctx.beginPath();
  ctx.moveTo(sx - 20 * z, sy); ctx.lineTo(sx, sy - 64 * z); ctx.lineTo(sx + 20 * z, sy);
  ctx.moveTo(sx, sy); ctx.lineTo(sx, sy - 70 * z);
  ctx.stroke();
  ctx.fillStyle = '#c9a06a';
  ctx.beginPath();
  ctx.ellipse(sx, sy - 58 * z, 22 * z, 9 * z, 0, 0, Math.PI * 2);
  ctx.fill();
  if (state.beacon.lit) {
    const flick = Math.sin(time * 8) * 0.2 + Math.sin(time * 19) * 0.1;
    const fh = (70 + flick * 18) * z;
    ctx.fillStyle = '#ff8c3a';
    ctx.beginPath();
    ctx.moveTo(sx, sy - 64 * z - fh);
    ctx.quadraticCurveTo(sx + 20 * z, sy - 70 * z, sx + 9 * z, sy - 56 * z);
    ctx.quadraticCurveTo(sx, sy - 48 * z, sx - 9 * z, sy - 56 * z);
    ctx.quadraticCurveTo(sx - 20 * z, sy - 70 * z, sx, sy - 64 * z - fh);
    ctx.fill();
    ctx.fillStyle = '#ffe9a8';
    ctx.beginPath();
    ctx.moveTo(sx, sy - 62 * z - fh * 0.5);
    ctx.quadraticCurveTo(sx + 10 * z, sy - 66 * z, sx + 4 * z, sy - 56 * z);
    ctx.quadraticCurveTo(sx, sy - 50 * z, sx - 4 * z, sy - 56 * z);
    ctx.quadraticCurveTo(sx - 10 * z, sy - 66 * z, sx, sy - 62 * z - fh * 0.5);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,220,140,0.16)';
    ctx.beginPath();
    ctx.moveTo(sx - 8 * z, sy - 64 * z - fh);
    ctx.lineTo(sx + 8 * z, sy - 64 * z - fh);
    ctx.lineTo(sx + 26 * z, sy - 190 * z);
    ctx.lineTo(sx - 26 * z, sy - 190 * z);
    ctx.closePath();
    ctx.fill();
  }
}

export function drawStructures(ctx, state, time) {
  const items = [];
  for (const c of state.campfires) items.push({ y: c.y, draw: () => drawCampfire(ctx, state, c, time) });
  for (const s of state.shelters) items.push({ y: s.y, draw: () => drawShelter(ctx, state, s) });
  items.push({ y: state.world.beaconSite.y, draw: () => drawBeacon(ctx, state, time) });
  items.sort((a, b) => a.y - b.y);
  for (const it of items) it.draw();
}
