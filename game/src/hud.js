// hud.js — everything the player reads: health and hunger, the day-night
// clock, the inventory, the build menu, prompts, and the title, win and
// lose screens. The HUD is drawn in the same art as the world so it reads
// even shrunk to a thumbnail.

import { VIEW_W, VIEW_H, DAY_LEN, NIGHT_LEN, nearestInteractable } from './world.js';
import { phaseLabel, daylightOf } from './daynight.js';
import { BUILD_RECIPES } from './build.js';

function bar(ctx, x, y, w, h, frac, fill, label, text) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
  ctx.fillStyle = '#1a1a1a';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, Math.max(0, Math.min(1, frac)) * w, h);
  ctx.fillStyle = '#f2ead8';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, x, y - 6);
  ctx.textAlign = 'right';
  ctx.fillText(text, x + w, y + h - 3);
}

function drawClock(ctx, state) {
  const cx = VIEW_W / 2, cy = 46;
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.beginPath();
  ctx.arc(cx, cy, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#c9b98a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, 30, 0, Math.PI * 2);
  ctx.stroke();
  const total = state.phase === 'day' ? DAY_LEN : NIGHT_LEN;
  const f = Math.min(1, state.phaseT / total);
  const ang = -Math.PI / 2 + f * Math.PI * 2;
  if (state.phase === 'day') {
    ctx.fillStyle = '#ffd27a';
    ctx.beginPath();
    ctx.arc(cx + Math.cos(ang) * 20, cy + Math.sin(ang) * 20, 7, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = '#dfe8ff';
    ctx.beginPath();
    ctx.arc(cx + Math.cos(ang) * 20, cy + Math.sin(ang) * 20, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.beginPath();
    ctx.arc(cx + Math.cos(ang) * 20 + 3, cy + Math.sin(ang) * 20 - 2, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#f2ead8';
  ctx.font = 'bold 15px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(phaseLabel(state), cx, cy + 52);
}

function drawInventory(ctx, state) {
  const items = [
    { key: 'wood', label: 'Wood', color: '#c98a4b', count: state.inv.wood },
    { key: 'stone', label: 'Stone', color: '#b9bec6', count: state.inv.stone },
    { key: 'berry', label: 'Berry', color: '#7ff0d4', count: state.inv.berry },
    { key: 'roasted', label: 'Roasted', color: '#ff8c3a', count: state.inv.roasted },
  ];
  const x0 = VIEW_W - 218, y0 = 16;
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(x0 - 8, y0 - 8, 218, 108);
  ctx.fillStyle = '#f2ead8';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('PACK', x0, y0 + 8);
  items.forEach((it, i) => {
    const y = y0 + 26 + i * 19;
    ctx.fillStyle = it.color;
    if (it.key === 'wood') ctx.fillRect(x0, y - 8, 16, 7);
    else if (it.key === 'stone') { ctx.beginPath(); ctx.arc(x0 + 8, y - 4, 6, 0, Math.PI * 2); ctx.fill(); }
    else { ctx.beginPath(); ctx.arc(x0 + 8, y - 4, 5, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = '#f2ead8';
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText(`${it.label}`, x0 + 24, y + 2);
    ctx.textAlign = 'right';
    ctx.fillText(`x${it.count}`, x0 + 202, y + 2);
    ctx.textAlign = 'left';
  });
}

function drawPrompt(ctx, state) {
  if (state.mode !== 'playing' || state.buildMenu) return;
  const near = nearestInteractable(state);
  if (!near) return;
  ctx.font = 'bold 16px Georgia, serif';
  const w = ctx.measureText(near.label).width + 36;
  const x = (VIEW_W - w) / 2, y = VIEW_H - 86;
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.fillRect(x, y, w, 34);
  ctx.strokeStyle = '#c9b98a';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(x, y, w, 34);
  ctx.fillStyle = '#ffe9a8';
  ctx.textAlign = 'center';
  ctx.fillText(near.label, VIEW_W / 2, y + 23);
}

function drawBuildMenu(ctx, state) {
  const w = 460, h = 216;
  const x = (VIEW_W - w) / 2, y = (VIEW_H - h) / 2 - 20;
  ctx.fillStyle = 'rgba(8,12,10,0.88)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = '#c9b98a';
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, w, h);
  ctx.fillStyle = '#f2ead8';
  ctx.font = 'bold 20px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('BUILD  —  what does Hollowmere need?', VIEW_W / 2, y + 32);
  const keys = ['campfire', 'shelter', 'beacon'];
  keys.forEach((kind, i) => {
    const r = BUILD_RECIPES[kind];
    const by = y + 52 + i * 50;
    const afford = state.inv.wood >= r.wood && state.inv.stone >= r.stone;
    ctx.fillStyle = afford ? '#ffe9a8' : '#8a8a8a';
    ctx.font = 'bold 17px Georgia, serif';
    ctx.textAlign = 'left';
    ctx.fillText(`${i + 1} — ${r.label}`, x + 22, by + 6);
    ctx.fillStyle = '#d8d2c0';
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText(r.hint, x + 22, by + 26);
    ctx.textAlign = 'right';
    ctx.fillStyle = afford ? '#7ff0d4' : '#c96a5e';
    ctx.fillText(`${r.wood} wood · ${r.stone} stone`, x + w - 22, by + 6);
    ctx.textAlign = 'left';
  });
  ctx.fillStyle = '#9aa78f';
  ctx.font = '13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Press 1 / 2 / 3 to build — Q to close', VIEW_W / 2, y + h - 12);
}

function drawToast(ctx, state) {
  if (!state.message || state.messageT > 5) return;
  ctx.globalAlpha = Math.min(1, (5 - state.messageT) / 1.2);
  ctx.font = 'italic 17px Georgia, serif';
  const w = ctx.measureText(state.message).width + 40;
  const x = (VIEW_W - w) / 2, y = 108;
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.fillRect(x, y, w, 32);
  ctx.fillStyle = '#ffe9a8';
  ctx.textAlign = 'center';
  ctx.fillText(state.message, VIEW_W / 2, y + 22);
  ctx.globalAlpha = 1;
}

function drawTitle(ctx, state) {
  ctx.fillStyle = 'rgba(6,10,8,0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = '#e8d9a0';
  ctx.font = 'bold 84px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('DUSKROOT', VIEW_W / 2, 220);
  ctx.fillStyle = '#ffb36b';
  ctx.font = 'italic 24px Georgia, serif';
  ctx.fillText('Survive three nights in Hollowmere.', VIEW_W / 2, 262);
  ctx.fillStyle = '#d8d2c0';
  ctx.font = '17px Georgia, serif';
  ctx.fillText('Gather emberwood, stone and glowberries by day.', VIEW_W / 2, 320);
  ctx.fillText('Build a campfire, a shelter — and a beacon on the hill.', VIEW_W / 2, 348);
  ctx.fillText('Light the beacon. Live to see the dawn. Get rescued.', VIEW_W / 2, 376);
  ctx.fillStyle = '#7ff0d4';
  ctx.font = 'bold 20px Georgia, serif';
  ctx.fillText('— Press any key to begin —', VIEW_W / 2, 448);
  ctx.fillStyle = '#9aa78f';
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText('WASD move · mouse aim, click swing · E gather · Q build · F eat · R roast · Esc pause', VIEW_W / 2, 500);
  ctx.fillText('Shade-wolves fear firelight. Hunger never sleeps.', VIEW_W / 2, 528);
}

function drawEndCard(ctx, state, won) {
  const s = state.stats;
  const statsLine = `Days survived: ${state.day}   ·   Wood chopped: ${s.chopped}   ·   Gathered: ${s.gathered}   ·   Built: ${s.built}   ·   Wolves slain: ${s.wolvesSlain}`;
  if (won) {
    // A win is a banner across the top: the dawn scene underneath stays
    // visible, because the burning beacon IS the picture.
    const band = ctx.createLinearGradient(0, 0, 0, 215);
    band.addColorStop(0, 'rgba(20,26,10,0.82)');
    band.addColorStop(1, 'rgba(20,26,10,0)');
    ctx.fillStyle = band;
    ctx.fillRect(0, 0, VIEW_W, 215);
    ctx.fillStyle = '#ffe9a8';
    ctx.font = 'bold 72px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('RESCUED', VIEW_W / 2, 92);
    ctx.fillStyle = '#f2ead8';
    ctx.font = 'italic 22px Georgia, serif';
    ctx.fillText('The beacon burns at dawn — the ship turns toward Hollowmere.', VIEW_W / 2, 132);
    ctx.font = '17px Georgia, serif';
    ctx.fillText(statsLine, VIEW_W / 2, 168);
    ctx.fillStyle = '#9aa78f';
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillText('Press R to play again', VIEW_W / 2, 196);
    return;
  }
  ctx.fillStyle = 'rgba(20,4,4,0.6)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = '#ff8a7a';
  ctx.font = 'bold 72px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('THE VALLEY KEEPS YOU', VIEW_W / 2, 250);
  ctx.fillStyle = '#f2ead8';
  ctx.font = 'italic 22px Georgia, serif';
  ctx.fillText(state.loseReason || 'Your light goes out in Hollowmere.', VIEW_W / 2, 296);
  ctx.font = '17px Georgia, serif';
  ctx.fillText(statsLine, VIEW_W / 2, 348);
  ctx.fillStyle = '#9aa78f';
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText('Press R to play again', VIEW_W / 2, 400);
}

export function drawHud(ctx, state) {
  if (state.hurtFlash > 0) {
    const g = ctx.createRadialGradient(
      VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.35, VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.75,
    );
    g.addColorStop(0, 'rgba(200,30,20,0)');
    g.addColorStop(1, `rgba(200,30,20,${0.4 * state.hurtFlash})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
  if (state.mode === 'title') {
    drawTitle(ctx, state);
    return;
  }
  if (state.mode === 'won') { drawEndCard(ctx, state, true); return; }
  if (state.mode === 'lost') { drawEndCard(ctx, state, false); return; }
  bar(ctx, 18, 30, 230, 16, state.player.hp / 100, '#c94f3d', 'HEALTH', `${Math.ceil(state.player.hp)}`);
  bar(ctx, 18, 66, 230, 16, state.player.hunger / 100, '#e0a53a', 'HUNGER', `${Math.ceil(state.player.hunger)}`);
  drawClock(ctx, state);
  drawInventory(ctx, state);
  drawPrompt(ctx, state);
  drawToast(ctx, state);
  if (state.buildMenu) drawBuildMenu(ctx, state);
  if (state.mode === 'paused') {
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.fillStyle = '#f2ead8';
    ctx.font = 'bold 48px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED', VIEW_W / 2, VIEW_H / 2);
    ctx.font = '17px Georgia, serif';
    ctx.fillText('Esc to resume — the wolves wait for no one.', VIEW_W / 2, VIEW_H / 2 + 40);
  }
  ctx.fillStyle = 'rgba(242,234,216,0.75)';
  ctx.font = '13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('DUSKROOT — Hollowmere', 18, VIEW_H - 14);
  ctx.textAlign = 'right';
  ctx.fillText(state.phase === 'night' ? 'Night — stay in the light' : 'Day — gather while you can', VIEW_W - 18, VIEW_H - 14);
  ctx.textAlign = 'left';
}
