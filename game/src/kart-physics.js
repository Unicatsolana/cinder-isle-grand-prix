// Kart physics in track coordinates: speed along s, lane across lat.
// Drift is a held state that charges; releasing it pays out as boost.
import { ROAD_HALF_WIDTH, SHORTCUT, START_S, TRACK, inShortcutWindow, trackFrameAt, wrapS } from './track-geometry.js';

export const RACERS = [
  { name: 'YOU', body: '#ffcf3f', trim: '#e85d1f', helmet: '#fff3d6', skill: 1 },
  { name: 'Vex', body: '#e63b4e', trim: '#7d1220', helmet: '#ffd9de', skill: 0.985 },
  { name: 'Mira', body: '#2ec4b6', trim: '#0d5c55', helmet: '#d8fff9', skill: 0.975 },
  { name: 'Odo', body: '#4f7cff', trim: '#1d2f7a', helmet: '#dbe6ff', skill: 0.965 },
  { name: 'Pip', body: '#9b5de5', trim: '#4a2178', helmet: '#f0e2ff', skill: 0.955 },
  { name: 'Sable', body: '#f15bb5', trim: '#7c1d55', helmet: '#ffe0f2', skill: 0.945 },
  { name: 'Ren', body: '#00bbf9', trim: '#075a7a', helmet: '#d9f6ff', skill: 0.935 },
  { name: 'Ivy', body: '#57cc4f', trim: '#216b1c', helmet: '#e4ffd9', skill: 0.925 },
];

const GRID_ORDER = [1, 2, 3, 4, 0, 5, 6, 7]; // player starts 5th

export function makeGrid() {
  return GRID_ORDER.map((racerIndex, slot) => {
    const row = Math.floor(slot / 2), col = slot % 2;
    return {
      id: racerIndex,
      ...RACERS[racerIndex],
      isPlayer: racerIndex === 0,
      s: START_S - 16 - row * 62,
      lat: col === 0 ? -0.48 : 0.48,
      speed: 0,
      steerVisual: 0,
      drifting: false,
      driftCharge: 0,
      boostTime: 0,
      spinTime: 0,
      immuneTime: 0,
      shieldTime: 0,
      item: null,
      lap: 1,
      progress: -16 - row * 62,
      finished: false,
      finishTime: null,
      itemTimer: 4 + slot * 1.7,
      wobbleSeed: slot * 1.618,
    };
  });
}

export function racePosition(karts, kart) {
  const sorted = [...karts].sort((a, b) => b.progress - a.progress);
  return sorted.indexOf(kart) + 1;
}

export function sortedByProgress(karts) {
  return [...karts].sort((a, b) => b.progress - a.progress);
}

// control: { throttle 0..1, brake bool, steer -1..1, drift bool }
export function stepKart(kart, control, dt, raceTime) {
  kart.immuneTime = Math.max(0, kart.immuneTime - dt);
  kart.shieldTime = Math.max(0, kart.shieldTime - dt);
  const frame = trackFrameAt(kart.s);
  const offRoad = Math.abs(kart.lat) > 1.02;
  const onShortcut = inShortcutWindow(kart.s) && kart.lat > SHORTCUT.lane;
  let topSpeed = 64 * kart.skill;
  if (kart.boostTime > 0) { topSpeed = 88; kart.boostTime -= dt; }
  if (offRoad && !onShortcut) topSpeed = Math.min(topSpeed, 30);
  if (kart.spinTime > 0) {
    kart.spinTime -= dt;
    kart.speed = Math.max(0, kart.speed - 55 * dt);
    kart.drifting = false; kart.driftCharge = 0;
  } else {
    if (control.throttle > 0) kart.speed += 34 * control.throttle * dt * (1 - kart.speed / (topSpeed * 1.35));
    else kart.speed -= 9 * dt;
    if (control.brake) kart.speed -= 46 * dt;
    kart.speed = Math.max(0, Math.min(topSpeed, kart.speed + (kart.speed > topSpeed ? -38 * dt : 0)));
    // Steering moves the lane; drift sharpens it and banks charge.
    const wantsDrift = control.drift && Math.abs(control.steer) > 0.15 && kart.speed > 26;
    if (wantsDrift) {
      kart.drifting = true;
      kart.driftCharge = Math.min(1.6, kart.driftCharge + dt * 0.85);
    } else if (kart.drifting) {
      kart.drifting = false;
      if (kart.driftCharge > 0.45) kart.boostTime = Math.max(kart.boostTime, kart.driftCharge > 1.05 ? 1.5 : 0.8);
      kart.driftCharge = 0;
    }
    const laneRate = (kart.drifting ? 1.55 : 1.05) * Math.min(1, kart.speed / 30);
    kart.lat += control.steer * laneRate * dt;
    // Fast corners push the kart wide unless the driver lifts or drifts.
    const push = -frame.curvature * kart.speed * kart.speed * 0.00016;
    kart.lat += push * dt * (kart.drifting ? 0.35 : 1);
    kart.lat = Math.max(-1.45, Math.min(1.45, kart.lat));
    kart.steerVisual += ((control.steer * (kart.drifting ? 0.85 : 0.45)) - kart.steerVisual) * Math.min(1, dt * 9);
  }
  const gain = onShortcut && kart.speed > 18 ? SHORTCUT.gain : 1;
  const advance = kart.speed * dt * gain;
  kart.s = wrapS(kart.s + advance);
  kart.progress += advance;
  kart.lap = Math.min(3, Math.floor(Math.max(0, kart.progress) / TRACK.length) + 1);
  if (!kart.finished && kart.progress >= TRACK.length * 3) {
    kart.finished = true;
    kart.finishTime = raceTime;
  }
  return { offRoad, onShortcut };
}

export function applyHit(kart) {
  // Exactly one spin per hit, then brief immunity so chains cannot stunlock.
  if (kart.immuneTime > 0 || kart.spinTime > 0) return false;
  if (kart.shieldTime > 0) { kart.shieldTime = 0; kart.immuneTime = 1.2; return 'blocked'; }
  kart.spinTime = 1.15;
  kart.immuneTime = 2.6;
  kart.boostTime = 0;
  return true;
}

export { ROAD_HALF_WIDTH };
