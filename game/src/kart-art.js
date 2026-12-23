// Kart art: one detailed isometric kart drawn for every racer, recoloured
// per livery. Readable at cover size: wheels, tapered body, cockpit, driver
// helmet with visor, rear wing, exhausts and a race number.

export function drawKart(ctx, kart, screen, angle, scale, time) {
  const spin = kart.spinTime > 0 ? (1.15 - kart.spinTime) * Math.PI * 2 : 0;
  ctx.save();
  ctx.translate(screen.x, screen.y);
  // Ground shadow stays planted while the kart hops over bumps.
  ctx.fillStyle = 'rgba(0,0,0,0.34)';
  ctx.beginPath();
  ctx.ellipse(3 * scale, 13 * scale, 34 * scale, 11 * scale, 0, 0, Math.PI * 2);
  ctx.fill();
  const hop = kart.speed > 4 ? Math.abs(Math.sin(time * 17 + kart.wobbleSeed * 7)) * 1.6 * scale : 0;
  ctx.translate(0, -hop);
  ctx.rotate(angle + kart.steerVisual * 0.5 + spin);
  ctx.scale(scale, scale * 0.72);
  // Boost flames first, behind the exhausts.
  if (kart.boostTime > 0) {
    for (const side of [-9, 9]) {
      const flicker = 26 + Math.sin(time * 46 + side) * 9;
      const flame = ctx.createLinearGradient(-34, side, -34 - flicker, side);
      flame.addColorStop(0, '#fff3b0'); flame.addColorStop(0.45, '#ff9f43'); flame.addColorStop(1, 'rgba(232,93,31,0)');
      ctx.fillStyle = flame;
      ctx.beginPath();
      ctx.moveTo(-33, side - 5); ctx.lineTo(-34 - flicker, side); ctx.lineTo(-33, side + 5);
      ctx.closePath(); ctx.fill();
    }
  }
  if (kart.drifting) {
    ctx.fillStyle = kart.driftCharge > 1.05 ? 'rgba(255,209,102,0.8)' : 'rgba(120,220,255,0.75)';
    for (const side of [-17, 17]) {
      ctx.beginPath(); ctx.arc(-24, side, 6 + kart.driftCharge * 4, 0, Math.PI * 2); ctx.fill();
    }
  }
  // Wheels with hubs.
  for (const [wx, wy, r] of [[24, -19, 9], [24, 19, 9], [-24, -20, 11], [-24, 20, 11]]) {
    ctx.fillStyle = '#14181d';
    ctx.beginPath(); ctx.arc(wx, wy, r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#cfd8e0';
    ctx.beginPath(); ctx.arc(wx, wy, r * 0.42, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = kart.trim;
    ctx.beginPath(); ctx.arc(wx, wy, r * 0.18, 0, Math.PI * 2); ctx.fill();
  }
  // Tapered body with a shaded flank.
  ctx.fillStyle = kart.trim;
  ctx.beginPath();
  ctx.moveTo(38, 0); ctx.lineTo(18, -17); ctx.lineTo(-26, -19); ctx.lineTo(-34, -9);
  ctx.lineTo(-34, 12); ctx.lineTo(-24, 20); ctx.lineTo(16, 18);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = kart.body;
  ctx.beginPath();
  ctx.moveTo(38, 0); ctx.lineTo(18, -17); ctx.lineTo(-26, -19); ctx.lineTo(-31, -6);
  ctx.lineTo(8, -3); ctx.lineTo(26, 3);
  ctx.closePath(); ctx.fill();
  // Nose stripe and front wing.
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(22, -3, 15, 6);
  ctx.fillStyle = kart.trim;
  ctx.fillRect(34, -21, 7, 42);
  // Cockpit, seat and driver.
  ctx.fillStyle = '#1d2733';
  ctx.beginPath(); ctx.ellipse(-4, 0, 17, 12.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = kart.trim;
  ctx.beginPath(); ctx.ellipse(-11, 0, 10, 9.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = kart.helmet;
  ctx.beginPath(); ctx.arc(1, 0, 10.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = kart.body;
  ctx.beginPath(); ctx.arc(1, 0, 10.5, -0.7, 0.7); ctx.lineTo(1, 0); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#12222e';
  ctx.beginPath(); ctx.ellipse(7.5, 0, 5.5, 7.5, 0, -1.25, 1.25); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath(); ctx.ellipse(9.5, -3, 2.2, 3.4, 0.4, 0, Math.PI * 2); ctx.fill();
  // Steering wheel and arms hint.
  ctx.strokeStyle = '#10151b'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(13, 0, 6, 0, Math.PI * 2); ctx.stroke();
  // Rear wing on struts, exhausts beneath.
  ctx.fillStyle = '#20262e';
  ctx.fillRect(-31, -8, 5, 16);
  ctx.fillStyle = kart.body;
  ctx.fillRect(-38, -23, 9, 46);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 15px Trebuchet MS, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.save(); ctx.translate(-33.5, 0); ctx.rotate(Math.PI / 2);
  ctx.fillText(String(kart.id + 1), 0, 1); ctx.restore();
  ctx.fillStyle = '#8b98a5';
  ctx.fillRect(-38, -12, 6, 5); ctx.fillRect(-38, 7, 6, 5);
  ctx.restore();
  // Name plate and shield bubble, always upright.
  if (kart.shieldTime > 0) {
    ctx.strokeStyle = 'rgba(127,231,220,0.9)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(screen.x, screen.y - 6 * scale, 44 * scale, 27 * scale, 0, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.font = `bold ${Math.max(11, 13 * scale)}px Trebuchet MS, sans-serif`;
  ctx.textAlign = 'center';
  const label = kart.isPlayer ? '▼ YOU' : kart.name;
  const w = ctx.measureText(label).width + 12;
  ctx.fillStyle = kart.isPlayer ? 'rgba(122,45,18,0.92)' : 'rgba(10,18,28,0.78)';
  ctx.beginPath(); ctx.roundRect(screen.x - w / 2, screen.y - 52 * scale, w, 19, 6); ctx.fill();
  ctx.fillStyle = kart.isPlayer ? '#ffd166' : '#eef6fb';
  ctx.fillText(label, screen.x, screen.y - 52 * scale + 14);
}
