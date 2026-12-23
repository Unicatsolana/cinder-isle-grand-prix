// Comeback items: what you draw depends on where you are running.
// Leaders defend, the back of the pack gets the tools to climb.
import { ITEM_LANES, ITEM_ROWS, TRACK, wrapS } from './track-geometry.js';
import { applyHit, racePosition } from './kart-physics.js';

export const ITEM_DEFS = {
  turbo: { icon: '⚡', name: 'TURBO FLAME' },
  seeker: { icon: '◎', name: 'SEEKER ORB' },
  shield: { icon: '⬢', name: 'BASALT SHIELD' },
  slick: { icon: '●', name: 'LAVA SLICK' },
};

export function makeItemCrates() {
  const crates = [];
  for (const row of ITEM_ROWS) {
    for (const lane of ITEM_LANES) {
      crates.push({ s: row * TRACK.length, lat: lane, taken: false, respawn: 0 });
    }
  }
  return crates;
}

export function drawItemForPosition(position, roll) {
  if (position <= 2) return roll < 0.45 ? 'shield' : roll < 0.8 ? 'slick' : 'turbo';
  if (position <= 5) return roll < 0.35 ? 'turbo' : roll < 0.62 ? 'seeker' : roll < 0.82 ? 'shield' : 'slick';
  return roll < 0.45 ? 'seeker' : roll < 0.8 ? 'turbo' : 'shield';
}

export function collectCrates(karts, crates, dt, random) {
  const events = [];
  for (const crate of crates) {
    if (crate.taken) {
      crate.respawn -= dt;
      if (crate.respawn <= 0) crate.taken = false;
      continue;
    }
    for (const kart of karts) {
      if (kart.item || kart.finished) continue;
      const ds = Math.abs(wrapS(kart.s - crate.s + TRACK.length / 2) - TRACK.length / 2);
      if (ds < 9 && Math.abs(kart.lat - crate.lat) < 0.34) {
        crate.taken = true;
        crate.respawn = 7;
        kart.item = drawItemForPosition(racePosition(karts, kart), random());
        events.push({ type: 'pickup', kart });
        break;
      }
    }
  }
  return events;
}

export function useItem(kart, karts, projectiles, slicks) {
  const item = kart.item;
  if (!item) return null;
  kart.item = null;
  if (item === 'turbo') { kart.boostTime = Math.max(kart.boostTime, 1.7); return { type: 'turbo', kart }; }
  if (item === 'shield') { kart.shieldTime = 9; return { type: 'shield', kart }; }
  if (item === 'slick') {
    slicks.push({ s: wrapS(kart.s - 16), lat: kart.lat, owner: kart.id, age: 0 });
    return { type: 'slick', kart };
  }
  // Seeker: locks the nearest kart ahead and runs it down.
  const ahead = karts.filter((k) => k !== kart && k.progress > kart.progress)
    .sort((a, b) => a.progress - b.progress)[0];
  if (!ahead) { kart.boostTime = Math.max(kart.boostTime, 1.1); return { type: 'turbo', kart }; }
  projectiles.push({ s: kart.s + 10, lat: kart.lat, target: ahead, owner: kart.id, life: 7 });
  return { type: 'seeker', kart, target: ahead };
}

export function stepProjectiles(projectiles, dt) {
  const events = [];
  for (let i = projectiles.length - 1; i >= 0; i--) {
    const orb = projectiles[i];
    orb.life -= dt;
    orb.s = wrapS(orb.s + 96 * dt);
    orb.lat += Math.max(-1.6 * dt, Math.min(1.6 * dt, (orb.target.lat - orb.lat) * 3 * dt));
    const ds = Math.abs(wrapS(orb.s - orb.target.s + TRACK.length / 2) - TRACK.length / 2);
    if (ds < 10 && Math.abs(orb.lat - orb.target.lat) < 0.42) {
      const result = applyHit(orb.target);
      events.push({ type: result === 'blocked' ? 'blocked' : 'hit', kart: orb.target });
      projectiles.splice(i, 1);
    } else if (orb.life <= 0) {
      projectiles.splice(i, 1);
    }
  }
  return events;
}

export function stepSlicks(slicks, karts, dt) {
  const events = [];
  for (let i = slicks.length - 1; i >= 0; i--) {
    const slick = slicks[i];
    slick.age += dt;
    if (slick.age > 22) { slicks.splice(i, 1); continue; }
    if (slick.age < 0.8) continue;
    for (const kart of karts) {
      if (kart.id === slick.owner && slick.age < 3) continue;
      const ds = Math.abs(wrapS(kart.s - slick.s + TRACK.length / 2) - TRACK.length / 2);
      if (ds < 8 && Math.abs(kart.lat - slick.lat) < 0.34) {
        const result = applyHit(kart);
        if (result) events.push({ type: result === 'blocked' ? 'blocked' : 'hit', kart });
        slicks.splice(i, 1);
        break;
      }
    }
  }
  return events;
}
