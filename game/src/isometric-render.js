// Isometric render: the whole island circuit is projected at a diagonal
// vista angle, so a single frame reads track, grid, items and shortcut.
import { BOOST_PADS, ROAD_HALF_WIDTH, SHORTCUT, START_S, TRACK, seededRandom, trackFrameAt, wrapS } from './track-geometry.js';
import { drawKart } from './kart-art.js';

const COS = Math.cos(Math.PI / 6), SIN = Math.sin(Math.PI / 6);

export function projectRaw(x, z) {
  return { x: (x - z) * COS, y: (x + z) * SIN };
}

export class IsoCamera {
  constructor() { this.x = 0; this.z = 0; this.zoom = 0.62; }
  toScreen(x, z) {
    const p = projectRaw(x, z), c = projectRaw(this.x, this.z);
    return { x: 640 + (p.x - c.x) * this.zoom, y: 372 + (p.y - c.y) * this.zoom };
  }
  headingAngle(tx, tz) {
    const a = projectRaw(tx, tz);
    return Math.atan2(a.y, a.x);
  }
}

function ribbonPolygon(camera, offsetA, offsetB, sFrom = 0, sTo = TRACK.length, step = 14) {
  const left = [], right = [];
  for (let s = sFrom; s <= sTo; s += step) {
    const f = trackFrameAt(s);
    left.push(camera.toScreen(f.x + f.nx * offsetA, f.z + f.nz * offsetA));
    right.push(camera.toScreen(f.x + f.nx * offsetB, f.z + f.nz * offsetB));
  }
  return [...left, ...right.reverse()];
}

function fillPolygon(ctx, points, style) {
  ctx.fillStyle = style;
  ctx.beginPath();
  points.forEach((p, i) => i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y));
  ctx.closePath(); ctx.fill();
}

function strokeOffsetLine(ctx, camera, offset, style, width) {
  ctx.strokeStyle = style; ctx.lineWidth = width; ctx.beginPath();
  for (let s = 0; s <= TRACK.length; s += 14) {
    const f = trackFrameAt(s);
    const p = camera.toScreen(f.x + f.nx * offset, f.z + f.nz * offset);
    if (s === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
  }
  ctx.closePath(); ctx.stroke();
}

const DECOR = (() => {
  const random = seededRandom(20261223);
  const items = [];
  for (let s = 30; s < TRACK.length; s += 46 + random() * 60) {
    const f = trackFrameAt(s);
    const side = random() > 0.5 ? 1 : -1;
    const dist = ROAD_HALF_WIDTH + 34 + random() * 95;
    items.push({
      x: f.x + f.nx * side * dist, z: f.z + f.nz * side * dist,
      kind: ['palm', 'rock', 'cone', 'banner', 'palm', 'rock'][Math.floor(random() * 6)],
      size: 0.8 + random() * 0.7, hue: random(),
    });
  }
  return items;
})();

function drawDecor(ctx, camera, item, time) {
  const p = camera.toScreen(item.x, item.z);
  if (p.x < -90 || p.x > 1370 || p.y < -120 || p.y > 810) return;
  const s = camera.zoom * item.size;
  ctx.save(); ctx.translate(p.x, p.y);
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath(); ctx.ellipse(4 * s, 3 * s, 20 * s, 7 * s, 0, 0, Math.PI * 2); ctx.fill();
  if (item.kind === 'palm') {
    ctx.strokeStyle = '#6b4a2b'; ctx.lineWidth = 6 * s;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(6 * s, -34 * s, 14 * s, -58 * s); ctx.stroke();
    ctx.strokeStyle = '#2e9e5b'; ctx.lineWidth = 5 * s;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + item.hue;
      ctx.beginPath(); ctx.moveTo(14 * s, -58 * s);
      ctx.quadraticCurveTo(14 * s + Math.cos(a) * 26 * s, -58 * s + Math.sin(a) * 10 * s - 12 * s,
        14 * s + Math.cos(a) * 40 * s, -58 * s + Math.sin(a) * 16 * s + 6 * s);
      ctx.stroke();
    }
  } else if (item.kind === 'rock') {
    ctx.fillStyle = '#5a6672';
    ctx.beginPath();
    ctx.moveTo(-22 * s, 0); ctx.lineTo(-10 * s, -26 * s); ctx.lineTo(8 * s, -34 * s);
    ctx.lineTo(24 * s, -8 * s); ctx.lineTo(18 * s, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#79858f';
    ctx.beginPath(); ctx.moveTo(-10 * s, -26 * s); ctx.lineTo(8 * s, -34 * s); ctx.lineTo(6 * s, 0); ctx.lineTo(-14 * s, 0); ctx.closePath(); ctx.fill();
  } else if (item.kind === 'cone') {
    ctx.fillStyle = '#ff7a29';
    ctx.beginPath(); ctx.moveTo(0, -30 * s); ctx.lineTo(13 * s, 0); ctx.lineTo(-13 * s, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.fillRect(-8 * s, -16 * s, 16 * s, 6 * s);
  } else {
    ctx.fillStyle = '#33424f'; ctx.fillRect(-3 * s, -64 * s, 6 * s, 64 * s);
    ctx.fillStyle = item.hue > 0.5 ? '#e85d1f' : '#128a8a';
    ctx.fillRect(-3 * s, -64 * s, 34 * s, 20 * s);
    ctx.fillStyle = '#ffd166';
    ctx.beginPath(); ctx.arc(14 * s, -54 * s, 6 * s, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function drawSign(ctx, camera, s, side, text, bg) {
  const f = trackFrameAt(s);
  const p = camera.toScreen(f.x + f.nx * side * (ROAD_HALF_WIDTH + 46), f.z + f.nz * side * (ROAD_HALF_WIDTH + 46));
  if (p.x < -160 || p.x > 1440 || p.y < -80 || p.y > 800) return;
  const scale = Math.min(0.8, Math.max(0.55, camera.zoom * 0.82));
  ctx.save(); ctx.translate(p.x, p.y); ctx.scale(scale, scale);
  ctx.fillStyle = '#33424f'; ctx.fillRect(-4, -52, 8, 52); ctx.fillRect(66, -52, 8, 52);
  ctx.fillStyle = bg;
  ctx.beginPath(); ctx.roundRect(-52, -96, 176, 48, 9); ctx.fill();
  ctx.strokeStyle = '#fff2cc'; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 21px Trebuchet MS, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText(text, 36, -64);
  ctx.restore();
}

function drawGantry(ctx, camera) {
  const f = trackFrameAt(START_S);
  const a = camera.toScreen(f.x - f.nx * (ROAD_HALF_WIDTH + 8), f.z - f.nz * (ROAD_HALF_WIDTH + 8));
  const b = camera.toScreen(f.x + f.nx * (ROAD_HALF_WIDTH + 8), f.z + f.nz * (ROAD_HALF_WIDTH + 8));
  const h = 148 * camera.zoom;
  ctx.strokeStyle = '#26313c'; ctx.lineWidth = Math.max(5, 9 * camera.zoom);
  ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(a.x, a.y - h); ctx.moveTo(b.x, b.y); ctx.lineTo(b.x, b.y - h); ctx.stroke();
  const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2 - h;
  const w = Math.min(320, Math.max(200, Math.hypot(b.x - a.x, b.y - a.y) * 0.8));
  ctx.save(); ctx.translate(mx, my);
  ctx.fillStyle = '#12222e';
  ctx.beginPath(); ctx.roundRect(-w / 2, -30, w, 52, 10); ctx.fill();
  for (let i = 0; i < 12; i++) {
    ctx.fillStyle = i % 2 ? '#f4f7fa' : '#14181d';
    ctx.fillRect(-w / 2 + i * (w / 12), -30, w / 12, 10);
    ctx.fillStyle = i % 2 ? '#14181d' : '#f4f7fa';
    ctx.fillRect(-w / 2 + i * (w / 12), 12, w / 12, 10);
  }
  ctx.fillStyle = '#ffd166';
  ctx.font = `bold ${Math.max(17, 24 * camera.zoom)}px Trebuchet MS, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText('CINDER ISLE GP', 0, 5);
  ctx.restore();
}

function drawStartLineAndGrid(ctx, camera) {
  // Chequered finish line across the road at s = 0.
  const rows = 3, cols = 8;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const latA = -1 + (c / cols) * 2, latB = -1 + ((c + 1) / cols) * 2;
      const quad = [
        [START_S + r * 5, latA], [START_S + r * 5, latB], [START_S + (r + 1) * 5, latB], [START_S + (r + 1) * 5, latA],
      ].map(([s, lat]) => {
        const f = trackFrameAt(s);
        return camera.toScreen(f.x + f.nx * lat * ROAD_HALF_WIDTH, f.z + f.nz * lat * ROAD_HALF_WIDTH);
      });
      fillPolygon(ctx, quad, (r + c) % 2 ? '#14181d' : '#f7fafc');
    }
  }
  // Painted grid slots where the karts actually stand.
  for (let slot = 0; slot < 8; slot++) {
    const s = START_S - 16 - Math.floor(slot / 2) * 62;
    const lat = slot % 2 === 0 ? -0.48 : 0.48;
    const quad = [[-11, -0.3], [11, -0.3], [11, 0.3], [-11, 0.3]].map(([ds, dl]) => {
      const f = trackFrameAt(s + ds);
      return camera.toScreen(f.x + f.nx * (lat + dl) * ROAD_HALF_WIDTH, f.z + f.nz * (lat + dl) * ROAD_HALF_WIDTH);
    });
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 2.5;
    ctx.beginPath();
    quad.forEach((p, i) => i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y));
    ctx.closePath(); ctx.stroke();
  }
}

export function renderScene(ctx, state, time) {
  const { camera, karts, crates, projectiles, slicks } = state;
  // Sea, then the island disc with a sandy rim.
  const sea = ctx.createLinearGradient(0, 0, 0, 720);
  sea.addColorStop(0, '#155e75'); sea.addColorStop(1, '#0b3547');
  ctx.fillStyle = sea; ctx.fillRect(0, 0, 1280, 720);
  ctx.strokeStyle = 'rgba(255,255,255,0.13)'; ctx.lineWidth = 2;
  for (let i = 0; i < 26; i++) {
    const y = ((i * 67 + time * 9) % 760) - 20;
    ctx.beginPath(); ctx.moveTo((i * 173) % 1280, y); ctx.lineTo((i * 173) % 1280 + 54, y); ctx.stroke();
  }
  const island = camera.toScreen(0, 10);
  ctx.fillStyle = '#e8cf9a';
  ctx.beginPath(); ctx.ellipse(island.x, island.y, 560 * camera.zoom * 1.55, 560 * camera.zoom * 0.9, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#3d6b4f';
  ctx.beginPath(); ctx.ellipse(island.x, island.y - 6 * camera.zoom, 535 * camera.zoom * 1.55, 535 * camera.zoom * 0.9, 0, 0, Math.PI * 2); ctx.fill();
  // Isometric ground tiles so the infield reads as terrain, not flat fill.
  ctx.save();
  ctx.beginPath(); ctx.ellipse(island.x, island.y - 6 * camera.zoom, 535 * camera.zoom * 1.55, 535 * camera.zoom * 0.9, 0, 0, Math.PI * 2); ctx.clip();
  const tile = 64 * camera.zoom;
  for (let row = -14; row < 16; row++) {
    for (let col = -16; col < 18; col++) {
      if ((row + col) % 2) continue;
      const tx = island.x + (col - row) * tile * 0.87, ty = island.y + (col + row) * tile * 0.5;
      ctx.fillStyle = 'rgba(255,255,255,0.055)';
      ctx.beginPath();
      ctx.moveTo(tx, ty - tile * 0.5); ctx.lineTo(tx + tile * 0.87, ty); ctx.lineTo(tx, ty + tile * 0.5); ctx.lineTo(tx - tile * 0.87, ty);
      ctx.closePath(); ctx.fill();
    }
  }
  ctx.restore();
  // Volcano in the infield.
  const volcano = camera.toScreen(-6, -8);
  const vz = camera.zoom;
  ctx.fillStyle = '#4a3b36';
  ctx.beginPath();
  ctx.moveTo(volcano.x - 150 * vz, volcano.y + 30 * vz);
  ctx.lineTo(volcano.x - 34 * vz, volcano.y - 168 * vz);
  ctx.lineTo(volcano.x + 40 * vz, volcano.y - 168 * vz);
  ctx.lineTo(volcano.x + 158 * vz, volcano.y + 30 * vz);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#5d4941';
  ctx.beginPath();
  ctx.moveTo(volcano.x + 3 * vz, volcano.y - 168 * vz);
  ctx.lineTo(volcano.x + 40 * vz, volcano.y - 168 * vz);
  ctx.lineTo(volcano.x + 158 * vz, volcano.y + 30 * vz);
  ctx.lineTo(volcano.x + 30 * vz, volcano.y + 30 * vz);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(240,244,246,0.75)';
  for (const [dx, dy, r] of [[-6, -196, 17], [14, -222, 23], [40, -250, 29]]) {
    ctx.beginPath(); ctx.arc(volcano.x + dx * vz, volcano.y + dy * vz, r * vz, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#ff6b35';
  ctx.beginPath(); ctx.ellipse(volcano.x + 3 * vz, volcano.y - 168 * vz, 38 * vz, 11 * vz, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255,140,60,0.85)'; ctx.lineWidth = Math.max(2, 5 * vz);
  ctx.beginPath();
  ctx.moveTo(volcano.x - 8 * vz, volcano.y - 160 * vz);
  ctx.quadraticCurveTo(volcano.x - 44 * vz, volcano.y - 80 * vz, volcano.x - 30 * vz, volcano.y + 22 * vz);
  ctx.stroke();

  // Road: pale apron, red-white kerbs, dark asphalt, white edges, dashes.
  fillPolygon(ctx, ribbonPolygon(camera, -(ROAD_HALF_WIDTH + 11), ROAD_HALF_WIDTH + 11), '#d9c9a3');
  for (let s = 0, i = 0; s < TRACK.length; s += 26, i++) {
    for (const side of [-1, 1]) {
      const quad = ribbonPolygon(camera, side * ROAD_HALF_WIDTH, side * (ROAD_HALF_WIDTH + 7), s, s + 26, 26);
      fillPolygon(ctx, quad, i % 2 ? '#f2f4f6' : '#d63a2f');
    }
  }
  fillPolygon(ctx, ribbonPolygon(camera, -ROAD_HALF_WIDTH, ROAD_HALF_WIDTH), '#333d47');
  // Lava shortcut dirt chord on the outer lane.
  const cutFrom = SHORTCUT.from * TRACK.length, cutTo = SHORTCUT.to * TRACK.length;
  fillPolygon(ctx, ribbonPolygon(camera, ROAD_HALF_WIDTH * 0.55, ROAD_HALF_WIDTH * 1.62, cutFrom, cutTo, 16), '#8a5a33');
  fillPolygon(ctx, ribbonPolygon(camera, ROAD_HALF_WIDTH * 0.72, ROAD_HALF_WIDTH * 1.45, cutFrom, cutTo, 16), '#a06a3a');
  strokeOffsetLine(ctx, camera, -ROAD_HALF_WIDTH + 2, 'rgba(255,255,255,0.9)', 3);
  strokeOffsetLine(ctx, camera, ROAD_HALF_WIDTH - 2, 'rgba(255,255,255,0.9)', 3);
  ctx.fillStyle = 'rgba(255,209,102,0.85)';
  for (let s = 10; s < TRACK.length; s += 44) {
    const f = trackFrameAt(s);
    const p = camera.toScreen(f.x, f.z);
    if (p.x < -30 || p.x > 1310 || p.y < -30 || p.y > 750) continue;
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(camera.headingAngle(f.tx, f.tz));
    ctx.fillRect(-11 * camera.zoom, -2.2 * camera.zoom, 22 * camera.zoom, 4.4 * camera.zoom);
    ctx.restore();
  }
  drawStartLineAndGrid(ctx, camera);

  // Boost pads: glowing chevrons.
  for (const pad of BOOST_PADS) {
    const f = trackFrameAt(pad.at * TRACK.length);
    const p = camera.toScreen(f.x + f.nx * pad.lane * ROAD_HALF_WIDTH, f.z + f.nz * pad.lane * ROAD_HALF_WIDTH);
    if (p.x < -80 || p.x > 1360 || p.y < -80 || p.y > 800) continue;
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(camera.headingAngle(f.tx, f.tz));
    ctx.scale(camera.zoom, camera.zoom * 0.72);
    ctx.fillStyle = 'rgba(56,182,255,0.3)'; ctx.fillRect(-26, -24, 52, 48);
    ctx.strokeStyle = '#7fe7dc'; ctx.lineWidth = 6;
    for (const dx of [-14, 2]) {
      ctx.beginPath(); ctx.moveTo(dx, -16); ctx.lineTo(dx + 14, 0); ctx.lineTo(dx, 16); ctx.stroke();
    }
    ctx.restore();
  }

  // Slicks on the road.
  for (const slick of slicks) {
    const f = trackFrameAt(slick.s);
    const p = camera.toScreen(f.x + f.nx * slick.lat * ROAD_HALF_WIDTH, f.z + f.nz * slick.lat * ROAD_HALF_WIDTH);
    ctx.fillStyle = 'rgba(20,16,24,0.88)';
    ctx.beginPath(); ctx.ellipse(p.x, p.y, 26 * camera.zoom, 12 * camera.zoom, 0.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,107,53,0.75)';
    ctx.beginPath(); ctx.ellipse(p.x - 6 * camera.zoom, p.y - 3 * camera.zoom, 9 * camera.zoom, 4 * camera.zoom, 0.4, 0, Math.PI * 2); ctx.fill();
  }

  drawSign(ctx, camera, START_S + 0.045 * TRACK.length, -1, 'DRIFT = BOOST', '#128a8a');
  drawSign(ctx, camera, (SHORTCUT.from - 0.022) * TRACK.length, 1, 'LAVA SHORTCUT →', '#b33a12');
  drawSign(ctx, camera, 0.255 * TRACK.length, -1, 'ITEMS AHEAD', '#6d28a8');

  // Depth-sorted world: decor, crates, orbs and karts by x+z.
  const drawables = [];
  for (const item of DECOR) drawables.push({ depth: item.x + item.z, draw: () => drawDecor(ctx, camera, item, time) });
  for (const crate of crates) {
    if (crate.taken) continue;
    const f = trackFrameAt(crate.s);
    const wx = f.x + f.nx * crate.lat * ROAD_HALF_WIDTH, wz = f.z + f.nz * crate.lat * ROAD_HALF_WIDTH;
    drawables.push({
      depth: wx + wz,
      draw: () => {
        const p = camera.toScreen(wx, wz);
        if (p.x < -70 || p.x > 1350 || p.y < -90 || p.y > 790) return;
        const bob = Math.sin(time * 3.4 + crate.s * 0.05) * 4;
        const s = camera.zoom * 0.74;
        ctx.save(); ctx.translate(p.x, p.y + bob * s);
        ctx.fillStyle = 'rgba(0,0,0,0.3)';
        ctx.beginPath(); ctx.ellipse(0, 20 * s - bob * s, 22 * s, 7 * s, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#7c3aed';
        ctx.beginPath(); ctx.roundRect(-21 * s, -24 * s, 42 * s, 42 * s, 8 * s); ctx.fill();
        ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 3.5 * s; ctx.stroke();
        ctx.fillStyle = '#ffd166';
        ctx.font = `bold ${30 * s}px Trebuchet MS, sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText('?', 0, 8 * s);
        ctx.restore();
      },
    });
  }
  for (const orb of projectiles) {
    const f = trackFrameAt(orb.s);
    const wx = f.x + f.nx * orb.lat * ROAD_HALF_WIDTH, wz = f.z + f.nz * orb.lat * ROAD_HALF_WIDTH;
    drawables.push({
      depth: wx + wz + 4,
      draw: () => {
        const p = camera.toScreen(wx, wz);
        const glow = ctx.createRadialGradient(p.x, p.y - 14, 2, p.x, p.y - 14, 30 * camera.zoom);
        glow.addColorStop(0, '#ffffff'); glow.addColorStop(0.4, '#ff9f43'); glow.addColorStop(1, 'rgba(232,93,31,0)');
        ctx.fillStyle = glow;
        ctx.beginPath(); ctx.arc(p.x, p.y - 14, 30 * camera.zoom, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fff3b0';
        ctx.beginPath(); ctx.arc(p.x, p.y - 14, 11 * camera.zoom, 0, Math.PI * 2); ctx.fill();
      },
    });
  }
  for (const kart of karts) {
    const f = trackFrameAt(kart.s);
    const wx = f.x + f.nx * kart.lat * ROAD_HALF_WIDTH, wz = f.z + f.nz * kart.lat * ROAD_HALF_WIDTH;
    drawables.push({
      depth: wx + wz + 2,
      draw: () => {
        const p = camera.toScreen(wx, wz);
        drawKart(ctx, kart, p, camera.headingAngle(f.tx, f.tz), camera.zoom * 0.78, time);
      },
    });
  }
  drawables.sort((a, b) => a.depth - b.depth);
  for (const d of drawables) d.draw();
  drawGantry(ctx, camera);
}

export function drawMinimap(ctx, karts, player) {
  ctx.clearRect(0, 0, 176, 128);
  const pts = TRACK.samples.filter((_, i) => i % 9 === 0).map(([x, z]) => { const p = projectRaw(x, z); return [p.x, p.y]; });
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
  const scale = Math.min(160 / (maxX - minX), 112 / (maxY - minY));
  const map = (x, z) => {
    const p = projectRaw(x, z);
    return [88 + (p.x - (minX + maxX) / 2) * scale, 64 + (p.y - (minY + maxY) / 2) * scale];
  };
  ctx.strokeStyle = '#8fb8c9'; ctx.lineWidth = 7; ctx.lineJoin = 'round';
  ctx.beginPath();
  pts.forEach(([px, py], i) => {
    const [x, y] = [88 + (px - (minX + maxX) / 2) * scale, 64 + (py - (minY + maxY) / 2) * scale];
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  });
  ctx.closePath(); ctx.stroke();
  // Shortcut arc on the minimap.
  ctx.strokeStyle = '#ff9f43'; ctx.lineWidth = 4;
  ctx.beginPath();
  for (let f = SHORTCUT.from; f <= SHORTCUT.to; f += 0.01) {
    const frame = trackFrameAt(f * TRACK.length);
    const [x, y] = map(frame.x + frame.nx * ROAD_HALF_WIDTH * 1.2, frame.z + frame.nz * ROAD_HALF_WIDTH * 1.2);
    if (f === SHORTCUT.from) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.stroke();
  for (const kart of karts) {
    const frame = trackFrameAt(kart.s);
    const [x, y] = map(frame.x + frame.nx * kart.lat * ROAD_HALF_WIDTH, frame.z + frame.nz * kart.lat * ROAD_HALF_WIDTH);
    ctx.fillStyle = kart.body;
    ctx.strokeStyle = kart === player ? '#ffffff' : 'rgba(0,0,0,0.5)';
    ctx.lineWidth = kart === player ? 2.4 : 1;
    ctx.beginPath(); ctx.arc(x, y, kart === player ? 5.5 : 4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }
}

export { wrapS };
