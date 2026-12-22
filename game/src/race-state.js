// Race simulation: grid, laps, positions, items, lantern swaps, collisions,
// rockets, ink, finish. Pure logic, no DOM, events out for audio and effects.
import { buildTrack, pointAt, distanceToSegment } from './track-layouts.js';
import { RACERS, createKart, stepKart, spinKart } from './kart-physics.js';
import { aiInput, aiWantsItem } from './rival-ai.js';
import { chooseCrateItem } from './items-and-lanterns.js';
import { createRng, clamp, angleWrap } from './seeded-random.js';

export const TOTAL_LAPS = 3;
export const FIELD_SIZE = 12;

export function createRace(trackDef, seed = 1) {
  const track = buildTrack(trackDef);
  const rng = createRng(seed);
  const karts = [];
  // Starting grid: two columns behind the start line, player mid-pack.
  const gridOrder = [1, 2, 3, 4, 0, 5, 6, 7, 8, 9, 10, 11];
  gridOrder.forEach((racerIdx, slot) => {
    const row = Math.floor(slot / 2), col = slot % 2;
    const back = 10 + row * 11;
    const lane = (col === 0 ? -0.34 : 0.34) * track.width;
    const p = pointAt(track, -back, lane);
    const kart = createKart(RACERS[racerIdx], racerIdx, p.x, p.y, Math.atan2(p.ty, p.tx));
    kart.idx = ((track.count - back) % track.count + track.count) % track.count;
    kart.progress = -back;
    kart.skill = racerIdx === 0 ? 1 : 0.93 + rng.next() * 0.07;
    karts[racerIdx] = kart;
  });
  const crates = [];
  for (const rowIdx of track.itemRows) {
    for (const laneFrac of [-0.52, 0, 0.52]) {
      const p = pointAt(track, rowIdx, laneFrac * track.width * 0.5);
      crates.push({ x: p.x, y: p.y, idx: rowIdx, active: true, timer: 0, phase: rng.range(0, 6.28) });
    }
  }
  const race = {
    track, trackDef, rng, karts, crates,
    rockets: [], inks: [], particles: [], floaters: [],
    state: 'countdown', countdown: 3.6, time: 0, message: '', messageTime: 0,
    swapFx: null, finishedOrder: [], seed,
  };
  updatePositions(race);
  return race;
}

export function standings(race) {
  return [...race.karts].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.progress - a.progress;
  });
}
function updatePositions(race) {
  standings(race).forEach((k, i) => { k.position = i + 1; });
}
export function rivalAhead(race, kart) {
  return race.karts.filter((k) => k !== kart && k.progress > kart.progress && !k.finished)
    .sort((a, b) => a.progress - b.progress)[0] || null;
}

function locateOnTrack(race, kart) {
  const track = race.track, n = track.count;
  let best = kart.idx, bestDist = Infinity;
  for (let off = -46; off <= 46; off++) {
    const i = ((kart.idx + off) % n + n) % n;
    const s = track.samples[i];
    const d = (s.x - kart.x) ** 2 + (s.y - kart.y) ** 2;
    if (d < bestDist) { bestDist = d; best = i; }
  }
  let delta = best - kart.idx;
  if (delta > n / 2) delta -= n;
  if (delta < -n / 2) delta += n;
  // Ignore wild jumps unless the shortcut explains them.
  const onShortcut = track.shortcut &&
    distanceToSegment(kart.x, kart.y, track.shortcut.ax, track.shortcut.ay, track.shortcut.bx, track.shortcut.by).dist < track.shortcut.width * 0.6;
  if (Math.abs(delta) > 30 && !onShortcut) delta = clamp(delta, -4, 4);
  kart.progress += delta;
  kart.idx = best;
  const dist = Math.sqrt(bestDist);
  kart.offTrack = dist > track.width * 0.5 && !onShortcut;
  kart.onShortcut = !!onShortcut;
  kart.trackDist = dist;
}

export function useLantern(race, kart, events) {
  if (kart.lantern < 100 || kart.spin > 0) return false;
  const target = rivalAhead(race, kart);
  if (!target) { events.push({ type: 'lanternFizzle', kart }); return false; }
  // The swap: exchange places, headings and momentum, keep your own speed feel.
  const ax = kart.x, ay = kart.y, ah = kart.heading, avx = kart.vx, avy = kart.vy;
  const aIdx = kart.idx, aProg = kart.progress;
  kart.x = target.x; kart.y = target.y; kart.heading = target.heading;
  kart.vx = target.vx; kart.vy = target.vy; kart.idx = target.idx; kart.progress = target.progress;
  target.x = ax; target.y = ay; target.heading = ah;
  target.vx = avx * 0.55; target.vy = avy * 0.55; target.idx = aIdx; target.progress = aProg;
  kart.lantern = 0;
  kart.immune = Math.max(kart.immune, 0.8);
  race.swapFx = { a: kart, b: target, t: 0.9, ax, ay, bx: kart.x, by: kart.y };
  race.floaters.push({ x: kart.x, y: kart.y - 40, text: 'LANTERN SWAP!', color: '#ffc857', t: 1.4 });
  events.push({ type: 'lanternSwap', kart, target });
  updatePositions(race);
  return true;
}

export function useItem(race, kart, events) {
  if (!kart.item || kart.spin > 0) return false;
  const item = kart.item;
  kart.item = null;
  if (item === 'boost') { kart.boost = Math.max(kart.boost, 1.5); }
  if (item === 'shield') { kart.shield = 9; }
  if (item === 'ink') {
    const bx = kart.x - Math.cos(kart.heading) * 46, by = kart.y - Math.sin(kart.heading) * 46;
    race.inks.push({ x: bx, y: by, t: 14, owner: kart.id });
  }
  if (item === 'rocket') {
    race.rockets.push({ x: kart.x + Math.cos(kart.heading) * 34, y: kart.y + Math.sin(kart.heading) * 34,
      heading: kart.heading, speed: 560, owner: kart.id, target: rivalAhead(race, kart), t: 4 });
  }
  if (item === 'magnet') {
    kart.magnet = 2.6;
    const target = rivalAhead(race, kart);
    if (target) { target.vx *= 0.72; target.vy *= 0.72; }
  }
  events.push({ type: 'useItem', kart, item });
  return true;
}

function burst(race, x, y, color, count, speed = 130) {
  for (let i = 0; i < count; i++) {
    const a = race.rng.range(0, Math.PI * 2), s = race.rng.range(speed * 0.3, speed);
    race.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, t: race.rng.range(0.35, 0.9), color, r: race.rng.range(2, 5) });
  }
}

export function updateRace(race, playerInput, dt, events = []) {
  const player = race.karts[0];
  if (race.state === 'countdown') {
    const before = Math.ceil(race.countdown);
    race.countdown -= dt;
    const after = Math.ceil(race.countdown);
    if (after !== before && after >= 0) events.push({ type: 'countBeep', n: after });
    if (race.countdown <= 0) {
      race.state = 'racing'; race.message = 'GO!'; race.messageTime = 1.1;
      race.karts.forEach((k) => { k.lapStart = 0; });
      events.push({ type: 'go' });
    }
    return events;
  }
  if (race.state !== 'racing') return events;
  race.time += dt;
  race.messageTime = Math.max(0, race.messageTime - dt);
  if (race.swapFx) { race.swapFx.t -= dt; if (race.swapFx.t <= 0) race.swapFx = null; }

  for (const kart of race.karts) {
    if (kart.finished) { kart.vx *= 0.98; kart.vy *= 0.98; kart.x += kart.vx * dt; kart.y += kart.vy * dt; continue; }
    let input;
    if (kart.id === 0) {
      input = playerInput;
      if (playerInput.useItem) useItem(race, kart, events);
      if (playerInput.useLantern) useLantern(race, kart, events);
    } else {
      input = aiInput(race, kart, dt);
      kart.itemTimer = (kart.itemTimer || 0) - dt;
      if (kart.itemTimer <= 0) {
        kart.itemTimer = 0.7;
        const want = aiWantsItem(race, kart);
        if (want === 'lantern') useLantern(race, kart, events);
        if (want === 'item') useItem(race, kart, events);
      }
    }
    // Tide magnet pull toward the rival ahead.
    if (kart.magnet > 0) {
      const target = rivalAhead(race, kart);
      if (target) {
        const dx = target.x - kart.x, dy = target.y - kart.y, m = Math.hypot(dx, dy) || 1;
        kart.vx += (dx / m) * 420 * dt; kart.vy += (dy / m) * 420 * dt;
      }
    }
    const prevLap = kart.lap;
    stepKart(kart, input, dt, events);
    locateOnTrack(race, kart);
    kart.lap = clamp(Math.floor(kart.progress / race.track.count) + 1, 1, TOTAL_LAPS);
    if (kart.progress >= TOTAL_LAPS * race.track.count && !kart.finished) {
      kart.finished = true; kart.finishTime = race.time;
      race.finishedOrder.push(kart);
      const lapTime = race.time - kart.lapStart;
      kart.lapTimes.push(lapTime);
      kart.bestLap = kart.bestLap === null ? lapTime : Math.min(kart.bestLap, lapTime);
      events.push({ type: 'finish', kart });
      burst(race, kart.x, kart.y, kart.color, 40, 220);
      if (kart.id === 0) {
        race.state = 'finished';
        race.message = 'FINISH!';
      }
    } else if (kart.lap > prevLap) {
      const lapTime = race.time - kart.lapStart;
      kart.lapTimes.push(lapTime);
      kart.bestLap = kart.bestLap === null ? lapTime : Math.min(kart.bestLap, lapTime);
      kart.lapStart = race.time;
      if (kart.id === 0) {
        race.message = kart.lap === TOTAL_LAPS ? 'FINAL LAP!' : `LAP ${kart.lap}`;
        race.messageTime = 1.6;
        events.push({ type: 'lap', kart, lap: kart.lap });
      }
    }
    // Drift sparks and water spray.
    if (kart.drifting && race.rng.chance(0.75)) {
      race.particles.push({ x: kart.x - Math.cos(kart.heading) * 20, y: kart.y - Math.sin(kart.heading) * 20,
        vx: race.rng.range(-40, 40), vy: race.rng.range(-40, 40), t: 0.45,
        color: kart.driftTier === 2 ? '#ffc857' : kart.driftTier === 1 ? '#4cc9f0' : '#ffffff', r: 3.5 });
    }
    if (kart.offTrack && Math.hypot(kart.vx, kart.vy) > 120 && race.rng.chance(0.6)) {
      race.particles.push({ x: kart.x, y: kart.y + 14, vx: race.rng.range(-70, 70), vy: race.rng.range(-70, 70),
        t: 0.5, color: '#a8e6e0', r: 4 });
    }
    // Item crates.
    for (const crate of race.crates) {
      if (!crate.active) continue;
      if (Math.hypot(crate.x - kart.x, crate.y - kart.y) < 42 && !kart.item) {
        kart.item = chooseCrateItem(race.rng, kart.position, FIELD_SIZE);
        crate.active = false; crate.timer = 6;
        burst(race, crate.x, crate.y, '#ffc857', 14, 120);
        events.push({ type: 'crate', kart, item: kart.item });
      }
    }
    // Ink slicks.
    for (const ink of race.inks) {
      if (ink.owner !== kart.id && Math.hypot(ink.x - kart.x, ink.y - kart.y) < 40) {
        if (spinKart(kart, events, 'ink')) burst(race, kart.x, kart.y, '#8e7bff', 18, 140);
      }
    }
  }

  // Kart to kart collisions: soft push, faster kart keeps momentum.
  for (let i = 0; i < race.karts.length; i++) {
    for (let j = i + 1; j < race.karts.length; j++) {
      const a = race.karts[i], b = race.karts[j];
      const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
      if (d > 0.01 && d < 44) {
        const push = (44 - d) / 2, ux = dx / d, uy = dy / d;
        a.x -= ux * push; a.y -= uy * push; b.x += ux * push; b.y += uy * push;
        const rel = (a.vx - b.vx) * ux + (a.vy - b.vy) * uy;
        if (rel > 60) {
          a.vx -= ux * rel * 0.45; a.vy -= uy * rel * 0.45;
          b.vx += ux * rel * 0.55; b.vy += uy * rel * 0.55;
          events.push({ type: 'bump', kart: a });
          burst(race, (a.x + b.x) / 2, (a.y + b.y) / 2, '#ffffff', 6, 90);
        }
      }
    }
  }

  // Rockets home gently and spin their target once.
  for (const rocket of race.rockets) {
    rocket.t -= dt;
    if (rocket.target && !rocket.target.finished) {
      const desired = Math.atan2(rocket.target.y - rocket.y, rocket.target.x - rocket.x);
      rocket.heading += clamp(angleWrap(desired - rocket.heading), -2.6 * dt, 2.6 * dt);
    }
    rocket.x += Math.cos(rocket.heading) * rocket.speed * dt;
    rocket.y += Math.sin(rocket.heading) * rocket.speed * dt;
    if (race.rng.chance(0.9)) race.particles.push({ x: rocket.x, y: rocket.y, vx: race.rng.range(-25, 25),
      vy: race.rng.range(-25, 25), t: 0.4, color: '#ff6b9d', r: 3 });
    for (const kart of race.karts) {
      if (kart.id === rocket.owner || kart.finished) continue;
      if (Math.hypot(kart.x - rocket.x, kart.y - rocket.y) < 40) {
        if (spinKart(kart, events, 'rocket')) burst(race, kart.x, kart.y, '#ff6b9d', 26, 200);
        rocket.t = 0;
      }
    }
  }
  race.rockets = race.rockets.filter((r) => r.t > 0);
  for (const ink of race.inks) ink.t -= dt;
  race.inks = race.inks.filter((i) => i.t > 0);
  for (const crate of race.crates) {
    if (!crate.active) { crate.timer -= dt; if (crate.timer <= 0) crate.active = true; }
  }
  for (const p of race.particles) { p.t -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.92; p.vy *= 0.92; }
  race.particles = race.particles.filter((p) => p.t > 0);
  for (const f of race.floaters) { f.t -= dt; f.y -= 34 * dt; }
  race.floaters = race.floaters.filter((f) => f.t > 0);
  updatePositions(race);
  return events;
}

export function formatTime(seconds) {
  if (seconds === null || seconds === undefined || !isFinite(seconds)) return '--:--.-';
  const m = Math.floor(seconds / 60), s = seconds - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}
