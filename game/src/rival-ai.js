// Rival AI: follow a racing line, lift for sharp bends, drift the fast ones,
// dodge slicks, chase item rows and use items with intent.
import { ITEM_LANES, ITEM_ROWS, SHORTCUT, TRACK, trackFrameAt, wrapS } from './track-geometry.js';
import { racePosition } from './kart-physics.js';

function nearestItemLaneAhead(kart) {
  let best = null;
  for (const row of ITEM_ROWS) {
    const rowS = row * TRACK.length;
    const ahead = wrapS(rowS - kart.s);
    if (ahead > 12 && ahead < 190 && (!best || ahead < best.ahead)) {
      const lane = ITEM_LANES.reduce((pick, lane) =>
        Math.abs(lane - kart.lat) < Math.abs(pick - kart.lat) ? lane : pick, ITEM_LANES[0]);
      best = { ahead, lane };
    }
  }
  return best;
}

export function rivalControl(kart, karts, slicks, raceTime) {
  const frame = trackFrameAt(kart.s + 55);
  const bend = frame.curvature;
  // Racing line: outside on entry, clipping toward the apex.
  let targetLat = Math.max(-0.78, Math.min(0.78, bend * 2.6));
  targetLat += Math.sin(raceTime * 0.35 + kart.wobbleSeed) * 0.14;
  // One rival in three hunts the lava shortcut when it comes around.
  const frac = wrapS(kart.s) / TRACK.length;
  if (kart.id % 3 === 1 && frac > SHORTCUT.from - 0.09 && frac < SHORTCUT.to) targetLat = 0.92;
  const itemRow = !kart.item ? nearestItemLaneAhead(kart) : null;
  if (itemRow && itemRow.ahead < 120) targetLat = itemRow.lane;
  for (const slick of slicks) {
    const ahead = wrapS(slick.s - kart.s);
    if (ahead > 4 && ahead < 60 && Math.abs(slick.lat - kart.lat) < 0.4) {
      targetLat = slick.lat > 0 ? -0.75 : 0.75;
    }
  }
  // Gentle rubber-banding keeps the pack in one race, never teleporting.
  const player = karts.find((k) => k.isPlayer);
  const gap = player ? kart.progress - player.progress : 0;
  const pace = gap > 260 ? 0.94 : gap < -260 ? 1.045 : 1;
  const sharpness = Math.abs(bend);
  const throttle = sharpness > 0.42 && kart.speed > 52 ? 0.25 : pace;
  const steer = Math.max(-1, Math.min(1, (targetLat - kart.lat) * 2.4));
  const drift = sharpness > 0.2 && kart.speed > 40 && Math.abs(steer) > 0.3;
  return { throttle, brake: false, steer, drift };
}

export function rivalWantsItem(kart, karts, dt) {
  if (!kart.item) return false;
  kart.itemTimer -= dt;
  if (kart.itemTimer > 0) return false;
  kart.itemTimer = 5 + (kart.id * 1.37) % 4;
  const position = racePosition(karts, kart);
  if (kart.item === 'seeker') return position > 1;
  if (kart.item === 'slick') return position < 8;
  return true;
}
