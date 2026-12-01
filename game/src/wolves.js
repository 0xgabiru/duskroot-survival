// wolves.js — the shade-wolves of Hollowmere: shadow bodies, burning amber
// eyes, a fear of firelight, and a hunger that eventually overrules it.

import { WORLD_W, WORLD_H, burstParticles, addFloater, screenX, screenY } from './world.js';
import { playSwing, playSwingHit, playWolfDie, playHurt } from './audio.js';

const WOLF_HP = 3;
const BITE_DAMAGE = 12;

export function spawnShadeWolf(state, x, y) {
  const px = state.player.x, py = state.player.y;
  let wx = x, wy = y;
  if (wx === undefined) {
    const a = Math.random() * Math.PI * 2;
    const d = 700 + Math.random() * 220;
    wx = Math.max(60, Math.min(WORLD_W - 60, px + Math.cos(a) * d));
    wy = Math.max(60, Math.min(WORLD_H - 60, py + Math.sin(a) * d));
  }
  state.wolves.push({
    x: wx, y: wy, hp: WOLF_HP,
    speed: 58 + state.day * 5 + Math.random() * 10,
    state: 'stalk', hungryT: 0, attackCd: 0, facing: Math.atan2(py - wy, px - wx),
    phase: Math.random() * 6,
  });
}

function playerNearFire(state) {
  const p = state.player;
  for (const c of state.campfires) {
    if (Math.hypot(c.x - p.x, c.y - p.y) < 235) return true;
  }
  if (state.beacon.lit && Math.hypot(state.world.beaconSite.x - p.x, state.world.beaconSite.y - p.y) < 300) return true;
  return false;
}

function playerInShelter(state) {
  const p = state.player;
  return state.shelters.some((s) => Math.hypot(s.x - p.x, s.y - p.y) < 150);
}

export function updateWolves(state, dt) {
  const p = state.player;
  const nearFire = playerNearFire(state);
  const inShelter = playerInShelter(state);
  for (const w of state.wolves) {
    w.attackCd = Math.max(0, w.attackCd - dt);
    const dx = p.x - w.x, dy = p.y - w.y;
    const dist = Math.hypot(dx, dy) || 1;
    w.facing = Math.atan2(dy, dx);
    if (w.state === 'stalk' && (nearFire || inShelter)) {
      // Circle the edge of the light, waiting. Hunger grows.
      w.hungryT += dt;
      const holdR = nearFire ? 250 : 165;
      const tangential = Math.atan2(dy, dx) + Math.PI / 2;
      const radial = dist > holdR + 30 ? 1 : dist < holdR - 30 ? -1 : 0;
      const mx = Math.cos(tangential) * 0.7 + (dx / dist) * radial;
      const my = Math.sin(tangential) * 0.7 + (dy / dist) * radial;
      const m = Math.hypot(mx, my) || 1;
      w.x += (mx / m) * w.speed * 0.55 * dt;
      w.y += (my / m) * w.speed * 0.55 * dt;
      if (w.hungryT > 16) {
        w.state = 'lunge';
        state.message = 'A wolf is hungry enough to brave the firelight!';
        state.messageT = 0;
      }
    } else {
      w.x += (dx / dist) * w.speed * dt;
      w.y += (dy / dist) * w.speed * dt;
    }
    w.x = Math.max(40, Math.min(WORLD_W - 40, w.x));
    w.y = Math.max(40, Math.min(WORLD_H - 40, w.y));
    if (dist < 58 && w.attackCd <= 0 && state.mode === 'playing') {
      w.attackCd = 1.2;
      p.hp -= BITE_DAMAGE;
      state.hurtFlash = 1;
      playHurt();
      burstParticles(state, p.x, p.y - 30, { count: 12, color: ['#ff5a4e', '#c22e2e'], speed: 150, size: 5 });
      addFloater(state, p.x, p.y - 80, `-${BITE_DAMAGE} HP`, '#ff7a6e');
      p.x -= (dx / dist) * 26;
      p.y -= (dy / dist) * 26;
      if (p.hp <= 0) {
        p.hp = 0;
        state.mode = 'lost';
        state.loseReason = 'Torn down by shade-wolves in the dark.';
      }
    }
  }
  // Wolves keep their distance from each other.
  for (let i = 0; i < state.wolves.length; i++) {
    for (let j = i + 1; j < state.wolves.length; j++) {
      const a = state.wolves[i], b = state.wolves[j];
      const dx = b.x - a.x, dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      if (d > 0.01 && d < 46) {
        const push = (46 - d) / 2;
        const nx = dx / d, ny = dy / d;
        a.x -= nx * push; a.y -= ny * push;
        b.x += nx * push; b.y += ny * push;
      }
    }
  }
  state.wolves = state.wolves.filter((w) => w.hp > 0);
}

// The axe swing: a 110-unit arc in front of RIN. A hit sparks, knocks the
// wolf back, and three hits kill it.
export function swingAxe(state) {
  const p = state.player;
  if (p.swingT > 0.55) return;
  p.swingT = 1;
  playSwing();
  let hitAny = false;
  for (const w of state.wolves) {
    const dx = w.x - p.x, dy = w.y - p.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 120) continue;
    const ang = Math.atan2(dy, dx);
    let diff = ang - p.facing;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    if (Math.abs(diff) > 1.25) continue;
    hitAny = true;
    w.hp -= 1;
    const kb = 150;
    w.x += (dx / (dist || 1)) * kb * 0.4;
    w.y += (dy / (dist || 1)) * kb * 0.4;
    burstParticles(state, w.x, w.y - 18, { count: 16, color: ['#ffe9a8', '#ffcf5e', '#ff8c3a'], speed: 220, size: 5 });
    addFloater(state, w.x, w.y - 50, 'HIT!', '#ffe9a8');
    playSwingHit();
    if (w.hp <= 0) {
      state.stats.wolvesSlain += 1;
      playWolfDie();
      burstParticles(state, w.x, w.y - 14, { count: 26, color: ['#4a4a6e', '#2a2a44', '#ffb347'], speed: 180, size: 6 });
      addFloater(state, w.x, w.y - 60, 'Wolf slain', '#c9b8ff');
    }
  }
  if (!hitAny) state.stats.swings += 1;
}

export function drawWolves(ctx, state, time) {
  for (const w of state.wolves) {
    const sx = screenX(state, w.x), sy = screenY(state, w.y);
    const z = state.camera.zoom;
    const bob = Math.sin(time * 6 + w.phase) * 2 * z;
    const dir = Math.cos(w.facing) >= 0 ? 1 : -1;
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(sx, sy + 6 * z, 34 * z, 10 * z, 0, 0, Math.PI * 2);
    ctx.fill();
    // Tail.
    ctx.strokeStyle = '#23233a';
    ctx.lineWidth = 7 * z;
    ctx.beginPath();
    ctx.moveTo(sx - dir * 30 * z, sy - 6 * z + bob * 0.4);
    ctx.quadraticCurveTo(sx - dir * 48 * z, sy - 16 * z + bob, sx - dir * 42 * z, sy - 26 * z + bob);
    ctx.stroke();
    // Body.
    ctx.fillStyle = '#23233a';
    ctx.beginPath();
    ctx.ellipse(sx, sy + bob * 0.5, 32 * z, 15 * z, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(150,110,255,0.5)';
    ctx.lineWidth = 2 * z;
    ctx.stroke();
    // Head.
    const hx = sx + dir * 30 * z, hy = sy - 10 * z + bob * 0.5;
    ctx.fillStyle = '#1a1a2e';
    ctx.beginPath();
    ctx.arc(hx, hy, 13 * z, 0, Math.PI * 2);
    ctx.fill();
    // Ears.
    ctx.beginPath();
    ctx.moveTo(hx - 8 * z, hy - 10 * z);
    ctx.lineTo(hx - 12 * z, hy - 22 * z);
    ctx.lineTo(hx - 2 * z, hy - 13 * z);
    ctx.moveTo(hx + 8 * z, hy - 10 * z);
    ctx.lineTo(hx + 12 * z, hy - 22 * z);
    ctx.lineTo(hx + 2 * z, hy - 13 * z);
    ctx.fill();
    // Snout.
    ctx.fillStyle = '#14142a';
    ctx.beginPath();
    ctx.ellipse(hx + dir * 11 * z, hy + 3 * z, 8 * z, 5 * z, 0, 0, Math.PI * 2);
    ctx.fill();
    // A fresh axe hit: a bright slash across the body and an impact star,
    // so the hit reads even before the spark burst settles.
    if (w.struck) {
      ctx.strokeStyle = 'rgba(255,240,200,0.95)';
      ctx.lineWidth = 4 * z;
      ctx.beginPath();
      ctx.moveTo(sx - 26 * z, sy - 26 * z);
      ctx.lineTo(sx + 26 * z, sy + 8 * z);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 2.5 * z;
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + 0.5;
        ctx.beginPath();
        ctx.moveTo(sx + Math.cos(a) * 10 * z, sy - 8 * z + Math.sin(a) * 10 * z);
        ctx.lineTo(sx + Math.cos(a) * 22 * z, sy - 8 * z + Math.sin(a) * 22 * z);
        ctx.stroke();
      }
    }
    // Eyes are drawn separately, after the darkness (see drawWolfEyes):
    // a wolf's burning amber eyes are the thing you see first in the dark.
    if (w.hp < WOLF_HP) {
      ctx.fillStyle = '#ff7a6e';
      ctx.font = `bold ${Math.round(12 * z)}px Georgia, serif`;
      ctx.textAlign = 'center';
      ctx.fillText('♥'.repeat(w.hp), sx, sy - 34 * z);
    }
  }
}

// Glowing eyes AND a rim-lit silhouette, drawn AFTER the darkness
// overlay: at night the wolves are invisible except for the two amber
// dots ringing the firelight — v2 adds the body outline, so the threat
// reads as a wolf, not as two dots in a black void.
export function drawWolfEyes(ctx, state, time) {
  for (const w of state.wolves) {
    const sx = screenX(state, w.x), sy = screenY(state, w.y);
    const z = state.camera.zoom;
    const dir = Math.cos(w.facing) >= 0 ? 1 : -1;
    const hx = sx + dir * 30 * z, hy = sy - 10 * z;
    // Rim-light: the shadow body reads as a silhouette against the dark.
    ctx.fillStyle = 'rgba(35,35,58,0.6)';
    ctx.beginPath();
    ctx.ellipse(sx, sy, 32 * z, 15 * z, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(150,110,255,0.75)';
    ctx.lineWidth = 2.5 * z;
    ctx.beginPath();
    ctx.ellipse(sx, sy, 32 * z, 15 * z, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(hx, hy, 13 * z, 0, Math.PI * 2);
    ctx.stroke();
    // Two burning eyes, not one dot: the pair is what reads as a wolf.
    const eyeGlow = 0.75 + Math.sin(time * 3 + w.phase) * 0.25;
    for (const [ex, ey] of [[hx + dir * 5 * z, hy - 5 * z], [hx + dir * 5 * z, hy + 2 * z]]) {
      ctx.fillStyle = `rgba(255,179,71,${0.35 * eyeGlow})`;
      ctx.beginPath();
      ctx.arc(ex, ey, 10 * z, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffb347';
      ctx.beginPath();
      ctx.arc(ex, ey, 4 * z, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}
