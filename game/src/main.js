// Cinder Isle Grand Prix: 8-kart isometric racer. Menu grid, countdown,
// 3 laps against seven rivals, drift boost, comeback items, lava shortcut.
import { BOOST_PADS, START_S, TRACK, seededRandom, trackFrameAt, wrapS } from './track-geometry.js';
import { makeGrid, racePosition, stepKart } from './kart-physics.js';
import { rivalControl, rivalWantsItem } from './rival-ai.js';
import { collectCrates, makeItemCrates, stepProjectiles, stepSlicks, useItem } from './items-comeback.js';
import { IsoCamera, drawMinimap, renderScene } from './isometric-render.js';
import { Hud } from './hud-panels.js';
import { AudioEngine } from './audio-engine.js';

const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');
const minimapCtx = document.getElementById('minimap').getContext('2d');
const hud = new Hud();
const audio = new AudioEngine();
const random = seededRandom(987654321);

const state = {
  phase: 'menu', // menu | countdown | race | finished
  karts: makeGrid(),
  crates: makeItemCrates(),
  projectiles: [],
  slicks: [],
  camera: new IsoCamera(),
  raceTime: 0,
  countdown: 0,
  paused: false,
};
state.player = state.karts.find((k) => k.isPlayer);

const keys = new Set();
let mouseHeld = false;
let mouseX = 640;

function playerControl() {
  let steer = 0;
  if (keys.has('arrowleft') || keys.has('a')) steer -= 1;
  if (keys.has('arrowright') || keys.has('d')) steer += 1;
  if (mouseHeld && steer === 0) steer = Math.max(-1, Math.min(1, (mouseX - 640) / 260));
  const throttle = keys.has('arrowup') || keys.has('w') || mouseHeld ? 1 : 0;
  return {
    throttle,
    brake: keys.has('arrowdown') || keys.has('s'),
    steer,
    drift: keys.has('shift'),
  };
}

function handleEvents(events) {
  for (const event of events) {
    if (event.type === 'pickup' && event.kart.isPlayer) audio.pickup();
    if (event.type === 'turbo' && event.kart.isPlayer) audio.boost();
    if (event.type === 'hit') {
      audio.hit();
      if (event.kart.isPlayer) hud.showBanner('SPUN OUT!', 1.1, performance.now() / 1000);
    }
    if (event.type === 'blocked' && event.kart.isPlayer) {
      audio.blocked();
      hud.showBanner('SHIELD BLOCK!', 1.1, performance.now() / 1000);
    }
  }
}

let lastPlayerLap = 1;
function stepRace(dt) {
  state.raceTime += dt;
  for (const kart of state.karts) {
    let control;
    if (kart.isPlayer) control = playerControl();
    else {
      control = rivalControl(kart, state.karts, state.slicks, state.raceTime);
      if (rivalWantsItem(kart, state.karts, dt)) {
        const event = useItem(kart, state.karts, state.projectiles, state.slicks);
        if (event) handleEvents([event]);
      }
    }
    if (kart.finished) control = { throttle: 0.55, brake: false, steer: control.steer, drift: false };
    const wasBoosting = kart.boostTime > 0;
    stepKart(kart, control, dt, state.raceTime);
    if (kart.isPlayer && !wasBoosting && kart.boostTime > 0) audio.boost();
    // Boost pads.
    for (const pad of BOOST_PADS) {
      const ds = Math.abs(wrapS(kart.s - pad.at * TRACK.length + TRACK.length / 2) - TRACK.length / 2);
      if (ds < 12 && Math.abs(kart.lat - pad.lane) < 0.42 && kart.boostTime < 0.9) {
        kart.boostTime = 1.15;
        if (kart.isPlayer) audio.boost();
      }
    }
  }
  handleEvents(collectCrates(state.karts, state.crates, dt, random));
  handleEvents(stepProjectiles(state.projectiles, dt));
  handleEvents(stepSlicks(state.slicks, state.karts, dt));
  if (state.player.lap > lastPlayerLap) {
    lastPlayerLap = state.player.lap;
    audio.lap();
    hud.showBanner(state.player.lap === 3 ? 'FINAL LAP!' : `LAP ${state.player.lap}`, 1.4, performance.now() / 1000);
  }
  audio.setEngine(state.player.speed / 88, state.player.boostTime > 0);
  if (state.player.finished && state.phase === 'race') {
    state.phase = 'finished';
    audio.fanfare();
    hud.showResults(state.karts, state.player);
  }
}

function resetRace() {
  state.karts = makeGrid();
  state.player = state.karts.find((k) => k.isPlayer);
  state.crates = makeItemCrates();
  state.projectiles = [];
  state.slicks = [];
  state.raceTime = 0;
  lastPlayerLap = 1;
  hud.hideResults();
}

function startCountdown() {
  audio.unlock();
  resetRace();
  state.phase = 'countdown';
  state.countdown = 3.2;
  document.getElementById('start-button').style.display = 'none';
  document.getElementById('title-panel').style.display = 'none';
}

let lastCountdownShown = 4;
function stepCountdown(dt) {
  state.countdown -= dt;
  const shown = Math.ceil(state.countdown);
  if (shown !== lastCountdownShown && shown >= 1 && shown <= 3) {
    lastCountdownShown = shown;
    audio.countdown(false);
  }
  hud.el.banner.textContent = state.countdown > 0.2 ? String(Math.max(1, shown)) : 'GO!';
  if (state.countdown <= 0) {
    state.phase = 'race';
    audio.countdown(true);
    hud.showBanner('GO!', 0.8, performance.now() / 1000);
    lastCountdownShown = 4;
  }
}

function updateCamera(dt) {
  const focus = state.phase === 'menu'
    ? trackFrameAt(START_S - 112)
    : (() => { const f = trackFrameAt(state.player.s + 26); return f; })();
  const targetZoom = state.phase === 'menu' ? 1.0 : 0.98;
  const ease = Math.min(1, dt * 3.2);
  state.camera.x += (focus.x - state.camera.x) * ease;
  state.camera.z += (focus.z - state.camera.z) * ease;
  state.camera.zoom += (targetZoom - state.camera.zoom) * ease;
}

let lastFrame = performance.now();
function frame(nowMs) {
  const now = nowMs / 1000;
  const dt = Math.min(0.05, (nowMs - lastFrame) / 1000);
  lastFrame = nowMs;
  if (!state.paused) {
    if (state.phase === 'countdown') stepCountdown(dt);
    else if (state.phase === 'race' || state.phase === 'finished') stepRace(dt);
    updateCamera(dt);
  }
  renderScene(ctx, state, now);
  drawMinimap(minimapCtx, state.karts, state.player);
  hud.update(state, now);
  requestAnimationFrame(frame);
}

// --- Input: keyboard and mouse both drive. ---
window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  keys.add(key);
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) event.preventDefault();
  if (key === ' ' && state.phase === 'race') {
    const event2 = useItem(state.player, state.karts, state.projectiles, state.slicks);
    if (event2) handleEvents([event2]);
  }
  if (key === 'enter' && state.phase === 'menu') startCountdown();
  if (key === 'p') state.paused = !state.paused;
  if (key === 'm') audio.toggleMute();
  if (key === 'r' && state.phase === 'race') { state.player.lat = 0; state.player.speed = Math.min(state.player.speed, 24); }
});
window.addEventListener('keyup', (event) => keys.delete(event.key.toLowerCase()));
canvas.addEventListener('mousedown', (event) => {
  audio.unlock();
  mouseHeld = true;
  mouseX = event.offsetX;
});
window.addEventListener('mouseup', () => { mouseHeld = false; });
canvas.addEventListener('mousemove', (event) => { mouseX = event.offsetX; });
canvas.addEventListener('contextmenu', (event) => {
  event.preventDefault();
  if (state.phase === 'race') {
    const event2 = useItem(state.player, state.karts, state.projectiles, state.slicks);
    if (event2) handleEvents([event2]);
  }
});
document.getElementById('start-button').addEventListener('click', startCountdown);
document.getElementById('again-button').addEventListener('click', () => {
  document.getElementById('title-panel').style.display = '';
  startCountdown();
});

// --- Deterministic screenshot staging (?shot=cover|race|drift|finish). ---
function stageShot(name) {
  resetRace();
  document.getElementById('start-button').style.display = name === 'cover' ? '' : 'none';
  document.getElementById('title-panel').style.display = name === 'cover' ? '' : 'none';
  const place = (kart, s, lat, speed, progress) => {
    kart.s = wrapS(s); kart.lat = lat; kart.speed = speed;
    kart.progress = progress; kart.lap = Math.min(3, Math.floor(Math.max(0, progress) / TRACK.length) + 1);
  };
  if (name === 'cover') {
    state.phase = 'menu';
    const f = trackFrameAt(START_S - 112);
    state.camera.x = f.x; state.camera.z = f.z; state.camera.zoom = 0.92;
  } else if (name === 'race') {
    state.phase = 'race'; state.raceTime = 74.6;
    const base = 0.52 * TRACK.length;
    const order = [1, 2, 0, 3, 4, 5, 6, 7];
    order.forEach((id, i) => {
      const kart = state.karts.find((k) => k.id === id);
      place(kart, base + (2 - i) * 58, [-0.5, 0.45, 0.05, -0.65, 0.6, -0.15, 0.3, -0.4][i], 57, TRACK.length + base + (2 - i) * 58);
    });
    state.player.item = 'seeker';
    state.player.boostTime = 0.9;
    const f = trackFrameAt(base + 30);
    state.camera.x = f.x; state.camera.z = f.z; state.camera.zoom = 0.9;
  } else if (name === 'drift') {
    state.phase = 'race'; state.raceTime = 128.3;
    const base = 0.6 * TRACK.length;
    const order = [2, 0, 1, 3, 5, 4, 7, 6];
    order.forEach((id, i) => {
      const kart = state.karts.find((k) => k.id === id);
      place(kart, base + (1 - i) * 60, [0.55, 0.85, -0.3, 0.2, -0.6, 0.45, -0.1, 0.65][i], 61, TRACK.length * 2 + base + (1 - i) * 60);
    });
    state.player.drifting = true;
    state.player.driftCharge = 1.3;
    state.player.boostTime = 0.85;
    state.player.steerVisual = 0.8;
    state.player.item = 'turbo';
    const spun = state.karts.find((k) => k.id === 1);
    spun.spinTime = 0.75; spun.speed = 14;
    state.slicks.push({ s: wrapS(base - 70), lat: -0.3, owner: 0, age: 2 });
    state.projectiles.push({ s: wrapS(base + 66), lat: 0.5, target: state.karts.find((k) => k.id === 2), owner: 0, life: 5 });
    const f = trackFrameAt(base + 26);
    state.camera.x = f.x; state.camera.z = f.z; state.camera.zoom = 0.9;
  } else if (name === 'finish') {
    state.phase = 'finished'; state.raceTime = 171.4;
    const order = [0, 2, 1, 4, 3, 6, 5, 7];
    order.forEach((id, i) => {
      const kart = state.karts.find((k) => k.id === id);
      place(kart, START_S + 30 - i * 26, (i % 2 ? 0.45 : -0.45), 40, TRACK.length * 3 + 30 - i * 26);
      kart.finished = true;
      kart.finishTime = 168.2 + i * 2.7;
    });
    const f = trackFrameAt(START_S + 16);
    state.camera.x = f.x; state.camera.z = f.z; state.camera.zoom = 0.62;
    hud.showResults(state.karts, state.player);
  }
  renderScene(ctx, state, 12.5);
  drawMinimap(minimapCtx, state.karts, state.player);
  hud.update(state, 12.5);
}

const shot = new URLSearchParams(location.search).get('shot');
if (shot) {
  stageShot(shot);
} else {
  const f = trackFrameAt(START_S - 112);
  state.camera.x = f.x; state.camera.z = f.z;
  requestAnimationFrame(frame);
}

// Exposed for automated playtests: read state, start, use item.
window.__cinderIsle = {
  state,
  startCountdown,
  usePlayerItem: () => useItem(state.player, state.karts, state.projectiles, state.slicks),
  playerPosition: () => racePosition(state.karts, state.player),
};
