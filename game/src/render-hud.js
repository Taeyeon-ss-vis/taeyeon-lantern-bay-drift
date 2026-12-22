// HUD, menus, countdown, results. Everything drawn on canvas so staged
// screenshot scenes show the real interface.
import { ITEMS } from './items-and-lanterns.js';
import { TOTAL_LAPS, standings, formatTime, rivalAhead } from './race-state.js';
import { toScreen, drawArrow, shortcutSignRect } from './render-track.js';
import { drawYouMarker } from './render-karts.js';

const INK = '#101a3a', CREAM = '#fff6dd', GOLD = '#ffc857', CORAL = '#ff7a59', TEAL = '#7bf1d3';

function panel(ctx, x, y, w, h, fill = 'rgba(13,20,48,0.78)', stroke = 'rgba(255,200,87,0.55)') {
  ctx.fillStyle = fill; ctx.strokeStyle = stroke; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 14); ctx.fill(); ctx.stroke();
}
function text(ctx, str, x, y, size, color = CREAM, align = 'left', weight = 800) {
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}
export function ordinal(n) { return n + (['th', 'st', 'nd', 'rd'][((n % 100) > 10 && (n % 100) < 14) ? 0 : Math.min(n % 10, 4)] || 'th'); }

export function drawItemIcon(ctx, id, x, y, size) {
  const item = ITEMS[id];
  ctx.save(); ctx.translate(x, y);
  const s = size / 40;
  ctx.scale(s, s);
  ctx.lineWidth = 3; ctx.strokeStyle = INK;
  if (id === 'lantern') {
    const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, 24);
    glow.addColorStop(0, 'rgba(255,200,87,0.85)'); glow.addColorStop(1, 'rgba(255,200,87,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(0, 0, 24, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffd98a'; ctx.beginPath(); ctx.ellipse(0, 0, 12, 15, 0, 0, 7); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#a05014'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-12, 0); ctx.lineTo(12, 0); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(0, 0, 6, 15, 0, 0, 7); ctx.stroke();
    ctx.fillStyle = '#a05014'; ctx.fillRect(-6, -19, 12, 5); ctx.fillRect(-6, 14, 12, 5);
  } else if (id === 'boost') {
    ctx.fillStyle = item.color;
    ctx.beginPath(); ctx.moveTo(0, -18); ctx.quadraticCurveTo(13, -4, 9, 8);
    ctx.quadraticCurveTo(6, 18, 0, 18); ctx.quadraticCurveTo(-10, 16, -9, 4);
    ctx.quadraticCurveTo(-8, -6, 0, -18); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffe9a8'; ctx.beginPath(); ctx.ellipse(0, 8, 5, 8, 0, 0, 7); ctx.fill();
  } else if (id === 'shield') {
    ctx.fillStyle = 'rgba(123,241,211,0.35)'; ctx.strokeStyle = TEAL; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.arc(0, 0, 16, 0, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath(); ctx.ellipse(-6, -8, 6, 3.4, -0.6, 0, 7); ctx.fill();
  } else if (id === 'ink') {
    ctx.fillStyle = '#2a1a5e';
    ctx.beginPath(); ctx.ellipse(0, 4, 17, 11, 0.3, 0, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = item.color; ctx.beginPath(); ctx.ellipse(-5, 0, 7, 4.4, 0.3, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(11, -9, 4, 0, 7); ctx.fill();
  } else if (id === 'rocket') {
    ctx.fillStyle = item.color;
    ctx.beginPath(); ctx.moveTo(0, -19); ctx.lineTo(9, 10); ctx.lineTo(-9, 10); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = CREAM; ctx.beginPath(); ctx.arc(0, -3, 5, 0, 7); ctx.fill();
    ctx.fillStyle = GOLD;
    ctx.beginPath(); ctx.moveTo(-6, 11); ctx.lineTo(0, 20); ctx.lineTo(6, 11); ctx.closePath(); ctx.fill();
  } else if (id === 'magnet') {
    ctx.strokeStyle = item.color; ctx.lineWidth = 9; ctx.lineCap = 'butt';
    ctx.beginPath(); ctx.arc(0, -2, 11, Math.PI, 0); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-11, -2); ctx.lineTo(-11, 12); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(11, -2); ctx.lineTo(11, 12); ctx.stroke();
    ctx.fillStyle = CREAM; ctx.fillRect(-15.5, 10, 9, 7); ctx.fillRect(6.5, 10, 9, 7);
  }
  ctx.restore();
}

export function drawHud(ctx, race, cam, time, muted) {
  const w = cam.w, h = cam.h, player = race.karts[0];
  const u = Math.max(0.72, Math.min(1.15, w / 1280));
  // Position and lap, top left.
  panel(ctx, 16 * u, 14 * u, 196 * u, 104 * u);
  text(ctx, ordinal(player.position), 34 * u, 52 * u, 52 * u, GOLD, 'left', 900);
  text(ctx, `of ${race.karts.length}`, 118 * u, 64 * u, 19 * u, CREAM);
  text(ctx, `LAP ${player.lap}/${TOTAL_LAPS}`, 34 * u, 96 * u, 23 * u, CREAM, 'left', 900);
  text(ctx, formatTime(race.time), 132 * u, 96 * u, 19 * u, TEAL);
  // Game title and track name top centre, with the event banner slot
  // directly underneath (see the message banner at the end of drawHud).
  const title = 'LANTERN BAY DRIFT';
  ctx.font = `900 ${25 * u}px system-ui, sans-serif`;
  const tw = Math.max(ctx.measureText(title).width, 250 * u) + 48 * u;
  panel(ctx, w / 2 - tw / 2, 12 * u, tw, 58 * u, 'rgba(13,20,48,0.68)');
  text(ctx, title, w / 2, 33 * u, 25 * u, GOLD, 'center', 900);
  text(ctx, race.trackDef.name.toUpperCase(), w / 2, 57 * u, 14.5 * u, TEAL, 'center', 900);
  if (muted) text(ctx, 'MUTED (M)', w / 2, 84 * u, 14 * u, CORAL, 'center');

  // Standings, top right.
  const rows = standings(race);
  panel(ctx, w - 196 * u, 14 * u, 180 * u, (30 + rows.length * 21) * u);
  text(ctx, 'STANDINGS', w - 180 * u, 32 * u, 15 * u, GOLD, 'left', 900);
  rows.forEach((kart, i) => {
    const y = (56 + i * 21) * u;
    if (kart.id === 0) { ctx.fillStyle = 'rgba(255,200,87,0.22)'; ctx.fillRect(w - 190 * u, y - 10 * u, 168 * u, 20 * u); }
    ctx.fillStyle = kart.color; ctx.beginPath(); ctx.arc(w - 176 * u, y, 6 * u, 0, 7); ctx.fill();
    text(ctx, `${i + 1}. ${kart.name}`, w - 164 * u, y, 16 * u, kart.id === 0 ? GOLD : CREAM, 'left', kart.id === 0 ? 900 : 700);
    if (kart.lantern >= 100) drawItemIcon(ctx, 'lantern', w - 38 * u, y, 20 * u);
  });

  // Lantern charge and item slots, bottom left. This is the headline mechanic.
  const slotY = h - 128 * u;
  panel(ctx, 16 * u, slotY, 318 * u, 112 * u);
  drawItemIcon(ctx, 'lantern', 58 * u, slotY + 42 * u, 58 * u);
  text(ctx, 'LANTERN SWAP', 96 * u, slotY + 26 * u, 19 * u, GOLD, 'left', 900);
  const chargeW = 196 * u;
  ctx.fillStyle = 'rgba(255,246,221,0.18)';
  ctx.beginPath(); ctx.roundRect(96 * u, slotY + 42 * u, chargeW, 16 * u, 8 * u); ctx.fill();
  const grad = ctx.createLinearGradient(96 * u, 0, 96 * u + chargeW, 0);
  grad.addColorStop(0, CORAL); grad.addColorStop(1, GOLD);
  ctx.fillStyle = grad;
  if (player.lantern > 1) {
    ctx.beginPath(); ctx.roundRect(96 * u, slotY + 42 * u, chargeW * player.lantern / 100, 16 * u, 8 * u); ctx.fill();
  }
  const ahead = rivalAhead(race, player);
  const lanternHint = player.lantern >= 100
    ? (ahead ? `F / CLICK: swap with ${ahead.name}!` : 'Lit! No rival ahead yet')
    : 'Drift corners to light it';
  text(ctx, lanternHint, 96 * u, slotY + 76 * u, 16.5 * u, player.lantern >= 100 ? GOLD : CREAM, 'left', 800);
  // Item slot inside same panel, right side.
  const itemX = 16 * u + 318 * u + 12 * u;
  panel(ctx, itemX, slotY, 150 * u, 112 * u);
  if (player.item) {
    drawItemIcon(ctx, player.item, itemX + 40 * u, slotY + 42 * u, 56 * u);
    text(ctx, ITEMS[player.item].name.replace(' ', '\n'), itemX + 78 * u, slotY + 42 * u, 16 * u, CREAM, 'left', 900);
    text(ctx, 'E: use item', itemX + 75 * u, slotY + 86 * u, 15 * u, TEAL, 'center');
  } else {
    text(ctx, '?', itemX + 40 * u, slotY + 42 * u, 44 * u, 'rgba(255,246,221,0.4)', 'center', 900);
    text(ctx, 'No item', itemX + 92 * u, slotY + 34 * u, 16 * u, CREAM, 'left', 800);
    text(ctx, 'Hit a crate', itemX + 92 * u, slotY + 56 * u, 14 * u, TEAL, 'left');
    text(ctx, 'E: use item', itemX + 75 * u, slotY + 86 * u, 15 * u, 'rgba(255,246,221,0.55)', 'center');
  }
  // Drift tier readout above the slots.
  if (player.drifting) {
    const label = player.driftTier === 2 ? 'DRIFT TIER 2: RELEASE FOR BIG BOOST' :
      player.driftTier === 1 ? 'DRIFT TIER 1: RELEASE FOR BOOST' : 'DRIFTING... CHARGING LANTERN';
    ctx.font = `900 ${19 * u}px system-ui, sans-serif`;
    const dw = ctx.measureText(label).width + 36 * u;
    panel(ctx, 16 * u, slotY - 52 * u, dw, 40 * u, 'rgba(13,20,48,0.72)',
      player.driftTier === 2 ? GOLD : player.driftTier === 1 ? '#4cc9f0' : 'rgba(255,246,221,0.4)');
    text(ctx, label, 16 * u + dw / 2, slotY - 31 * u, 19 * u,
      player.driftTier === 2 ? GOLD : player.driftTier === 1 ? '#4cc9f0' : CREAM, 'center', 900);
  }

  // Speed, bottom right.
  const kmh = Math.round(Math.abs(player.speed) * 0.42);
  panel(ctx, w - 176 * u, h - 112 * u, 160 * u, 96 * u);
  text(ctx, String(kmh), w - 96 * u, h - 74 * u, 46 * u, player.boost > 0 ? GOLD : CREAM, 'center', 900);
  text(ctx, 'km/h', w - 96 * u, h - 38 * u, 16 * u, TEAL, 'center');
  if (player.offTrack) text(ctx, 'OFF TRACK!', w - 96 * u, h - 128 * u, 18 * u, CORAL, 'center', 900);
  if (player.shield > 0) text(ctx, 'SHIELD UP', w - 96 * u, h - 128 * u, 17 * u, TEAL, 'center', 900);

  drawMinimap(ctx, race, w - 176 * u, h - 292 * u, 160 * u, 164 * u);

  // Swap target arrows: big, unmistakable, drawn over the karts. A thick
  // gold arrow runs from the player to the rival ahead and a cream arrow
  // runs back, so the exchange reads at thumbnail size.
  if (player.lantern >= 100 && ahead && race.state === 'racing') {
    const a = toScreen(cam, player.x, player.y);
    const b = toScreen(cam, ahead.x, ahead.y);
    if (b.x > -60 && b.x < w + 60 && b.y > -60 && b.y < h + 60) {
      const pulse = 0.8 + Math.sin(time * 7) * 0.2;
      // Pulsing rings on both karts in the swap.
      for (const [p, color] of [[a, GOLD], [b, CORAL]]) {
        ctx.strokeStyle = color; ctx.globalAlpha = pulse; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.arc(p.x, p.y, 52 + Math.sin(time * 7) * 5, 0, 7); ctx.stroke();
        ctx.globalAlpha = 1;
      }
      const dx = b.x - a.x, dy = b.y - a.y;
      const dist = Math.hypot(dx, dy) || 1;
      const ux = dx / dist, uy = dy / dist;
      const px = -uy, py = ux; // perpendicular, offsets the two arrows
      const lift = Math.min(58, 30 + dist * 0.13);
      const arc = (from, to, off, color, width, dash) => {
        const start = { x: from.x + px * off, y: from.y - 34 + py * off };
        const end = { x: to.x + px * off, y: to.y - 34 + py * off };
        const ctrl = { x: (start.x + end.x) / 2, y: Math.min(start.y, end.y) - lift };
        ctx.lineCap = 'round';
        for (const [style, wdt] of [[INK, width + 7], [color, width]]) {
          ctx.strokeStyle = style; ctx.globalAlpha = style === INK ? 0.85 : pulse;
          ctx.lineWidth = wdt; ctx.setLineDash(dash);
          ctx.beginPath(); ctx.moveTo(start.x, start.y);
          ctx.quadraticCurveTo(ctrl.x, ctrl.y, end.x, end.y);
          ctx.stroke();
        }
        ctx.setLineDash([]); ctx.globalAlpha = 1;
        const ang = Math.atan2(end.y - ctrl.y, end.x - ctrl.x);
        drawArrow(ctx, { x: end.x - Math.cos(ang) * 6, y: end.y - Math.sin(ang) * 6 }, ang, color, pulse, 2.3);
        return ctrl;
      };
      const ctrl = arc(a, b, 17, GOLD, 9, [22, 13]);
      arc(b, a, -17, '#fff1d6', 6.5, [16, 12]);
      // Label sits beside the arc midpoint, clamped clear of the title
      // panel and banner slot above and the standings and minimap right.
      const label = `SWAP WITH ${ahead.name.toUpperCase()}`;
      ctx.font = `900 ${20 * u}px system-ui, sans-serif`;
      const lw = ctx.measureText(label).width + 84;
      const midY = (a.y + b.y) / 2;
      const lx = Math.max(lw / 2 + 10, Math.min(w - lw / 2 - 204 * u, ctrl.x + 158));
      let ly = Math.max(158 * u, Math.min(h - 176 * u, midY - 86));
      // Never sit on the shortcut sign: drop below it, or rise above it
      // when there is no room below, so both labels stay fully readable.
      const sign = shortcutSignRect(ctx, race, cam);
      if (sign &&
          lx - lw / 2 < sign.x + sign.w / 2 && lx + lw / 2 > sign.x - sign.w / 2 &&
          ly - 20 < sign.y + sign.h / 2 && ly + 22 > sign.y - sign.h / 2) {
        const below = sign.y + sign.h / 2 + 29;
        ly = below <= h - 176 * u ? below : Math.max(158 * u, sign.y - sign.h / 2 - 30);
      }
      panel(ctx, lx - lw / 2, ly - 20, lw, 42, 'rgba(13,20,48,0.88)', GOLD);
      drawItemIcon(ctx, 'lantern', lx - lw / 2 + 30, ly + 1, 44);
      text(ctx, label, lx + 24, ly + 1, 20 * u, GOLD, 'center', 900);
    }
  }

  // YOU marker redrawn last over the karts, so the swap return arrowhead
  // can never cover it. Same pill the kart layer draws.
  const playerScreen = toScreen(cam, player.x, player.y);
  drawYouMarker(ctx, playerScreen.x, playerScreen.y, cam.scale, time);

  // Event banner slot: clear top-centre strip under the title panel, so
  // LANTERN LIT, FINAL LAP and friends never sit on a kart or a label.
  if (race.messageTime > 0 && race.message) {
    ctx.globalAlpha = Math.min(1, race.messageTime * 2);
    ctx.font = `900 ${34 * u}px system-ui, sans-serif`;
    const bw = ctx.measureText(race.message).width + 48 * u;
    panel(ctx, w / 2 - bw / 2, 79 * u, bw, 50 * u, 'rgba(13,20,48,0.85)', GOLD);
    text(ctx, race.message, w / 2, 105 * u, 34 * u, GOLD, 'center', 900);
    ctx.globalAlpha = 1;
  }
}

function drawMinimap(ctx, race, x, y, w, h) {
  panel(ctx, x, y, w, h, 'rgba(13,20,48,0.66)');
  const samples = race.track.samples;
  let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
  for (const s of samples) { minX = Math.min(minX, s.x); maxX = Math.max(maxX, s.x); minY = Math.min(minY, s.y); maxY = Math.max(maxY, s.y); }
  const scale = Math.min((w - 22) / (maxX - minX), (h - 22) / (maxY - minY));
  const ox = x + w / 2 - (minX + maxX) / 2 * scale, oy = y + h / 2 - (minY + maxY) / 2 * scale;
  ctx.strokeStyle = 'rgba(255,246,221,0.85)'; ctx.lineWidth = 5; ctx.lineJoin = 'round';
  ctx.beginPath();
  samples.forEach((s, i) => {
    const px = ox + s.x * scale, py = oy + s.y * scale;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  });
  ctx.closePath(); ctx.stroke();
  ctx.strokeStyle = race.trackDef.edgeA; ctx.lineWidth = 2; ctx.stroke();
  for (const kart of race.karts) {
    const px = ox + kart.x * scale, py = oy + kart.y * scale;
    ctx.fillStyle = kart.color; ctx.strokeStyle = INK; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.arc(px, py, kart.id === 0 ? 5.4 : 3.8, 0, 7); ctx.fill(); ctx.stroke();
  }
}

export function drawCountdown(ctx, race, w, h) {
  const n = Math.ceil(race.countdown);
  const label = race.countdown > 0.35 ? String(Math.min(3, n)) : 'GO!';
  const frac = race.countdown - Math.floor(race.countdown);
  const scale = 1 + (1 - frac) * 0.12;
  // Offset left of the grid so the number never covers a kart or its label.
  const cx = w * 0.27, cy = h * 0.36;
  ctx.fillStyle = 'rgba(13,20,48,0.72)'; ctx.strokeStyle = GOLD; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(cx, cy, 86, 0, 7); ctx.fill(); ctx.stroke();
  ctx.save(); ctx.translate(cx, cy); ctx.scale(scale, scale);
  ctx.font = '900 104px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.lineWidth = 13; ctx.strokeStyle = INK; ctx.strokeText(label, 0, 0);
  ctx.fillStyle = label === 'GO!' ? TEAL : GOLD; ctx.fillText(label, 0, 0);
  ctx.restore();
  text(ctx, 'GET READY', cx, cy + 112, 19, CREAM, 'center', 900);
  // Instruction banner in the free bottom-centre strip, shifted right and
  // narrowed so its left edge clears the item panel (which ends near
  // x 496 at 1280 wide, its "Hit a crate" text included) and its right
  // edge clears the speed panel.
  const bannerW = 520, bannerCx = w / 2 + 196;
  panel(ctx, bannerCx - bannerW / 2, h - 80, bannerW, 64, 'rgba(13,20,48,0.85)', GOLD);
  text(ctx, 'Drift to light your lantern,', bannerCx, h - 64, 20, CREAM, 'center', 800);
  text(ctx, 'then swap with the rival ahead', bannerCx, h - 36, 20, GOLD, 'center', 900);
}

export function drawPause(ctx, w, h) {
  ctx.fillStyle = 'rgba(8,12,34,0.62)'; ctx.fillRect(0, 0, w, h);
  panel(ctx, w / 2 - 260, h / 2 - 170, 520, 340);
  text(ctx, 'PAUSED', w / 2, h / 2 - 118, 46, GOLD, 'center', 900);
  const lines = [
    'Arrows / WASD: steer, accelerate, brake',
    'Shift / Space: drift (release for boost)',
    'E: use item      F / Click: lantern swap',
    'P: pause    R: restart    M: mute',
    '',
    'Press P to keep racing',
  ];
  lines.forEach((line, i) => text(ctx, line, w / 2, h / 2 - 58 + i * 34, 20, CREAM, 'center', 700));
}

// A small top-down kart with its driver, for the results podium. Same
// shapes and colours as the karts on track, nose pointing up.
function drawMiniKart(ctx, kart, x, y, scale = 1) {
  ctx.save(); ctx.translate(x, y); ctx.scale(scale, scale);
  ctx.fillStyle = 'rgba(5,10,30,0.35)';
  ctx.beginPath(); ctx.ellipse(3, 12, 29, 14, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#171724';
  for (const [wx, wy] of [[-24, -19], [24, -19], [-25, 17], [25, 17]]) {
    ctx.beginPath(); ctx.roundRect(wx - 6, wy - 11, 12, 22, 5); ctx.fill();
    ctx.fillStyle = '#3c3c50'; ctx.beginPath(); ctx.roundRect(wx - 3, wy - 7, 6, 14, 3); ctx.fill();
    ctx.fillStyle = '#171724';
  }
  ctx.lineWidth = 3; ctx.strokeStyle = '#14141f'; ctx.fillStyle = kart.color;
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
  // Driver: shoulders, arms to the wheel, head with hair and helmet band.
  ctx.beginPath(); ctx.ellipse(0, 10, 15, 11, 0, 0, 7); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = kart.skin; ctx.lineWidth = 6; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-11, 8); ctx.lineTo(-7, -4); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(11, 8); ctx.lineTo(7, -4); ctx.stroke();
  ctx.strokeStyle = '#14141f'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(0, -5, 7.5, 0, 7); ctx.stroke();
  ctx.fillStyle = kart.skin;
  ctx.beginPath(); ctx.arc(0, 2, 11, 0, 7); ctx.fill();
  ctx.lineWidth = 2.6; ctx.stroke();
  ctx.fillStyle = kart.hair;
  ctx.beginPath(); ctx.arc(0, 0, 11, Math.PI * 1.02, Math.PI * 1.98); ctx.quadraticCurveTo(0, -5, -11, 0); ctx.fill();
  ctx.fillStyle = kart.color;
  ctx.beginPath(); ctx.arc(0, -1, 11.4, Math.PI * 1.08, Math.PI * 1.92); ctx.lineTo(0, -1); ctx.fill();
  // Lit paper lantern on its pole behind the seat.
  const glow = ctx.createRadialGradient(23, 2, 0, 23, 2, 28);
  glow.addColorStop(0, 'rgba(255,200,87,0.7)'); glow.addColorStop(1, 'rgba(255,200,87,0)');
  ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(23, 2, 28, 0, 7); ctx.fill();
  ctx.strokeStyle = '#5a3a22'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(14, 26); ctx.lineTo(21, 8); ctx.stroke();
  ctx.fillStyle = '#ffd98a'; ctx.strokeStyle = '#a05014'; ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.ellipse(23, 2, 8, 10.5, 0, 0, 7); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(15, 2); ctx.lineTo(31, 2); ctx.stroke();
  ctx.fillStyle = '#a05014'; ctx.fillRect(19, -10, 8, 3); ctx.fillRect(19, 11, 8, 3);
  ctx.restore();
}

export function drawResults(ctx, race, w, h) {
  ctx.fillStyle = 'rgba(8,12,34,0.55)'; ctx.fillRect(0, 0, w, h);
  const player = race.karts[0];
  const rows = standings(race);
  const pw = Math.min(760, w - 40), ph = Math.min(620, h - 36);
  const x = w / 2 - pw / 2, y = h / 2 - ph / 2;
  panel(ctx, x, y, pw, ph, 'rgba(13,20,48,0.92)', GOLD);
  text(ctx, `YOU FINISHED ${ordinal(player.position).toUpperCase()}`, w / 2, y + 44, 40, GOLD, 'center', 900);
  text(ctx, `${race.trackDef.name} - ${TOTAL_LAPS} laps - best lap ${formatTime(player.bestLap)}`, w / 2, y + 82, 19, TEAL, 'center');
  // Podium for the top three, each with their mini kart and driver on top.
  // Blocks are tall enough that the name line at the top and the big
  // number at the bottom never touch, even on the shortest third step.
  const podium = [rows[1], rows[0], rows[2]];
  const heights = [76, 104, 68];
  podium.forEach((kart, i) => {
    if (!kart) return;
    const px = w / 2 + (i - 1) * 158, base = y + 268;
    ctx.fillStyle = ['#c0c8d8', GOLD, '#e09a5a'][i];
    ctx.strokeStyle = INK; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect(px - 62, base - heights[i], 124, heights[i], 6); ctx.fill(); ctx.stroke();
    text(ctx, kart.name, px, base - heights[i] + 16, 17, INK, 'center', 900);
    text(ctx, String([2, 1, 3][i]), px, base - 22, 30, INK, 'center', 900);
    drawMiniKart(ctx, kart, px, base - heights[i] - 32, i === 1 ? 1.0 : 0.88);
  });
  // Full table with times and player lap splits.
  rows.forEach((kart, i) => {
    const ry = y + 286 + i * 25;
    if (ry > y + ph - 58) return;
    if (kart.id === 0) { ctx.fillStyle = 'rgba(255,200,87,0.2)'; ctx.fillRect(x + 22, ry - 12, pw - 44, 24); }
    ctx.fillStyle = kart.color; ctx.beginPath(); ctx.arc(x + 48, ry, 7, 0, 7); ctx.fill();
    text(ctx, `${i + 1}. ${kart.name}`, x + 66, ry, 18, kart.id === 0 ? GOLD : CREAM, 'left', kart.id === 0 ? 900 : 700);
    const detail = kart.finished ? formatTime(kart.finishTime) :
      kart.id === 0 ? `laps ${kart.lapTimes.map(formatTime).join('  ')}` : 'still racing';
    text(ctx, detail, x + pw - 40, ry, 17, TEAL, 'right');
  });
  text(ctx, 'Enter / R: race again      Esc: track select', w / 2, y + ph - 28, 18, CREAM, 'center', 800);
}
