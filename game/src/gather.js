// gather.js — hands and hunger: chopping emberwood, picking stone and
// glowberries, eating, and roasting berries at a lit campfire.

import { burstParticles, addFloater, nearestInteractable } from './world.js';
import { playChop, playPickup, playEat, playRoast } from './audio.js';
import { tryBuildBeacon, hammerBeacon, lightBeacon } from './build.js';

function faceToward(state, x, y) {
  state.player.facing = Math.atan2(y - state.player.y, x - state.player.x);
  state.player.swingT = 1;
}

// The E key: do whatever the nearest thing in reach asks for.
export function gatherNearest(state) {
  const near = nearestInteractable(state);
  if (!near) return;
  const p = state.player;
  if (near.kind === 'tree') {
    const t = near.obj;
    faceToward(state, t.x, t.y);
    t.hp -= 1;
    t.shake = 1;
    state.inv.wood += 1;
    state.stats.chopped += 1;
    playChop();
    burstParticles(state, t.x, t.y - 30, { count: 12, color: ['#e07b39', '#c65a2e', '#8a5a2e'], speed: 130, size: 5 });
    addFloater(state, t.x, t.y - 70, '+1 emberwood', '#ffb36b');
    if (t.hp <= 0) {
      state.world.trees = state.world.trees.filter((o) => o !== t);
      state.inv.wood += 2;
      burstParticles(state, t.x, t.y - 20, { count: 22, color: ['#e07b39', '#ffd27a'], speed: 190, size: 6 });
      addFloater(state, t.x, t.y - 90, 'Tree down! +2', '#ffd27a');
      state.message = 'Emberwood down — the trunk is yours.';
      state.messageT = 0;
    }
    return;
  }
  if (near.kind === 'stone') {
    const s = near.obj;
    faceToward(state, s.x, s.y);
    s.taken = true;
    state.inv.stone += 1;
    state.stats.gathered += 1;
    playPickup();
    burstParticles(state, s.x, s.y - 8, { count: 8, color: ['#b9bec6', '#8d9299'], speed: 90, size: 4 });
    addFloater(state, s.x, s.y - 30, '+1 stone', '#dfe3e8');
    return;
  }
  if (near.kind === 'bush') {
    const b = near.obj;
    faceToward(state, b.x, b.y);
    b.picks -= 1;
    state.inv.berry += 2;
    state.stats.gathered += 1;
    playPickup();
    burstParticles(state, b.x, b.y - 12, { count: 10, color: ['#7ff0d4', '#4fc9a8'], speed: 100, size: 4 });
    addFloater(state, b.x, b.y - 40, '+2 glowberries', '#7ff0d4');
    return;
  }
  if (near.kind === 'beaconSite') {
    tryBuildBeacon(state);
    return;
  }
  if (near.kind === 'beaconLight') {
    if (state.beacon.building) hammerBeacon(state);
    else lightBeacon(state);
    return;
  }
  if (near.kind === 'campfire') {
    state.message = 'Stand by the fire and press R to roast a berry.';
    state.messageT = 0;
  }
}

// The F key: eat. Roasted berries first — they heal as well as fill.
export function eatFood(state) {
  const p = state.player;
  if (state.inv.roasted > 0) {
    state.inv.roasted -= 1;
    p.hunger = Math.min(100, p.hunger + 28);
    p.hp = Math.min(100, p.hp + 6);
    playEat();
    addFloater(state, p.x, p.y - 70, '+28 food  +6 health', '#ffd27a');
    return;
  }
  if (state.inv.berry > 0) {
    state.inv.berry -= 1;
    p.hunger = Math.min(100, p.hunger + 14);
    playEat();
    addFloater(state, p.x, p.y - 70, '+14 food', '#7ff0d4');
    return;
  }
  state.message = 'Nothing to eat — pick glowberries from the bushes.';
  state.messageT = 0;
}

// The R key: roast one berry at a lit campfire nearby.
export function roastBerry(state) {
  const p = state.player;
  const fire = state.campfires.find((c) => Math.hypot(c.x - p.x, c.y - p.y) < 150);
  if (!fire) {
    state.message = 'Roasting needs a lit campfire nearby.';
    state.messageT = 0;
    return;
  }
  if (state.inv.berry <= 0) {
    state.message = 'No glowberries to roast.';
    state.messageT = 0;
    return;
  }
  state.inv.berry -= 1;
  state.inv.roasted += 1;
  state.stats.roasted += 1;
  playRoast();
  burstParticles(state, fire.x, fire.y - 16, { count: 14, color: ['#ffcf5e', '#ff8c3a'], speed: 80, size: 4, gravity: -60 });
  addFloater(state, fire.x, fire.y - 60, '+1 roasted berry', '#ffd27a');
}
