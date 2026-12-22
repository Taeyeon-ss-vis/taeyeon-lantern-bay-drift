// Kart rendering: distinct colours, drivers, lantern glow, drift smoke,
// shield bubbles, boost flames, name tags.
import { toScreen } from './render-track.js';

export function drawKarts(ctx, race, cam, time) {
  const sorted = [...race.karts].sort((a, b) =>
    toScreen(cam, b.x, b.y).forward - toScreen(cam, a.x, a.y).forward);
  for (const kart of sorted) drawKart(ctx, race, kart, cam, time);
}

function drawKart(ctx, race, kart, cam, time) {
  const p = toScreen(cam, kart.x, kart.y);
  if (p.x < -140 || p.x > cam.w + 140 || p.y < -160 || p.y > cam.h + 160) return;
  const s = cam.scale;
  const isPlayer = kart.id === 0;
  // Shadow.
  ctx.fillStyle = 'rgba(5,10,30,0.38)';
  ctx.beginPath(); ctx.ellipse(p.x + 4 * s, p.y + 12 * s, 30 * s, 15 * s, 0, 0, 7); ctx.fill();
  // Boost flames.
  if (kart.boost > 0) {
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(kart.heading - cam.heading);
    const flick = 1 + Math.sin(time * 34 + kart.id) * 0.25;
    for (const side of [-13, 13]) {
      const grad = ctx.createLinearGradient(0, 24 * s, 0, 62 * s * flick);
      grad.addColorStop(0, '#fff6dd'); grad.addColorStop(0.4, '#ffc857'); grad.addColorStop(1, 'rgba(255,90,60,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo((side - 7) * s, 24 * s); ctx.lineTo(side * s, 64 * s * flick); ctx.lineTo((side + 7) * s, 24 * s);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }
  // Lit lantern aura plus swap target ring.
  if (kart.lantern >= 100) {
    const pulse = 0.75 + Math.sin(time * 6) * 0.25;
    const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, 72 * s);
    glow.addColorStop(0, `rgba(255,200,87,${0.5 * pulse})`); glow.addColorStop(1, 'rgba(255,200,87,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(p.x, p.y, 72 * s, 0, 7); ctx.fill();
  }
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(kart.heading - cam.heading);
  ctx.scale(s, s);
  // Wheels with steering angle on the fronts.
  ctx.fillStyle = '#171724';
  for (const [wx, wy, front] of [[-24, -20, 1], [24, -20, 1], [-25, 18, 0], [25, 18, 0]]) {
    ctx.save(); ctx.translate(wx, wy);
    if (front) ctx.rotate(kart.steerVis * 0.45 + (kart.drifting ? kart.driftDir * 0.3 : 0));
    ctx.beginPath(); ctx.roundRect(-6, -11, 12, 22, 5); ctx.fill();
    ctx.fillStyle = '#3c3c50'; ctx.beginPath(); ctx.roundRect(-3, -7, 6, 14, 3); ctx.fill();
    ctx.fillStyle = '#171724';
    ctx.restore();
  }
  // Body: nose, side pods, seat, spoiler. Clear dark outline for thumbnails.
  ctx.lineWidth = 3; ctx.strokeStyle = '#14141f';
  ctx.fillStyle = kart.color;
  ctx.beginPath();
  ctx.moveTo(0, -38); ctx.quadraticCurveTo(17, -34, 19, -14); ctx.lineTo(23, 12);
  ctx.quadraticCurveTo(23, 28, 12, 30); ctx.lineTo(-12, 30);
  ctx.quadraticCurveTo(-23, 28, -23, 12); ctx.lineTo(-19, -14);
  ctx.quadraticCurveTo(-17, -34, 0, -38);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = kart.trim;
  ctx.beginPath(); ctx.ellipse(0, -22, 10, 14, 0, 0, 7); ctx.fill();
  ctx.fillStyle = kart.color;
  ctx.beginPath(); ctx.roundRect(-27, 24, 54, 9, 4); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#14141f'; ctx.fillRect(-3, 16, 6, 10);
  // Racing stripe and number roundel (position, not identity).
  ctx.fillStyle = 'rgba(20,20,31,0.85)';
  ctx.beginPath(); ctx.arc(0, -22, 8.5, 0, 7); ctx.fill();
  ctx.fillStyle = '#fff6dd'; ctx.font = '900 11px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(String(kart.position), 0, -21.5);
  // Driver: helmet, visor, shoulders, arms to the wheel.
  ctx.fillStyle = kart.color;
  ctx.beginPath(); ctx.ellipse(0, 10, 15, 11, 0, 0, 7); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = kart.skin; ctx.lineWidth = 6; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-11, 8); ctx.lineTo(-7, -4); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(11, 8); ctx.lineTo(7, -4); ctx.stroke();
  ctx.strokeStyle = '#14141f'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(0, -5, 7.5, 0, 7); ctx.stroke();
  ctx.fillStyle = kart.skin;
  ctx.beginPath(); ctx.arc(0, 2, 11, 0, 7); ctx.fill();
  ctx.strokeStyle = '#14141f'; ctx.lineWidth = 2.6; ctx.stroke();
  ctx.fillStyle = kart.hair;
  ctx.beginPath(); ctx.arc(0, 0, 11, Math.PI * 1.02, Math.PI * 1.98); ctx.quadraticCurveTo(0, -5, -11, 0); ctx.fill();
  ctx.fillStyle = kart.color;
  ctx.beginPath(); ctx.arc(0, -1, 11.4, Math.PI * 1.08, Math.PI * 1.92); ctx.lineTo(0, -1); ctx.fill();
  // Paper lantern mounted behind the seat, brightness shows charge.
  const lit = kart.lantern / 100;
  ctx.strokeStyle = '#5a3a22'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(14, 26); ctx.lineTo(21, 8); ctx.stroke();
  if (lit > 0.03) {
    const glow = ctx.createRadialGradient(23, 2, 0, 23, 2, 30);
    glow.addColorStop(0, `rgba(255,200,87,${0.75 * lit})`); glow.addColorStop(1, 'rgba(255,200,87,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(23, 2, 30, 0, 7); ctx.fill();
  }
  ctx.fillStyle = lit >= 1 ? '#ffd98a' : lit > 0.4 ? '#f2c98a' : '#d9c9a8';
  ctx.strokeStyle = '#a05014'; ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.ellipse(23, 2, 8, 10.5, 0, 0, 7); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(15, 2); ctx.lineTo(31, 2); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(23, 2, 4, 10.5, 0, 0, 7); ctx.stroke();
  ctx.fillStyle = '#a05014'; ctx.fillRect(19, -10, 8, 3); ctx.fillRect(19, 11, 8, 3);
  ctx.restore();

  // Shield bubble.
  if (kart.shield > 0) {
    ctx.strokeStyle = 'rgba(123,241,211,0.9)'; ctx.lineWidth = 3;
    ctx.fillStyle = 'rgba(123,241,211,0.14)';
    ctx.beginPath(); ctx.arc(p.x, p.y, 46 * s, 0, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath(); ctx.ellipse(p.x - 16 * s, p.y - 22 * s, 11 * s, 6 * s, -0.6, 0, 7); ctx.fill();
  }
  // Spin stars.
  if (kart.spin > 0) {
    ctx.fillStyle = '#ffc857'; ctx.font = `${18 * s}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    for (let i = 0; i < 3; i++) {
      const a = time * 7 + i * 2.1;
      ctx.fillText('*', p.x + Math.cos(a) * 26 * s, p.y - 34 * s + Math.sin(a) * 7 * s);
    }
  }
  // Name tag for rivals near the camera and always for the player marker.
  const dist = Math.hypot(p.x - cam.cx, p.y - cam.cy);
  if (!isPlayer && dist < cam.h * 0.72) {
    ctx.font = `700 ${Math.max(11, 13.5 * s)}px system-ui, sans-serif`;
    const label = `${kart.position}. ${kart.name}`;
    const tw = ctx.measureText(label).width + 14;
    ctx.fillStyle = 'rgba(10,16,40,0.68)';
    ctx.beginPath(); ctx.roundRect(p.x - tw / 2, p.y - 66 * s, tw, 20 * s + 4, 7); ctx.fill();
    ctx.fillStyle = kart.color; ctx.beginPath(); ctx.arc(p.x - tw / 2 + 10, p.y - 56 * s + 2, 4.5, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff6dd'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(label, p.x + 5, p.y - 56 * s + 2);
  }
  if (isPlayer) drawYouMarker(ctx, p.x, p.y, s, time);
}

// Clear YOU pill with a pointer, floating above the player kart without
// covering it. Exported so the HUD can redraw it over the swap arrows,
// whose return arrowhead would otherwise hide the marker.
export function drawYouMarker(ctx, x, y, s, time = 0) {
  const m = Math.max(0.85, Math.min(1.25, s));
  const bob = Math.sin(time * 5) * 2.5;
  const w = 60 * m, h = 28 * m;
  const cy = y - 40 * s - h / 2 - 12 + bob; // pill bottom clears the nose
  ctx.fillStyle = '#ffc857'; ctx.strokeStyle = '#14141f'; ctx.lineWidth = 2.4; ctx.lineJoin = 'round';
  // Pointer first, so the pill border covers its top edge.
  ctx.beginPath();
  ctx.moveTo(x, cy + h / 2 + 11 * m);
  ctx.lineTo(x - 9 * m, cy + h / 2 - 2);
  ctx.lineTo(x + 9 * m, cy + h / 2 - 2);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.roundRect(x - w / 2, cy - h / 2, w, h, h / 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#101a3a';
  ctx.font = `900 ${16 * m}px system-ui, sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('YOU', x, cy + 1);
}
