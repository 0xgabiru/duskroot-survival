// main.js — DUSKROOT: the game loop, input, and the player. RIN gathers by
// day, builds by dusk, and survives the shade-wolves by night until the
// beacon burns at dawn.

import {
  createWorld, WORLD_W, WORLD_H, VIEW_W, VIEW_H,
  drawGround, drawWorldObjects, drawParticles, updateParticles,
  screenX, screenY,
} from './world.js';
import { advanceDayNight, daylightOf, drawSkyTint, drawDarkness } from './daynight.js';
import { gatherNearest, eatFood, roastBerry } from './gather.js';
import { tryBuild, drawStructures } from './build.js';
import { spawnShadeWolf, updateWolves, swingAxe, drawWolves, drawWolfEyes } from './wolves.js';
import { drawHud } from './hud.js';
import { ensureAudio, playHowl, playWin, playLose, setFireCrackle } from './audio.js';
import { applyShotScene } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

function newGameState(seed) {
  const world = createWorld(seed);
  return {
    time: 0, day: 1, phase: 'day', phaseT: 0,
    mode: 'title',
    player: {
      x: world.campfireSpot.x, y: world.campfireSpot.y + 110,
      hp: 100, hunger: 100, facing: -Math.PI / 2, swingT: 0, speed: 168,
    },
    inv: { wood: 0, stone: 0, berry: 0, roasted: 0 },
    world,
    campfires: [], shelters: [],
    beacon: { built: false, building: false, progress: 0, lit: false },
    wolves: [], particles: [], floaters: [],
    camera: { x: world.campfireSpot.x, y: world.campfireSpot.y + 110, zoom: 2 },
    keys: {}, mouse: { x: VIEW_W / 2, y: 220, down: false },
    buildMenu: false, message: '', messageT: 99,
    stats: { chopped: 0, gathered: 0, built: 0, roasted: 0, wolvesSlain: 0, swings: 0 },
    hurtFlash: 0, loseReason: '',
    shot: null, shotFrozen: false, shotT: 0,
    nightSpawnT: 0,
  };
}

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') ?? 1337) || 1337;
let state = newGameState(seed);
if (params.get('shot')) {
  state.shot = params.get('shot');
  applyShotScene(state, state.shot);
}

function startGame() {
  ensureAudio();
  if (state.mode === 'title') state.mode = 'playing';
}

function loseGame(reason) {
  state.mode = 'lost';
  state.loseReason = reason;
  playLose();
  setFireCrackle(false);
}

function update(state, dt) {
  state.time += dt;
  const p = state.player;
  // Hunger always drains; an empty belly eats health.
  p.hunger = Math.max(0, p.hunger - 0.34 * dt);
  if (p.hunger <= 0) {
    p.hp -= 2 * dt;
    if (p.hp <= 0) { p.hp = 0; loseGame('Hunger took RIN before the dawn did.'); return; }
  }
  // Movement.
  let mx = 0, my = 0;
  if (state.keys['KeyW'] || state.keys['ArrowUp']) my -= 1;
  if (state.keys['KeyS'] || state.keys['ArrowDown']) my += 1;
  if (state.keys['KeyA'] || state.keys['ArrowLeft']) mx -= 1;
  if (state.keys['KeyD'] || state.keys['ArrowRight']) mx += 1;
  if (mx !== 0 || my !== 0) {
    const m = Math.hypot(mx, my);
    p.x = Math.max(40, Math.min(WORLD_W - 40, p.x + (mx / m) * p.speed * dt));
    p.y = Math.max(40, Math.min(WORLD_H - 40, p.y + (my / m) * p.speed * dt));
  }
  // Aim follows the mouse.
  const wx = state.camera.x + (state.mouse.x - VIEW_W / 2) / state.camera.zoom;
  const wy = state.camera.y + (state.mouse.y - VIEW_H / 2) / state.camera.zoom;
  p.facing = Math.atan2(wy - p.y, wx - p.x);
  if (p.swingT > 0) p.swingT = Math.max(0, p.swingT - dt / 0.35);
  for (const t of state.world.trees) t.shake = Math.max(0, t.shake - dt * 2);
  // The clock.
  const events = advanceDayNight(state, dt);
  for (const ev of events) {
    if (ev === 'nightfall') {
      const count = 2 + state.day;
      for (let i = 0; i < count; i++) spawnShadeWolf(state);
      state.nightSpawnT = 0;
      playHowl();
      state.message = `Night ${state.day} — the shade-wolves are out. Stay in the light.`;
      state.messageT = 0;
    } else if (ev === 'dawn') {
      state.message = `Dawn of day ${state.day} — you survived the night.`;
      state.messageT = 0;
    } else if (ev === 'win') {
      state.mode = 'won';
      playWin();
      setFireCrackle(false);
    }
  }
  if (state.phase === 'night' && state.mode === 'playing') {
    state.nightSpawnT += dt;
    const cap = 3 + state.day;
    if (state.nightSpawnT > 25 && state.wolves.length < cap) {
      state.nightSpawnT = 0;
      spawnShadeWolf(state);
    }
  }
  updateWolves(state, dt);
  updateParticles(state, dt);
  // A lit campfire nearby warms RIN back up and crackles.
  const nearFire = state.campfires.some((c) => Math.hypot(c.x - p.x, c.y - p.y) < 200);
  if (nearFire && p.hp < 100) p.hp = Math.min(100, p.hp + 1.5 * dt);
  setFireCrackle(nearFire && state.mode === 'playing');
  // Camera eases after RIN.
  const k = Math.min(1, dt * 5);
  state.camera.x += (p.x - state.camera.x) * k;
  state.camera.y += (p.y - state.camera.y) * k;
  state.messageT += dt;
  state.hurtFlash = Math.max(0, state.hurtFlash - dt * 2);
}

// RIN, the forager of Hollowmere: a hooded figure in a deep-teal cloak,
// axe in hand, big enough in frame to read at a glance.
function drawPlayer(ctx, state, time) {
  const p = state.player;
  const sx = screenX(state, p.x), sy = screenY(state, p.y);
  const z = state.camera.zoom;
  const dir = Math.cos(p.facing) >= 0 ? 1 : -1;
  ctx.fillStyle = 'rgba(0,0,0,0.32)';
  ctx.beginPath();
  ctx.ellipse(sx, sy + 8 * z, 22 * z, 8 * z, 0, 0, Math.PI * 2);
  ctx.fill();
  // Cloak.
  ctx.fillStyle = '#2e5d54';
  ctx.beginPath();
  ctx.moveTo(sx - 16 * z, sy + 6 * z);
  ctx.quadraticCurveTo(sx - 19 * z, sy - 30 * z, sx - 9 * z, sy - 44 * z);
  ctx.lineTo(sx + 9 * z, sy - 44 * z);
  ctx.quadraticCurveTo(sx + 19 * z, sy - 30 * z, sx + 16 * z, sy + 6 * z);
  ctx.quadraticCurveTo(sx, sy + 12 * z, sx - 16 * z, sy + 6 * z);
  ctx.fill();
  ctx.strokeStyle = '#7fb069';
  ctx.lineWidth = 2 * z;
  ctx.beginPath();
  ctx.moveTo(sx - 16 * z, sy + 4 * z);
  ctx.quadraticCurveTo(sx, sy + 10 * z, sx + 16 * z, sy + 4 * z);
  ctx.stroke();
  // Hood and face.
  ctx.fillStyle = '#24463e';
  ctx.beginPath();
  ctx.arc(sx, sy - 48 * z, 13 * z, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1a2f28';
  ctx.beginPath();
  ctx.arc(sx + dir * 3 * z, sy - 47 * z, 8 * z, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffe9a8';
  ctx.beginPath();
  ctx.arc(sx + dir * 5 * z, sy - 49 * z, 1.8 * z, 0, Math.PI * 2);
  ctx.arc(sx + dir * 1 * z, sy - 49 * z, 1.8 * z, 0, Math.PI * 2);
  ctx.fill();
  // Belt.
  ctx.strokeStyle = '#c9a06a';
  ctx.lineWidth = 3 * z;
  ctx.beginPath();
  ctx.moveTo(sx - 15 * z, sy - 16 * z);
  ctx.lineTo(sx + 15 * z, sy - 16 * z);
  ctx.stroke();
  // Axe: held at the side, swept in an arc while swinging.
  const shoulderX = sx + dir * 10 * z, shoulderY = sy - 28 * z;
  let axeAng = p.facing;
  if (p.swingT > 0) {
    const sw = 1 - p.swingT;
    axeAng = p.facing - 1.5 + sw * 2.6;
  }
  const hx = shoulderX + Math.cos(axeAng) * 26 * z;
  const hy = shoulderY + Math.sin(axeAng) * 26 * z;
  ctx.strokeStyle = '#6b4423';
  ctx.lineWidth = 4 * z;
  ctx.beginPath();
  ctx.moveTo(shoulderX, shoulderY);
  ctx.lineTo(hx, hy);
  ctx.stroke();
  ctx.fillStyle = '#b9bec6';
  ctx.beginPath();
  ctx.moveTo(hx, hy);
  ctx.lineTo(hx + Math.cos(axeAng + 0.9) * 12 * z, hy + Math.sin(axeAng + 0.9) * 12 * z);
  ctx.lineTo(hx + Math.cos(axeAng - 0.5) * 12 * z, hy + Math.sin(axeAng - 0.5) * 12 * z);
  ctx.closePath();
  ctx.fill();
  // Swing arc flash.
  if (p.swingT > 0.45) {
    ctx.strokeStyle = `rgba(255,233,168,${(p.swingT - 0.45) * 1.4})`;
    ctx.lineWidth = 3 * z;
    ctx.beginPath();
    ctx.arc(sx, sy - 20 * z, 52 * z, p.facing - 1.4, p.facing + 0.6);
    ctx.stroke();
  }
}

function render(state) {
  const t = state.shotFrozen ? state.shotT : state.time;
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  drawGround(ctx, state, daylightOf(state));
  drawWorldObjects(ctx, state, t);
  drawStructures(ctx, state, t);
  drawWolves(ctx, state, t);
  drawPlayer(ctx, state, t);
  drawSkyTint(ctx, state);
  const lights = [{ x: screenX(state, state.player.x), y: screenY(state, state.player.y), r: 120 }];
  for (const c of state.campfires) {
    lights.push({ x: screenX(state, c.x), y: screenY(state, c.y), r: 300 });
  }
  if (state.beacon.lit) {
    lights.push({ x: screenX(state, state.world.beaconSite.x), y: screenY(state, state.world.beaconSite.y), r: 430 });
  }
  // A shelter's lantern: a second pool of warm light at night, so the
  // night frame has depth instead of one fire in a black void.
  for (const s of state.shelters) {
    lights.push({ x: screenX(state, s.x), y: screenY(state, s.y), r: 200 });
  }
  drawDarkness(ctx, state, lights);
  // Emissive things read through the dark: axe sparks, embers, wolf eyes.
  drawParticles(ctx, state);
  drawWolfEyes(ctx, state, t);
  drawHud(ctx, state);
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!state.shotFrozen && state.mode === 'playing') update(state, dt);
  render(state);
  // In shot mode the frame is frozen and deterministic: tell the screenshot
  // run the first painted frame is the one to take.
  if (state.shotFrozen && !window.__shotReady) {
    window.__shotReady = true;
    document.title = `DUSKROOT — shot ${state.shot}`;
  }
  requestAnimationFrame(frame);
}

window.addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  if (e.repeat) return;
  state.keys[e.code] = true;
  ensureAudio();
  if (state.mode === 'title') { startGame(); return; }
  if ((state.mode === 'won' || state.mode === 'lost') && e.code === 'KeyR') {
    state = newGameState(seed);
    state.mode = 'playing';
    return;
  }
  if (state.mode !== 'playing') {
    if (e.code === 'Escape' && state.mode === 'paused') state.mode = 'playing';
    return;
  }
  if (e.code === 'Escape') {
    state.mode = 'paused';
    state.buildMenu = false;
    setFireCrackle(false);
    return;
  }
  if (e.code === 'KeyE') gatherNearest(state);
  else if (e.code === 'KeyF') eatFood(state);
  else if (e.code === 'KeyR') roastBerry(state);
  else if (e.code === 'KeyQ') state.buildMenu = !state.buildMenu;
  else if (e.code === 'Space') swingAxe(state);
  else if (state.buildMenu && e.code === 'Digit1') tryBuild(state, 'campfire');
  else if (state.buildMenu && e.code === 'Digit2') tryBuild(state, 'shelter');
  else if (state.buildMenu && e.code === 'Digit3') tryBuild(state, 'beacon');
});

window.addEventListener('keyup', (e) => { state.keys[e.code] = false; });

canvas.addEventListener('mousemove', (e) => {
  const r = canvas.getBoundingClientRect();
  state.mouse.x = ((e.clientX - r.left) / r.width) * VIEW_W;
  state.mouse.y = ((e.clientY - r.top) / r.height) * VIEW_H;
});

canvas.addEventListener('mousedown', (e) => {
  ensureAudio();
  if (state.mode === 'title') { startGame(); return; }
  if (state.mode !== 'playing') return;
  state.mouse.down = true;
  swingAxe(state);
});

window.addEventListener('mouseup', () => { state.mouse.down = false; });

requestAnimationFrame(frame);
