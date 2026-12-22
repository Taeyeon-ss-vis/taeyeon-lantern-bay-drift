// Deterministic staged scenes for screenshots, rendered by the real engine.
// ?shot=cover|grid|items|finish freezes the simulation in a composed moment.
import { pointAt } from './track-layouts.js';

function place(race, kart, indexFloat, laneFrac, lap = 2, speed = 360) {
  const p = pointAt(race.track, indexFloat, laneFrac * race.track.width * 0.5);
  kart.x = p.x; kart.y = p.y;
  kart.heading = Math.atan2(p.ty, p.tx);
  kart.vx = p.tx * speed; kart.vy = p.ty * speed; kart.speed = speed;
  kart.idx = ((Math.round(indexFloat) % race.track.count) + race.track.count) % race.track.count;
  kart.progress = (lap - 1) * race.track.count + indexFloat;
  kart.lap = lap;
  return kart;
}
function refreshPositions(race) {
  [...race.karts].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.progress - a.progress;
  }).forEach((k, i) => { k.position = i + 1; });
}
function sparks(race, kart, color, count) {
  for (let i = 0; i < count; i++) {
    race.particles.push({
      x: kart.x - Math.cos(kart.heading) * 24 + race.rng.range(-26, 26),
      y: kart.y - Math.sin(kart.heading) * 24 + race.rng.range(-26, 26),
      vx: 0, vy: 0, t: 0.9, color, r: race.rng.range(3, 6),
    });
  }
}

export function stageShot(race, shot) {
  const k = race.karts, player = k[0];
  race.particles = []; race.floaters = []; race.rockets = []; race.inks = [];
  if (shot === 'grid') {
    race.state = 'countdown'; race.countdown = 2.6; race.time = 0;
    player.lantern = 0;
    refreshPositions(race);
    return { zoom: 0.74, frozen: true };
  }
  race.state = 'racing';
  if (shot === 'cover') {
    race.time = 74.3;
    // Spread field, staged by screen position at this zoom: three leaders
    // sweeping right, the swap target alone ahead-left of the player, one
    // rival alongside, and the rest staggered behind in alternating lanes
    // so no two karts or name labels overlap. The plank shortcut and its
    // sign sit clear on the right, festival scenery fills the left water.
    place(race, k[1], 156, 0.5); place(race, k[2], 150, 0.35); place(race, k[3], 143, 0.68);
    place(race, k[4], 120, -0.55, 2, 350);            // rival directly ahead: swap target
    place(race, player, 105, 0.2, 2, 395);            // mid-drift, lantern lit
    place(race, k[5], 104, -0.68, 2, 380);            // alongside left, drifting too
    k[5].progress = player.progress - 2;
    place(race, k[7], 101, 0.68, 2, 372);
    place(race, k[6], 94, -0.68, 2, 366);
    place(race, k[8], 90, 0.62); place(race, k[9], 85, -0.3);
    place(race, k[10], 84, 0.6); place(race, k[11], 77, -0.62);
    player.drifting = true; player.driftDir = -1; player.driftCharge = 1.7; player.driftTier = 2;
    player.steerVis = -0.9; player.lantern = 100; player.item = 'rocket'; player.boost = 0.7;
    k[5].drifting = true; k[5].driftTier = 1; k[5].steerVis = -0.7; k[5].lantern = 55;
    k[4].lantern = 30; k[6].item = 'shield';
    // Item crates ahead, clear of the swap arrows and the leaders.
    [[126, -0.6], [128, 0.62], [134, 0.62]].forEach(([idx, lane], i) => {
      const crate = race.crates[i];
      const p = pointAt(race.track, idx, lane * race.track.width * 0.5);
      crate.x = p.x; crate.y = p.y; crate.active = true;
    });
    // The next crate row would land under the leaders and title panel.
    race.crates.slice(3).forEach((crate) => { crate.active = false; });
    sparks(race, player, '#ffc857', 26);
    sparks(race, player, '#ffffff', 12);
    sparks(race, k[5], '#4cc9f0', 14);
    // Event banner in the clear top-centre slot, not a floater on the karts.
    race.message = 'LANTERN LIT!'; race.messageTime = 1.6;
    refreshPositions(race);
    return { zoom: 0.9, frozen: true };
  }
  if (shot === 'items') {
    race.time = 118.6;
    // Staged so the FINAL LAP banner slot at top centre stays clear of
    // every kart and label, and the shortcut sign sits fully in frame at
    // bottom right. Leaders run up the left, pack staggered behind.
    place(race, k[1], 216, -0.3, 3); place(race, k[2], 209, -0.68, 3);
    place(race, k[3], 191, -0.68, 3, 350);
    place(race, player, 178, -0.05, 3, 405);
    place(race, k[4], 186, -0.62, 3, 360); k[4].shield = 6;
    place(race, k[5], 172, 0.62, 3, 378); k[5].boost = 1;
    place(race, k[6], 168, -0.5, 3, 330); k[6].spin = 0.7;
    place(race, k[7], 160, 0.3, 3); place(race, k[8], 153, -0.55, 3);
    place(race, k[9], 146, 0.45, 3); place(race, k[10], 139, -0.2, 3);
    place(race, k[11], 132, 0.35, 3);
    player.lantern = 68; player.item = 'ink'; player.boost = 0.9;
    player.drifting = true; player.driftTier = 1; player.driftCharge = 0.9; player.steerVis = 0.8; player.driftDir = 1;
    // Crate row ahead of the pack on the right, clear of the banner slot.
    race.crates.slice(0, 3).forEach((crate, i) => {
      const p = pointAt(race.track, 193, [0, 0.52, 0.68][i] * race.track.width * 0.5);
      crate.x = p.x; crate.y = p.y; crate.active = true;
    });
    const rp = pointAt(race.track, 190, 0.3 * race.track.width * 0.5);
    race.rockets.push({ x: rp.x, y: rp.y, heading: Math.atan2(rp.ty, rp.tx), speed: 560, owner: 0, target: k[3], t: 3 });
    const ip = pointAt(race.track, 170, -0.1 * race.track.width);
    race.inks.push({ x: ip.x, y: ip.y, t: 12, owner: 5 });
    sparks(race, player, '#4cc9f0', 18);
    sparks(race, k[6], '#8e7bff', 16);
    race.message = 'FINAL LAP!'; race.messageTime = 1.6;
    refreshPositions(race);
    return { zoom: 0.92, frozen: true };
  }
  if (shot === 'finish') {
    race.state = 'finished'; race.time = 164.8;
    place(race, player, 8, 0, 3, 300);
    place(race, k[1], 2, -0.4, 3, 290);
    place(race, k[2], -4, 0.42, 3, 280);
    for (let i = 3; i < 12; i++) place(race, k[i], -12 - i * 7, (i % 3 - 1) * 0.45, 3, 260);
    player.finished = true; player.finishTime = 164.8;
    player.lapTimes = [56.4, 54.9, 53.5]; player.bestLap = 53.5; player.lap = 3;
    k[1].finished = true; k[1].finishTime = 166.1;
    k[2].finished = true; k[2].finishTime = 167.4;
    k[3].finished = true; k[3].finishTime = 169.0;
    player.lantern = 100; player.item = null;
    sparks(race, player, '#ffc857', 30);
    refreshPositions(race);
    return { zoom: 0.92, frozen: true };
  }
  return { zoom: 1, frozen: false };
}
