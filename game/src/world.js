// world.js — Hollowmere itself: the valley, its emberwood trees, stones and
// glowberry bushes, the camera, and the particles that make hits and
// pickups read instantly.

export const WORLD_W = 2200;
export const WORLD_H = 1600;
export const VIEW_W = 1280;
export const VIEW_H = 720;
export const DAY_LEN = 90;
export const NIGHT_LEN = 60;

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function nextRandom() {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function farFromSpots(x, y, spots, minDist) {
  for (const s of spots) {
    const dx = x - s.x, dy = y - s.y;
    if (dx * dx + dy * dy < minDist * minDist) return false;
  }
  return true;
}

export function createWorld(seed) {
  const rand = mulberry32(seed);
  const campfireSpot = { x: 1100, y: 820 };
  const beaconSite = { x: 1900, y: 300 };
  const spots = [campfireSpot, beaconSite];
  const trees = [];
  const stones = [];
  const bushes = [];
  const patches = [];
  let guard = 0;
  while (trees.length < 16 && guard++ < 400) {
    const x = 100 + rand() * (WORLD_W - 200);
    const y = 100 + rand() * (WORLD_H - 200);
    if (!farFromSpots(x, y, spots, 230)) continue;
    if (trees.some((t) => (t.x - x) ** 2 + (t.y - y) ** 2 < 95 * 95)) continue;
    trees.push({ x, y, hp: 3, shake: 0, sway: rand() * Math.PI * 2, size: 0.85 + rand() * 0.4 });
  }
  guard = 0;
  while (stones.length < 14 && guard++ < 300) {
    const x = 90 + rand() * (WORLD_W - 180);
    const y = 90 + rand() * (WORLD_H - 180);
    if (!farFromSpots(x, y, spots, 200)) continue;
    stones.push({ x, y, taken: false, size: 0.8 + rand() * 0.5 });
  }
  guard = 0;
  while (bushes.length < 10 && guard++ < 300) {
    const x = 90 + rand() * (WORLD_W - 180);
    const y = 90 + rand() * (WORLD_H - 180);
    if (!farFromSpots(x, y, spots, 200)) continue;
    bushes.push({ x, y, picks: 3, sway: rand() * Math.PI * 2 });
  }
  for (let i = 0; i < 46; i++) {
    patches.push({
      x: rand() * WORLD_W, y: rand() * WORLD_H,
      r: 40 + rand() * 130, tone: rand(),
    });
  }
  return { seed, trees, stones, bushes, patches, campfireSpot, beaconSite };
}

export function screenX(state, wx) {
  return (wx - state.camera.x) * state.camera.zoom + VIEW_W / 2;
}

export function screenY(state, wy) {
  return (wy - state.camera.y) * state.camera.zoom + VIEW_H / 2;
}

export function burstParticles(state, x, y, opts) {
  const count = opts.count ?? 10;
  const colors = Array.isArray(opts.color) ? opts.color : [opts.color ?? '#ffcf5e'];
  const speed = opts.speed ?? 120;
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.4 + Math.random() * 0.8);
    state.particles.push({
      x, y,
      vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40,
      life: 0, maxLife: 0.35 + Math.random() * 0.45,
      size: 2 + Math.random() * (opts.size ?? 4),
      color: colors[(Math.random() * colors.length) | 0],
      gravity: opts.gravity ?? 320,
    });
  }
}

export function addFloater(state, x, y, text, color) {
  state.floaters.push({ x, y, text, color: color ?? '#ffe9a8', life: 0, maxLife: 1.1 });
}

export function updateParticles(state, dt) {
  for (const p of state.particles) {
    p.life += dt;
    p.x += p.vx * dt; p.y += p.vy * dt;
    p.vy += p.gravity * dt;
  }
  state.particles = state.particles.filter((p) => p.life < p.maxLife);
  for (const f of state.floaters) {
    f.life += dt; f.y -= 34 * dt;
  }
  state.floaters = state.floaters.filter((f) => f.life < f.maxLife);
}

export function drawParticles(ctx, state) {
  for (const p of state.particles) {
    const t = 1 - p.life / p.maxLife;
    ctx.globalAlpha = t;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(screenX(state, p.x), screenY(state, p.y), Math.max(0.5, p.size * t), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const f of state.floaters) {
    const t = 1 - f.life / f.maxLife;
    ctx.globalAlpha = Math.min(1, t * 2);
    ctx.fillStyle = f.color;
    ctx.font = 'bold 20px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(f.text, screenX(state, f.x), screenY(state, f.y));
  }
  ctx.globalAlpha = 1;
}

export function drawGround(ctx, state, daylight) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  if (daylight > 0.6) {
    g.addColorStop(0, '#3d5a34'); g.addColorStop(1, '#2a4026');
  } else if (daylight > 0.3) {
    g.addColorStop(0, '#4a3f2c'); g.addColorStop(1, '#33301f');
  } else {
    g.addColorStop(0, '#1c2436'); g.addColorStop(1, '#121a26');
  }
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  for (const p of state.world.patches) {
    const sx = screenX(state, p.x), sy = screenY(state, p.y);
    if (sx < -160 || sx > VIEW_W + 160 || sy < -160 || sy > VIEW_H + 160) continue;
    ctx.fillStyle = p.tone > 0.5 ? 'rgba(0,0,0,0.10)' : 'rgba(255,255,220,0.045)';
    ctx.beginPath();
    ctx.ellipse(sx, sy, p.r * state.camera.zoom, p.r * 0.6 * state.camera.zoom, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Fog wall at the valley edge: Hollowmere is ringed in mist.
  const cx = screenX(state, WORLD_W / 2), cy = screenY(state, WORLD_H / 2);
  const fogR = Math.max(WORLD_W, WORLD_H) * 0.62 * state.camera.zoom;
  const fog = ctx.createRadialGradient(cx, cy, fogR * 0.72, cx, cy, fogR);
  fog.addColorStop(0, 'rgba(190,205,200,0)');
  fog.addColorStop(1, 'rgba(190,205,200,0.34)');
  ctx.fillStyle = fog;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}

function drawTree(ctx, state, t, time) {
  const sx = screenX(state, t.x), sy = screenY(state, t.y);
  const z = state.camera.zoom * t.size;
  const sway = Math.sin(time * 0.9 + t.sway) * 3 * z * 0.02;
  const shake = t.shake > 0 ? Math.sin(time * 40) * t.shake * 4 : 0;
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath();
  ctx.ellipse(sx, sy + 6 * z, 26 * z, 9 * z, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#5d3a22';
  ctx.lineWidth = 7 * z;
  ctx.beginPath();
  ctx.moveTo(sx, sy + 4 * z);
  ctx.lineTo(sx + sway * 0.4, sy - 34 * z);
  ctx.stroke();
  const blobs = [
    [-16, -44, 20], [14, -48, 22], [0, -62, 24], [-8, -36, 16], [10, -34, 15],
  ];
  for (const [bx, by, br] of blobs) {
    ctx.fillStyle = '#c65a2e';
    ctx.beginPath();
    ctx.arc(sx + bx * z + sway + shake, sy + by * z, br * z, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#e07b39';
  ctx.beginPath();
  ctx.arc(sx - 8 * z + sway + shake, sy - 52 * z, 12 * z, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffd27a';
  for (let i = 0; i < 3; i++) {
    const gx = sx + (Math.sin(t.sway * 3 + i * 2.1) * 14) * z + sway;
    const gy = sy + (-58 + i * 9) * z;
    ctx.beginPath();
    ctx.arc(gx, gy, 2.2 * z, 0, Math.PI * 2);
    ctx.fill();
  }
  if (t.hp < 3) {
    ctx.fillStyle = '#ffe9a8';
    ctx.font = `bold ${Math.round(13 * z)}px Georgia, serif`;
    ctx.textAlign = 'center';
    ctx.fillText(`${t.hp}/3`, sx, sy - 78 * z);
  }
}

function drawStone(ctx, state, s) {
  const sx = screenX(state, s.x), sy = screenY(state, s.y);
  const z = state.camera.zoom * s.size;
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(sx, sy + 4 * z, 16 * z, 6 * z, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#8d9299';
  ctx.beginPath();
  ctx.ellipse(sx, sy, 15 * z, 11 * z, 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#b9bec6';
  ctx.beginPath();
  ctx.ellipse(sx - 4 * z, sy - 4 * z, 8 * z, 5 * z, 0.3, 0, Math.PI * 2);
  ctx.fill();
}

function drawBush(ctx, state, b, time) {
  const sx = screenX(state, b.x), sy = screenY(state, b.y);
  const z = state.camera.zoom;
  const sway = Math.sin(time * 1.1 + b.sway) * 2;
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(sx, sy + 5 * z, 20 * z, 7 * z, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1e4d2e';
  ctx.beginPath();
  ctx.arc(sx - 10 * z + sway, sy - 4 * z, 11 * z, 0, Math.PI * 2);
  ctx.arc(sx + 10 * z + sway, sy - 4 * z, 11 * z, 0, Math.PI * 2);
  ctx.arc(sx + sway, sy - 12 * z, 13 * z, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < b.picks; i++) {
    const gx = sx + (Math.cos(b.sway + i * 2.4) * 11) * z + sway;
    const gy = sy + (-14 + (i % 2) * 8) * z;
    ctx.fillStyle = '#7ff0d4';
    ctx.beginPath();
    ctx.arc(gx, gy, 3.4 * z, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(127,240,212,0.25)';
    ctx.beginPath();
    ctx.arc(gx, gy, 7 * z, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawWorldObjects(ctx, state, time) {
  const items = [];
  for (const t of state.world.trees) items.push({ y: t.y, draw: () => drawTree(ctx, state, t, time) });
  for (const s of state.world.stones) if (!s.taken) items.push({ y: s.y, draw: () => drawStone(ctx, state, s) });
  for (const b of state.world.bushes) items.push({ y: b.y, draw: () => drawBush(ctx, state, b, time) });
  items.sort((a, b) => a.y - b.y);
  for (const it of items) it.draw();
  // Beacon site marker: a ring of old stones on the hill. Once the beacon
  // stands, the ring has done its job and stays out of the picture.
  const bs = state.world.beaconSite;
  const sx = screenX(state, bs.x), sy = screenY(state, bs.y);
  const z = state.camera.zoom;
  if (!state.beacon.built) {
    ctx.strokeStyle = 'rgba(255,220,140,0.55)';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.ellipse(sx, sy, 62 * z, 30 * z, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(255,220,140,0.8)';
    ctx.font = `bold ${Math.round(15 * z)}px Georgia, serif`;
    ctx.textAlign = 'center';
    ctx.fillText('BEACON SITE', sx, sy - 44 * z);
  }
}

export function nearestInteractable(state) {
  const p = state.player;
  let best = null;
  const consider = (kind, obj, x, y, reach, label) => {
    const d = Math.hypot(x - p.x, y - p.y);
    if (d < reach && (!best || d < best.dist)) best = { kind, obj, dist: d, label };
  };
  for (const t of state.world.trees) consider('tree', t, t.x, t.y, 120, 'Chop emberwood  (E)');
  for (const s of state.world.stones) if (!s.taken) consider('stone', s, s.x, s.y, 100, 'Pick up stone  (E)');
  for (const b of state.world.bushes) if (b.picks > 0) consider('bush', b, b.x, b.y, 105, 'Pick glowberries  (E)');
  const bs = state.world.beaconSite;
  if (!state.beacon.built) consider('beaconSite', bs, bs.x, bs.y, 140, 'Build the beacon  (E)');
  else if (!state.beacon.lit) consider('beaconLight', bs, bs.x, bs.y, 140, 'Light the beacon  (E)');
  for (const c of state.campfires) consider('campfire', c, c.x, c.y, 120, 'Roast a berry  (R)');
  return best;
}
