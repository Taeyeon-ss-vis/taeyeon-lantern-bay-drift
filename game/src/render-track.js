// World rendering: dusk water, lantern piers, track surface, crates, effects.
import { pointAt } from './track-layouts.js';

// Chase camera: the player heading points up-screen, rivals ahead stay visible.
export function makeCamera(player, w, h, zoom = 1) {
  const scale = (Math.min(w, h * 1.55) / 760) * zoom;
  return {
    x: player.x, y: player.y, heading: player.heading, scale,
    cx: w / 2, cy: h * 0.63, w, h,
  };
}
export function toScreen(cam, x, y) {
  const dx = x - cam.x, dy = y - cam.y;
  const fx = Math.cos(cam.heading), fy = Math.sin(cam.heading);
  const forward = dx * fx + dy * fy;
  const right = dx * -fy + dy * fx;
  return { x: cam.cx + right * cam.scale, y: cam.cy - forward * cam.scale, forward, right };
}
function onScreen(cam, p, margin = 190) {
  return p.x > -margin && p.x < cam.w + margin && p.y > -margin && p.y < cam.h + margin;
}

// Screen rect for the shortcut sign, shared by the world renderer and the
// HUD (so the swap label can steer clear of it). The whole sign is clamped
// inside the frame and out of the HUD corners: the lantern and item panels
// bottom left, the minimap and speed panels bottom right.
export function shortcutSignRect(ctx, race, cam) {
  const s = race.track.shortcut;
  if (!s) return null;
  const a = toScreen(cam, s.ax, s.ay), b = toScreen(cam, s.bx, s.by);
  const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  if (!onScreen(cam, mid, 80)) return null;
  const fontSize = Math.max(13, 17 * cam.scale);
  ctx.font = `bold ${fontSize}px system-ui, sans-serif`;
  const w = ctx.measureText(s.label).width + 22, h = 32;
  let x = Math.max(w / 2 + 8, Math.min(cam.w - w / 2 - 8, mid.x));
  let y = Math.max(96, Math.min(cam.h - h / 2 - 10, mid.y));
  if (y + h / 2 > cam.h - 140) {
    // Bottom band: sit between the bottom-left and bottom-right panels,
    // or lift above them when the frame is too narrow for that gap.
    const lo = 508 + w / 2, hi = cam.w - 188 - w / 2;
    if (lo <= hi) x = Math.max(lo, Math.min(hi, x));
    else y = cam.h - 140 - h / 2;
  } else if (x + w / 2 > cam.w - 188 && y + h / 2 > cam.h - 306) {
    x = cam.w - 188 - w / 2; // clear of the minimap column
  }
  x = Math.max(w / 2 + 8, Math.min(cam.w - w / 2 - 8, x));
  return { x, y, w, h, label: s.label, fontSize };
}

function quad(ctx, a, b, c, d, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c.x, c.y); ctx.lineTo(d.x, d.y);
  ctx.closePath(); ctx.fill();
}

export function drawWorld(ctx, race, cam, time) {
  const { track } = race, def = track.def;
  const sky = ctx.createLinearGradient(0, 0, 0, cam.h);
  sky.addColorStop(0, def.sky); sky.addColorStop(0.45, def.waterDeep); sky.addColorStop(1, def.water);
  ctx.fillStyle = sky; ctx.fillRect(0, 0, cam.w, cam.h);
  // Moonlit wave flecks, screen space so the water always shimmers.
  ctx.strokeStyle = 'rgba(168,230,224,0.20)'; ctx.lineWidth = 2; ctx.lineCap = 'round';
  for (let i = 0; i < 70; i++) {
    const wx = ((i * 173.3 + time * 14) % (cam.w + 80)) - 40;
    const wy = (i * 97.7) % cam.h;
    const len = 14 + (i % 5) * 6;
    ctx.beginPath(); ctx.moveTo(wx, wy); ctx.lineTo(wx + len, wy); ctx.stroke();
  }
  // Floating lantern buoys.
  for (const buoy of track.buoys) {
    const p = toScreen(cam, buoy.x, buoy.y + Math.sin(time * 1.6 + buoy.phase) * 4);
    if (!onScreen(cam, p, 60)) continue;
    const r = buoy.r * cam.scale;
    const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 4);
    glow.addColorStop(0, buoy.hue + 'cc'); glow.addColorStop(1, buoy.hue + '00');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(p.x, p.y, r * 4, 0, 7); ctx.fill();
    ctx.fillStyle = buoy.hue; ctx.beginPath(); ctx.ellipse(p.x, p.y, r, r * 0.78, 0, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(60,30,10,0.55)'; ctx.fillRect(p.x - r * 0.4, p.y - r * 1.05, r * 0.8, r * 0.3);
    // Reflection streak under the buoy lantern.
    ctx.fillStyle = buoy.hue + '38';
    ctx.beginPath(); ctx.ellipse(p.x, p.y + r * 1.7, r * 0.55, r * 1.15, 0, 0, 7); ctx.fill();
  }

  // Festival scenery in the water: lantern strings, boats, stalls, islands.
  drawScenery(ctx, race, cam, time);

  const n = track.count, half = track.width / 2;
  // Shortcut planks under the main surface joins.
  if (track.shortcut) {
    const s = track.shortcut;
    const a = toScreen(cam, s.ax, s.ay), b = toScreen(cam, s.bx, s.by);
    if (onScreen(cam, a, 700) || onScreen(cam, b, 700)) {
      const ang = Math.atan2(b.y - a.y, b.x - a.x), px = -Math.sin(ang), py = Math.cos(ang);
      const hw = (s.width / 2) * cam.scale;
      quad(ctx,
        { x: a.x + px * hw, y: a.y + py * hw }, { x: b.x + px * hw, y: b.y + py * hw },
        { x: b.x - px * hw, y: b.y - py * hw }, { x: a.x - px * hw, y: a.y - py * hw }, '#7a5230');
      ctx.strokeStyle = 'rgba(255,241,214,0.75)'; ctx.lineWidth = 3; ctx.setLineDash([16, 14]);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); ctx.setLineDash([]);
      // The sign itself is drawn later, above the track ribbon, so the
      // ribbon can never cover its letters (see shortcutSignRect below).
    }
  }

  // Track ribbon: coral rim, cream kerb, slate pier surface, centre dashes.
  const layers = [
    { extra: 17, fill: def.edgeA }, { extra: 8, fill: def.edgeB }, { extra: 0, fill: def.surface },
  ];
  for (const layer of layers) {
    for (let i = 0; i < n; i++) {
      const a = track.samples[i], b = track.samples[(i + 1) % n];
      const hw = half + layer.extra;
      const p1 = toScreen(cam, a.x + a.nx * hw, a.y + a.ny * hw);
      const p2 = toScreen(cam, b.x + b.nx * hw, b.y + b.ny * hw);
      const p3 = toScreen(cam, b.x - b.nx * hw, b.y - b.ny * hw);
      const p4 = toScreen(cam, a.x - a.nx * hw, a.y - a.ny * hw);
      if (!onScreen(cam, p1) && !onScreen(cam, p2) && !onScreen(cam, p3) && !onScreen(cam, p4)) continue;
      // Alternating kerb blocks on the cream layer.
      const fill = layer.extra === 8 && Math.floor(i / 4) % 2 ? def.edgeA : layer.fill;
      quad(ctx, p1, p2, p3, p4, fill);
    }
  }
  // Pier plank seams and centre line.
  ctx.strokeStyle = 'rgba(255,241,214,0.16)'; ctx.lineWidth = Math.max(1.5, 2.4 * cam.scale);
  for (let i = 0; i < n; i += 6) {
    const a = track.samples[i];
    const p1 = toScreen(cam, a.x + a.nx * half, a.y + a.ny * half);
    const p2 = toScreen(cam, a.x - a.nx * half, a.y - a.ny * half);
    if (!onScreen(cam, p1) && !onScreen(cam, p2)) continue;
    ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255,241,214,0.65)';
  for (let i = 0; i < n; i += 8) {
    const a = track.samples[i], p = toScreen(cam, a.x, a.y);
    if (!onScreen(cam, p, 40)) continue;
    ctx.save(); ctx.translate(p.x, p.y);
    ctx.rotate(Math.atan2(a.ty, a.tx) - cam.heading);
    ctx.fillRect(-2.2 * cam.scale, -13 * cam.scale, 4.4 * cam.scale, 26 * cam.scale);
    ctx.restore();
  }

  // Start line chequers.
  const s0 = track.samples[0];
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 10; col++) {
      const lane = -half + (col + 0.5) * (track.width / 10);
      const along = (row - 0.5) * 15;
      const wx = s0.x + s0.nx * lane + s0.tx * along, wy = s0.y + s0.ny * lane + s0.ty * along;
      const p = toScreen(cam, wx, wy);
      if (!onScreen(cam, p, 60)) continue;
      ctx.save(); ctx.translate(p.x, p.y);
      ctx.rotate(Math.atan2(s0.ty, s0.tx) - cam.heading);
      ctx.fillStyle = (row + col) % 2 ? '#14141f' : '#fff6dd';
      const cell = (track.width / 10) * cam.scale;
      ctx.fillRect(-cell / 2, -8 * cam.scale, cell, 16 * cam.scale);
      ctx.restore();
    }
  }
  // Start gantry with hanging lanterns.
  drawGantry(ctx, cam, track, time);

  // Edge lanterns on posts.
  for (let i = 0; i < n; i += 14) {
    const a = track.samples[i], side = (i / 14) % 2 ? 1 : -1;
    const wx = a.x + a.nx * (half + 26) * side, wy = a.y + a.ny * (half + 26) * side;
    const p = toScreen(cam, wx, wy);
    if (!onScreen(cam, p, 70)) continue;
    const flicker = 0.85 + Math.sin(time * 7 + i) * 0.15;
    const r = 10 * cam.scale * flicker;
    const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 4.2);
    glow.addColorStop(0, 'rgba(255,200,87,0.75)'); glow.addColorStop(1, 'rgba(255,200,87,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(p.x, p.y, r * 4.2, 0, 7); ctx.fill();
    ctx.fillStyle = '#3a2a1a'; ctx.fillRect(p.x - 1.6, p.y, 3.2, 16 * cam.scale);
    ctx.fillStyle = '#ffd98a'; ctx.beginPath(); ctx.ellipse(p.x, p.y, r * 0.72, r * 0.92, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(160,80,20,0.7)'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.ellipse(p.x, p.y, r * 0.72, r * 0.92, 0, 0, 7); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(p.x - r * 0.72, p.y); ctx.lineTo(p.x + r * 0.72, p.y); ctx.stroke();
  }

  // Shortcut sign, above the ribbon and edge lanterns so nothing in the
  // world layer clips it. Karts and HUD still draw over it naturally.
  const sign = shortcutSignRect(ctx, race, cam);
  if (sign) {
    ctx.fillStyle = '#101a3a'; ctx.strokeStyle = '#ffc857'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect(sign.x - sign.w / 2, sign.y - sign.h / 2, sign.w, sign.h, 8);
    ctx.fill(); ctx.stroke();
    ctx.font = `bold ${sign.fontSize}px system-ui, sans-serif`;
    ctx.fillStyle = '#ffc857'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(sign.label, sign.x, sign.y + 1);
  }

  // Ink slicks.
  for (const ink of race.inks) {
    const p = toScreen(cam, ink.x, ink.y);
    if (!onScreen(cam, p, 80)) continue;
    const r = 34 * cam.scale;
    ctx.fillStyle = 'rgba(40,26,90,0.88)';
    ctx.beginPath(); ctx.ellipse(p.x, p.y, r, r * 0.72, 0.4, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(142,123,255,0.8)';
    ctx.beginPath(); ctx.ellipse(p.x - r * 0.3, p.y - r * 0.2, r * 0.4, r * 0.25, 0.4, 0, 7); ctx.fill();
  }

  // Item crates: glowing gift boxes with a question lantern.
  for (const crate of race.crates) {
    if (!crate.active) continue;
    const bob = Math.sin(time * 3 + crate.phase) * 5;
    const p = toScreen(cam, crate.x, crate.y);
    if (!onScreen(cam, p, 90)) continue;
    const s = 30 * cam.scale, y = p.y + bob * cam.scale;
    const glow = ctx.createRadialGradient(p.x, y, 0, p.x, y, s * 2.1);
    glow.addColorStop(0, 'rgba(255,200,87,0.65)'); glow.addColorStop(1, 'rgba(255,200,87,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(p.x, y, s * 2.1, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(10,16,40,0.35)';
    ctx.beginPath(); ctx.ellipse(p.x, p.y + s * 0.62, s * 0.62, s * 0.2, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff1d6'; ctx.strokeStyle = '#ff7a59'; ctx.lineWidth = Math.max(2, 3.4 * cam.scale);
    ctx.beginPath(); ctx.roundRect(p.x - s / 2, y - s / 2, s, s, s * 0.22); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ff7a59'; ctx.fillRect(p.x - s * 0.09, y - s / 2, s * 0.18, s);
    ctx.fillRect(p.x - s / 2, y - s * 0.09, s, s * 0.18);
    ctx.fillStyle = '#101a3a';
    ctx.font = `900 ${s * 0.72}px system-ui, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('?', p.x, y + s * 0.04);
  }

  // Particles.
  for (const part of race.particles) {
    const p = toScreen(cam, part.x, part.y);
    if (!onScreen(cam, p, 40)) continue;
    ctx.globalAlpha = Math.min(1, part.t * 2);
    ctx.fillStyle = part.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, part.r * cam.scale, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Rockets.
  for (const rocket of race.rockets) {
    const p = toScreen(cam, rocket.x, rocket.y);
    if (!onScreen(cam, p, 60)) continue;
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(rocket.heading - cam.heading);
    const s = cam.scale;
    ctx.fillStyle = '#ff6b9d';
    ctx.beginPath(); ctx.moveTo(0, -20 * s); ctx.lineTo(8 * s, 12 * s); ctx.lineTo(-8 * s, 12 * s); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff1d6'; ctx.beginPath(); ctx.arc(0, -4 * s, 5 * s, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffc857';
    ctx.beginPath(); ctx.moveTo(-6 * s, 12 * s); ctx.lineTo(0, 26 * s); ctx.lineTo(6 * s, 12 * s); ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  // Lantern swap arcs.
  if (race.swapFx) {
    const a = toScreen(cam, race.swapFx.ax, race.swapFx.ay);
    const b = toScreen(cam, race.swapFx.bx, race.swapFx.by);
    const alpha = Math.min(1, race.swapFx.t * 1.6);
    ctx.strokeStyle = `rgba(255,200,87,${alpha})`; ctx.lineWidth = 5; ctx.setLineDash([12, 9]);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.quadraticCurveTo((a.x + b.x) / 2, Math.min(a.y, b.y) - 90, b.x, b.y);
    ctx.stroke(); ctx.setLineDash([]);
    drawArrow(ctx, b, Math.atan2(b.y - a.y, b.x - a.x), '#ffc857', alpha);
    drawArrow(ctx, a, Math.atan2(a.y - b.y, a.x - b.x), '#fff1d6', alpha);
  }
  // Floaters.
  for (const f of race.floaters) {
    const p = toScreen(cam, f.x, f.y);
    ctx.globalAlpha = Math.min(1, f.t);
    ctx.font = `900 ${Math.max(17, 24 * cam.scale)}px system-ui, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 5; ctx.strokeStyle = '#101a3a';
    ctx.strokeText(f.text, p.x, p.y);
    ctx.fillStyle = f.color; ctx.fillText(f.text, p.x, p.y);
  }
  ctx.globalAlpha = 1;
}

export function drawArrow(ctx, p, angle, color, alpha = 1, size = 1) {
  ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(angle); ctx.scale(size, size); ctx.globalAlpha = alpha;
  ctx.fillStyle = color; ctx.strokeStyle = '#101a3a'; ctx.lineWidth = 2.4 / size; ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.moveTo(20, 0); ctx.lineTo(-8, -12); ctx.lineTo(-2, 0); ctx.lineTo(-8, 12);
  ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore(); ctx.globalAlpha = 1;
}

const LANTERN_HUES = ['#ffc857', '#ff8fab', '#7bf1d3', '#fff1d6', '#ff7a59'];

function glowDot(ctx, x, y, r, hue) {
  const glow = ctx.createRadialGradient(x, y, 0, x, y, r * 3.2);
  glow.addColorStop(0, hue + 'b8'); glow.addColorStop(1, hue + '00');
  ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(x, y, r * 3.2, 0, 7); ctx.fill();
  ctx.fillStyle = hue; ctx.beginPath(); ctx.ellipse(x, y, r * 0.74, r, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(90,40,10,0.65)'; ctx.lineWidth = 1.2; ctx.stroke();
}

// One coherent dusk festival theme in the water, drawn under the pier so
// the racing surface always wins any overlap.
function drawScenery(ctx, race, cam, time) {
  const s = cam.scale;
  for (const item of race.track.scenery || []) {
    const p = toScreen(cam, item.x, item.y + Math.sin(time * 1.3 + item.phase) * 3);
    if (!onScreen(cam, p, 210)) continue;
    const r = item.r * s;
    // Lantern light reflecting on the water below every piece.
    ctx.fillStyle = item.hue + '2e';
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.ellipse(p.x + i * r * 0.34, p.y + r * 0.78, r * 0.2, r * 0.42, 0, 0, 7);
      ctx.fill();
    }
    if (item.kind === 'string') {
      const dx = Math.cos(item.angle) * item.r, dy = Math.sin(item.angle) * item.r;
      const a = toScreen(cam, item.x - dx, item.y - dy);
      const b = toScreen(cam, item.x + dx, item.y + dy);
      const ctrl = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 + r * 0.46 };
      ctx.strokeStyle = '#4a3220'; ctx.lineWidth = Math.max(3, 5 * s); ctx.lineCap = 'round';
      for (const end of [a, b]) {
        ctx.beginPath(); ctx.moveTo(end.x, end.y + 14 * s); ctx.lineTo(end.x, end.y - 20 * s); ctx.stroke();
        ctx.fillStyle = '#6b4a2a';
        ctx.beginPath(); ctx.ellipse(end.x, end.y + 14 * s, 13 * s, 5 * s, 0, 0, 7); ctx.fill();
      }
      ctx.strokeStyle = 'rgba(255,241,214,0.55)'; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.moveTo(a.x, a.y - 18 * s);
      ctx.quadraticCurveTo(ctrl.x, ctrl.y - 18 * s, b.x, b.y - 18 * s); ctx.stroke();
      for (let i = 0; i < 7; i++) {
        const t = (i + 0.5) / 7, u = 1 - t;
        const x = u * u * a.x + 2 * u * t * ctrl.x + t * t * b.x;
        const y = u * u * (a.y - 18 * s) + 2 * u * t * (ctrl.y - 18 * s) + t * t * (b.y - 18 * s);
        ctx.strokeStyle = 'rgba(255,241,214,0.5)'; ctx.lineWidth = 1.3;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + 8 * s); ctx.stroke();
        glowDot(ctx, x, y + 16 * s, 9.5 * s, LANTERN_HUES[(i + Math.floor(item.phase)) % LANTERN_HUES.length]);
      }
      continue;
    }
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(item.angle - cam.heading - Math.PI / 2);
    if (item.kind === 'island') {
      ctx.fillStyle = '#d9b878';
      ctx.beginPath(); ctx.ellipse(0, 0, r, r * 0.64, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#1d6a58';
      ctx.beginPath(); ctx.ellipse(0, 0, r * 0.82, r * 0.5, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#2a8a6a';
      for (const [fx, fy, fr] of [[-0.42, -0.12, 0.3], [0.05, 0.16, 0.38], [0.45, -0.14, 0.28], [-0.08, -0.24, 0.26]]) {
        ctx.beginPath(); ctx.arc(fx * r, fy * r, fr * r, 0, 7); ctx.fill();
      }
      ctx.fillStyle = '#8a94a6';
      for (const [fx, fy] of [[-0.85, 0.3], [0.8, 0.34], [0.25, -0.52]]) {
        ctx.beginPath(); ctx.arc(fx * r, fy * r, r * 0.13, 0, 7); ctx.fill();
      }
      glowDot(ctx, -r * 0.3, r * 0.28, 8 * s, item.hue);
      glowDot(ctx, r * 0.38, r * 0.22, 8 * s, item.hue2);
    } else if (item.kind === 'boat') {
      // Wake.
      ctx.strokeStyle = 'rgba(168,230,224,0.35)'; ctx.lineWidth = 2.4 * s;
      ctx.beginPath(); ctx.moveTo(-r * 0.95, 0); ctx.lineTo(-r * 1.55, -r * 0.34); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-r * 0.95, 0); ctx.lineTo(-r * 1.55, r * 0.34); ctx.stroke();
      ctx.fillStyle = '#7a4a2a'; ctx.strokeStyle = '#3a2412'; ctx.lineWidth = 2.4 * s;
      ctx.beginPath();
      ctx.moveTo(r, 0); ctx.quadraticCurveTo(r * 0.45, -r * 0.42, -r * 0.7, -r * 0.36);
      ctx.lineTo(-r * 0.95, 0); ctx.lineTo(-r * 0.7, r * 0.36);
      ctx.quadraticCurveTo(r * 0.45, r * 0.42, r, 0);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#a8763e';
      ctx.beginPath(); ctx.ellipse(-r * 0.05, 0, r * 0.72, r * 0.27, 0, 0, 7); ctx.fill();
      // Striped canopy and cabin.
      for (let i = 0; i < 5; i++) {
        ctx.fillStyle = i % 2 ? '#fff1d6' : item.hue;
        ctx.fillRect(-r * 0.42 + i * r * 0.17, -r * 0.24, r * 0.17, r * 0.48);
      }
      ctx.strokeStyle = 'rgba(58,36,18,0.8)'; ctx.lineWidth = 1.6 * s;
      ctx.strokeRect(-r * 0.42, -r * 0.24, r * 0.85, r * 0.48);
      ctx.fillStyle = '#5a3a22'; ctx.beginPath(); ctx.arc(r * 0.62, 0, r * 0.09, 0, 7); ctx.fill();
      glowDot(ctx, r * 0.88, 0, 8.5 * s, item.hue2);
      glowDot(ctx, -r * 0.82, 0, 7.5 * s, item.hue);
    } else {
      // Festival stall on a floating dock.
      ctx.fillStyle = '#6b4a2a'; ctx.strokeStyle = '#3a2412'; ctx.lineWidth = 2.2 * s;
      ctx.beginPath(); ctx.roundRect(-r * 0.92, -r * 0.58, r * 1.84, r * 1.16, r * 0.12); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,241,214,0.28)'; ctx.lineWidth = 1.6 * s;
      for (let i = -3; i <= 3; i++) {
        ctx.beginPath(); ctx.moveTo(i * r * 0.26, -r * 0.56); ctx.lineTo(i * r * 0.26, r * 0.56); ctx.stroke();
      }
      // Striped awning.
      for (let i = 0; i < 6; i++) {
        ctx.fillStyle = i % 2 ? '#fff1d6' : item.hue;
        ctx.fillRect(-r * 0.72 + i * r * 0.24, -r * 0.44, r * 0.24, r * 0.62);
      }
      ctx.strokeStyle = 'rgba(58,36,18,0.85)'; ctx.lineWidth = 1.8 * s;
      ctx.strokeRect(-r * 0.72, -r * 0.44, r * 1.44, r * 0.62);
      // Counter goods and crates.
      ctx.fillStyle = '#4a3220'; ctx.fillRect(-r * 0.72, r * 0.2, r * 1.44, r * 0.16);
      for (let i = 0; i < 5; i++) {
        ctx.fillStyle = LANTERN_HUES[(i + 2) % LANTERN_HUES.length];
        ctx.beginPath(); ctx.arc(-r * 0.52 + i * r * 0.26, r * 0.28, r * 0.085, 0, 7); ctx.fill();
      }
      ctx.fillStyle = '#a8763e';
      ctx.fillRect(-r * 0.88, r * 0.3, r * 0.3, r * 0.26);
      ctx.fillRect(r * 0.58, r * 0.3, r * 0.3, r * 0.26);
      glowDot(ctx, -r * 0.8, -r * 0.52, 8 * s, item.hue2);
      glowDot(ctx, r * 0.8, -r * 0.52, 8 * s, item.hue);
    }
    ctx.restore();
  }
}

function drawGantry(ctx, cam, track, time) {
  const s0 = track.samples[0], half = track.width / 2;
  const left = toScreen(cam, s0.x + s0.nx * (half + 24), s0.y + s0.ny * (half + 24));
  const right = toScreen(cam, s0.x - s0.nx * (half + 24), s0.y - s0.ny * (half + 24));
  if (!onScreen(cam, left, 300) && !onScreen(cam, right, 300)) return;
  ctx.strokeStyle = '#5a3a22'; ctx.lineWidth = Math.max(5, 9 * cam.scale); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(left.x, left.y + 26 * cam.scale); ctx.lineTo(left.x, left.y - 66 * cam.scale); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(right.x, right.y + 26 * cam.scale); ctx.lineTo(right.x, right.y - 66 * cam.scale); ctx.stroke();
  const topL = { x: left.x, y: left.y - 66 * cam.scale }, topR = { x: right.x, y: right.y - 66 * cam.scale };
  ctx.strokeStyle = '#7a5230'; ctx.lineWidth = Math.max(4, 7 * cam.scale);
  ctx.beginPath(); ctx.moveTo(topL.x, topL.y); ctx.lineTo(topR.x, topR.y); ctx.stroke();
  for (let i = 0; i <= 8; i++) {
    const t = i / 8;
    const x = topL.x + (topR.x - topL.x) * t;
    const y = topL.y + (topR.y - topL.y) * t + Math.sin(t * Math.PI) * 14 * cam.scale + 12 * cam.scale;
    const colors = ['#ffc857', '#ff8fab', '#7bf1d3', '#fff1d6'];
    const r = 9 * cam.scale * (0.9 + Math.sin(time * 5 + i * 1.3) * 0.1);
    ctx.strokeStyle = 'rgba(255,241,214,0.6)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(x, y - 12 * cam.scale); ctx.lineTo(x, y - r); ctx.stroke();
    ctx.fillStyle = colors[i % colors.length];
    ctx.beginPath(); ctx.ellipse(x, y, r * 0.75, r, 0, 0, 7); ctx.fill();
  }
  const mid = { x: (topL.x + topR.x) / 2, y: (topL.y + topR.y) / 2 - 4 };
  ctx.font = `900 ${Math.max(14, 21 * cam.scale)}px system-ui, sans-serif`;
  const label = track.def.name.toUpperCase();
  const tw = ctx.measureText(label).width + 28;
  ctx.fillStyle = '#101a3a'; ctx.strokeStyle = '#ffc857'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.roundRect(mid.x - tw / 2, mid.y - 17 * cam.scale, tw, 34 * cam.scale, 9); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#ffc857'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(label, mid.x, mid.y + 1);
}
