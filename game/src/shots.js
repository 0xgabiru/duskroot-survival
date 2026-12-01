// shots.js — scripted, deterministic scenes for the four screenshots. Each
// scene poses the real game (real code, real rendering) at a frozen moment:
// the same world, the same renderer, no compositing, no edits.

import { burstParticles, addFloater } from './world.js';
import { DAY_LEN } from './world.js';

function freezeParticles(state, frac) {
  // The simulation is frozen, so the burst never gets to fly: advance each
  // particle along its own velocity for the frozen slice of its life, so
  // the screenshot shows the starburst mid-flight, not a single dot.
  for (const p of state.particles) {
    p.life = p.maxLife * frac;
    p.x += p.vx * p.life;
    p.y += p.vy * p.life + 0.5 * p.gravity * p.life * p.life;
  }
}

function setCameraOnPlayer(state) {
  state.camera.x = state.player.x;
  state.camera.y = state.player.y;
}

function shotProps(state, defs) {
  // Deterministic set dressing for a shot: extra trees, stones and bushes
  // at fixed offsets from the player, so no frame reads as empty ground.
  // Every offset stays >120 units from the player, so no interact prompt
  // pops up in the shot. Fixed numbers only — no Math.random here.
  const px = state.player.x, py = state.player.y;
  for (const [dx, dy, size] of defs.t || []) {
    state.world.trees.push({ x: px + dx, y: py + dy, hp: 3, shake: 0, sway: 1.3, size: size || 1 });
  }
  for (const [dx, dy, size] of defs.s || []) {
    state.world.stones.push({ x: px + dx, y: py + dy, taken: false, size: size || 1 });
  }
  for (const [dx, dy] of defs.b || []) {
    state.world.bushes.push({ x: px + dx, y: py + dy, picks: 3, sway: 2.1 });
  }
}

export const SHOT_NAMES = ['cover', 'day', 'night', 'dawn'];

// Puts `state` into the named scene and freezes the simulation so the
// frame a screenshot takes is the same every run.
export function applyShotScene(state, name) {
  const p = state.player;
  state.mode = 'playing';
  state.buildMenu = false;
  state.message = '';
  state.messageT = 99;
  state.shotFrozen = true;
  state.wolves = [];
  state.particles = [];
  state.floaters = [];
  state.campfires = [];
  state.shelters = [];
  // v2: a closer frame for every shot — RIN reads ~27% of the frame
  // height, the wolf and the action read at a glance. (Gameplay keeps
  // zoom 2; only the posed shots zoom in.)
  state.camera.zoom = 3.2;

  if (name === 'cover') {
    // Dusk: RIN swings at a shade-wolf on the very edge of the campfire
    // light, sparks flying, the half-built beacon behind. v2: the wolf is
    // BIG, the hit lands ON it (tight bright burst + slash + HIT!), and
    // the frame is dressed so no corner reads as empty ground.
    state.day = 2; state.phase = 'day'; state.phaseT = DAY_LEN * 0.72;
    state.shotT = 12.4; state.time = 12.4;
    p.x = state.world.campfireSpot.x; p.y = state.world.campfireSpot.y + 90;
    p.hp = 78; p.hunger = 64;
    state.inv = { wood: 12, stone: 8, berry: 6, roasted: 2 };
    state.campfires.push({ x: p.x - 170, y: p.y + 30, lit: true, phase: 1.2 });
    state.world.beaconSite = { x: p.x + 140, y: p.y - 10 };
    state.beacon = { built: false, building: true, progress: 2, lit: false };
    const wolf = { x: p.x + 90, y: p.y - 5, hp: 2, speed: 70, state: 'lunge', hungryT: 18, attackCd: 0, facing: Math.atan2(p.y - (p.y - 5), p.x - (p.x + 90)), phase: 1.0, struck: true };
    state.wolves.push(wolf);
    p.facing = Math.atan2(wolf.y - p.y, wolf.x - p.x);
    p.swingT = 0.8;
    // A tight, bright impact ON the wolf's chest — not a scattered cloud.
    burstParticles(state, wolf.x, wolf.y - 10, { count: 26, color: ['#ffffff', '#ffe9a8', '#ffcf5e', '#ff8c3a'], speed: 110, size: 13 });
    burstParticles(state, wolf.x, wolf.y - 10, { count: 10, color: ['#ff8c3a', '#ff5a3a'], speed: 180, size: 9 });
    freezeParticles(state, 0.18);
    addFloater(state, wolf.x, wolf.y - 70, 'HIT!', '#ffe9a8');
    shotProps(state, { t: [[-185, -60, 1.1]], b: [[-170, 85]], s: [[185, 70, 1.1]] });
    setCameraOnPlayer(state);
    return;
  }

  if (name === 'day') {
    // Morning: RIN fells an emberwood, chips flying, pack filling up.
    // v2: RIN stands beside the tree, not below it, so the tree's 2/3
    // counter and canopy stay in frame at the closer zoom.
    state.day = 1; state.phase = 'day'; state.phaseT = 20;
    state.shotT = 8.0; state.time = 8.0;
    const tree = state.world.trees[0];
    tree.hp = 2; tree.shake = 0.6;
    p.x = tree.x + 130; p.y = tree.y + 25;
    p.hp = 96; p.hunger = 88;
    state.inv = { wood: 4, stone: 2, berry: 3, roasted: 0 };
    p.facing = Math.atan2(tree.y - p.y, tree.x - p.x);
    p.swingT = 0.75;
    burstParticles(state, tree.x, tree.y - 30, { count: 26, color: ['#e07b39', '#c65a2e', '#ffd27a'], speed: 130, size: 9 });
    freezeParticles(state, 0.35);
    shotProps(state, { t: [[170, 60, 1.05]], b: [[-150, 60]], s: [[160, -40, 1.1]] });
    setCameraOnPlayer(state);
    return;
  }

  if (name === 'night') {
    // Night: three shade-wolves with burning eyes ring the campfire light;
    // one lunges. The shelter stands behind RIN. v2: the wolves are CLOSE
    // enough to read at the closer zoom, and their eyes + rim-light are
    // drawn after the darkness, so the threat is visible, not guessed.
    state.day = 2; state.phase = 'night'; state.phaseT = 20;
    state.shotT = 20.0; state.time = 20.0;
    p.x = state.world.campfireSpot.x; p.y = state.world.campfireSpot.y + 90;
    p.hp = 86; p.hunger = 58;
    state.inv = { wood: 9, stone: 6, berry: 2, roasted: 3 };
    state.campfires.push({ x: p.x - 60, y: p.y + 40, lit: true, phase: 2.6 });
    state.shelters.push({ x: p.x + 150, y: p.y + 70 });
    const angles = [0.6, 2.5, 3.6];
    angles.forEach((a, i) => {
      state.wolves.push({
        x: p.x + Math.cos(a) * 135, y: p.y + Math.sin(a) * 135,
        hp: 3, speed: 68, state: i === 0 ? 'lunge' : 'stalk',
        hungryT: i === 0 ? 18 : 6, attackCd: 0,
        facing: Math.atan2(p.y - (p.y + Math.sin(a) * 135), p.x - (p.x + Math.cos(a) * 135)),
        phase: i * 2.1,
      });
    });
    p.facing = Math.atan2(state.wolves[0].y - p.y, state.wolves[0].x - p.x);
    p.swingT = 0.7;
    shotProps(state, { t: [[-170, -80, 1.1]], b: [[170, -70]], s: [[-180, 60, 1.1]] });
    setCameraOnPlayer(state);
    return;
  }

  if (name === 'dawn') {
    // Dawn of day 4: the beacon burns, the ship is coming — RESCUED.
    // v2: re-framed for the closer zoom — the beacon sits lower-right so
    // its flame and beam stay in frame, RIN faces it from center.
    state.day = 4; state.phase = 'day'; state.phaseT = 3;
    state.shotT = 6.0; state.time = 6.0;
    const bs = state.world.beaconSite;
    state.beacon = { built: true, building: false, progress: 3, lit: true };
    p.x = bs.x - 130; p.y = bs.y - 90;
    p.hp = 71; p.hunger = 52;
    state.inv = { wood: 3, stone: 1, berry: 1, roasted: 1 };
    state.campfires.push({ x: bs.x - 160, y: bs.y + 10, lit: true, phase: 0.4 });
    state.shelters.push({ x: bs.x - 230, y: bs.y - 10 });
    state.stats = { chopped: 14, gathered: 22, built: 3, roasted: 5, wolvesSlain: 4, swings: 31 };
    p.facing = Math.atan2(bs.y - p.y, bs.x - p.x);
    state.mode = 'won';
    shotProps(state, { t: [[-180, -80, 1.1]], b: [[180, -60]], s: [[-170, 20, 1.1]] });
    setCameraOnPlayer(state);
  }
}
