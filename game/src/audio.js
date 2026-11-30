// audio.js — every sound in DUSKROOT is synthesised with WebAudio. No audio
// files, no network. The context only starts after a real user gesture.

let actx = null;
let crackleTimer = null;

export function ensureAudio() {
  try {
    if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)();
    if (actx.state === 'suspended') void actx.resume();
  } catch (err) {
    actx = null;
  }
}

function tone(freq, dur, type, gain, slideTo) {
  if (!actx) return;
  const t0 = actx.currentTime;
  const osc = actx.createOscillator();
  const g = actx.createGain();
  osc.type = type ?? 'sine';
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
  g.gain.setValueAtTime(gain ?? 0.12, t0);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  osc.connect(g).connect(actx.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noiseBurst(dur, gain, filterFreq) {
  if (!actx) return;
  const t0 = actx.currentTime;
  const len = Math.max(1, Math.floor(actx.sampleRate * dur));
  const buf = actx.createBuffer(1, len, actx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = actx.createBufferSource();
  src.buffer = buf;
  const filter = actx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = filterFreq ?? 1200;
  const g = actx.createGain();
  g.gain.setValueAtTime(gain ?? 0.15, t0);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  src.connect(filter).connect(g).connect(actx.destination);
  src.start(t0);
}

export function playSwing() {
  noiseBurst(0.16, 0.16, 2400);
  tone(320, 0.12, 'triangle', 0.05, 140);
}

export function playSwingHit() {
  noiseBurst(0.1, 0.22, 3200);
  tone(180, 0.1, 'square', 0.08, 90);
}

export function playChop() {
  noiseBurst(0.09, 0.25, 900);
  tone(95, 0.12, 'triangle', 0.16, 55);
}

export function playPickup() {
  tone(660, 0.09, 'sine', 0.1);
  setTimeout(() => tone(990, 0.12, 'sine', 0.1), 70);
}

export function playEat() {
  tone(300, 0.08, 'triangle', 0.12, 180);
  setTimeout(() => tone(240, 0.08, 'triangle', 0.1, 150), 90);
}

export function playRoast() {
  tone(520, 0.15, 'sine', 0.1, 780);
}

export function playBuild() {
  noiseBurst(0.12, 0.2, 700);
  tone(140, 0.18, 'triangle', 0.14, 90);
  setTimeout(() => tone(210, 0.14, 'triangle', 0.1, 130), 120);
}

export function playHowl() {
  if (!actx) return;
  tone(520, 1.3, 'sine', 0.07, 240);
  setTimeout(() => tone(470, 1.1, 'sine', 0.05, 210), 250);
}

export function playWolfDie() {
  tone(220, 0.25, 'sawtooth', 0.07, 60);
}

export function playHurt() {
  tone(160, 0.18, 'sawtooth', 0.12, 70);
  noiseBurst(0.12, 0.14, 500);
}

export function playWin() {
  const notes = [523, 659, 784, 1047];
  notes.forEach((n, i) => setTimeout(() => tone(n, 0.5, 'sine', 0.11), i * 160));
}

export function playLose() {
  const notes = [392, 330, 262, 196];
  notes.forEach((n, i) => setTimeout(() => tone(n, 0.6, 'triangle', 0.1), i * 220));
}

export function setFireCrackle(on) {
  if (on && !crackleTimer) {
    crackleTimer = setInterval(() => {
      if (Math.random() < 0.6) noiseBurst(0.05, 0.05 + Math.random() * 0.05, 1800);
    }, 320);
  } else if (!on && crackleTimer) {
    clearInterval(crackleTimer);
    crackleTimer = null;
  }
}
