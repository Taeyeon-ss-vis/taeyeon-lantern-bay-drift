// Kart movement: grip, drift charge tiers, boost release, spin-outs.
// Pure logic, no DOM. Input shape: {steer:-1..1, throttle, brake, drift}
import { clamp, angleWrap } from './seeded-random.js';

export const RACERS = [
  { name: 'You', color: '#ffcf3f', trim: '#fff6dd', skin: '#f2c49b', hair: '#3a2a4a' },
  { name: 'Mira', color: '#ff5d73', trim: '#ffe3e8', skin: '#c68642', hair: '#1d1d2b' },
  { name: 'Theo', color: '#4cc9f0', trim: '#e0f7ff', skin: '#f2c49b', hair: '#6b4423' },
  { name: 'Sana', color: '#7bf1a8', trim: '#e6fff0', skin: '#8d5524', hair: '#101010' },
  { name: 'Rafi', color: '#ff9f45', trim: '#fff0dd', skin: '#a0663a', hair: '#241a12' },
  { name: 'Lina', color: '#b388ff', trim: '#f0e6ff', skin: '#ffe0bd', hair: '#7a3b2e' },
  { name: 'Kaito', color: '#2ec4b6', trim: '#ddfffa', skin: '#f2c49b', hair: '#14304a' },
  { name: 'Noor', color: '#ff8fab', trim: '#ffeef4', skin: '#c68642', hair: '#2b1a3a' },
  { name: 'Piotr', color: '#90e0a8', trim: '#f2ffe8', skin: '#ffe0bd', hair: '#b08945' },
  { name: 'Aya', color: '#f15bb5', trim: '#ffe0f2', skin: '#f2c49b', hair: '#401a5a' },
  { name: 'Bruno', color: '#6a8eae', trim: '#e8f2fa', skin: '#a0663a', hair: '#101010' },
  { name: 'Ines', color: '#e9c46a', trim: '#fff8dd', skin: '#8d5524', hair: '#5a2a1a' },
];

export function createKart(def, index, x, y, heading) {
  return {
    id: index, name: def.name, color: def.color, trim: def.trim, skin: def.skin, hair: def.hair,
    x, y, heading, vx: 0, vy: 0, speed: 0,
    idx: 0, progress: 0, lap: 1, position: index + 1, finished: false, finishTime: null,
    drifting: false, driftDir: 0, driftCharge: 0, driftTier: 0,
    lantern: 0, item: null, shield: 0, boost: 0, spin: 0, immune: 0, magnet: 0,
    offTrack: false, steerVis: 0, lapStart: 0, bestLap: null, lapTimes: [],
    skill: 0.92 + ((index * 37) % 10) * 0.012, lanePref: ((index % 5) - 2) * 0.22,
  };
}

const MAX_SPEED = 430;

export function stepKart(kart, input, dt, events) {
  kart.immune = Math.max(0, kart.immune - dt);
  kart.shield = Math.max(0, kart.shield - dt);
  kart.boost = Math.max(0, kart.boost - dt);
  kart.magnet = Math.max(0, kart.magnet - dt);
  const fx = Math.cos(kart.heading), fy = Math.sin(kart.heading);
  const fSpeed = kart.vx * fx + kart.vy * fy;
  kart.speed = fSpeed;
  kart.steerVis += ((input.steer || 0) - kart.steerVis) * Math.min(1, dt * 10);

  if (kart.spin > 0) {
    kart.spin -= dt;
    kart.heading += dt * 11 * (kart.spinDir || 1);
    kart.vx *= Math.pow(0.12, dt); kart.vy *= Math.pow(0.12, dt);
    kart.drifting = false; kart.driftCharge = 0;
  } else {
    const wantDrift = input.drift && Math.abs(input.steer) > 0.25 && fSpeed > 150;
    if (wantDrift && !kart.drifting) { kart.drifting = true; kart.driftDir = Math.sign(input.steer); kart.driftCharge = 0; }
    if (kart.drifting) {
      if (!input.drift || fSpeed < 110) {
        // Release: tiered boost, and the drift lights the paper lantern.
        const tier = kart.driftCharge >= 1.5 ? 2 : kart.driftCharge >= 0.65 ? 1 : 0;
        if (tier > 0) {
          kart.boost = Math.max(kart.boost, tier === 2 ? 1.15 : 0.6);
          kart.lantern = Math.min(100, kart.lantern + (tier === 2 ? 70 : 42));
          events.push({ type: 'driftBoost', kart, tier });
        } else {
          kart.lantern = Math.min(100, kart.lantern + kart.driftCharge * 30);
        }
        kart.drifting = false; kart.driftCharge = 0; kart.driftTier = 0;
      } else {
        kart.driftCharge += dt;
        kart.driftTier = kart.driftCharge >= 1.5 ? 2 : kart.driftCharge >= 0.65 ? 1 : 0;
        if (Math.sign(input.steer) !== 0) kart.driftDir = Math.sign(input.steer);
        kart.lantern = Math.min(100, kart.lantern + dt * 9);
      }
    }
    const speedFactor = clamp(Math.abs(fSpeed) / 240, 0.25, 1);
    const turnRate = kart.drifting ? 2.55 : 1.95;
    kart.heading += (input.steer || 0) * turnRate * speedFactor * dt * (fSpeed < -5 ? -1 : 1);
    const maxF = MAX_SPEED * (kart.boost > 0 ? 1.38 : 1) * (kart.offTrack ? 0.52 : 1);
    if (input.throttle) {
      const accel = kart.boost > 0 ? 520 : 360;
      kart.vx += fx * accel * dt; kart.vy += fy * accel * dt;
    }
    if (input.brake) {
      if (fSpeed > 30) { kart.vx -= fx * 560 * dt; kart.vy -= fy * 560 * dt; }
      else { kart.vx -= fx * 200 * dt; kart.vy -= fy * 200 * dt; }
    }
    if (kart.boost > 0) { kart.vx += fx * 300 * dt; kart.vy += fy * 300 * dt; }
    // Grip: kill lateral velocity, less while drifting so the kart slides.
    const nfx = Math.cos(kart.heading), nfy = Math.sin(kart.heading);
    const f2 = kart.vx * nfx + kart.vy * nfy;
    const rx = -nfy, ry = nfx;
    const lat = kart.vx * rx + kart.vy * ry;
    const grip = kart.drifting ? 2.1 : 9;
    const latKept = lat * Math.exp(-grip * dt);
    const cappedF = clamp(f2, -150, maxF);
    const drag = kart.offTrack ? 1.5 : 0.55;
    const fKept = cappedF * Math.exp(-(input.throttle ? drag * 0.22 : drag) * dt);
    kart.vx = nfx * fKept + rx * latKept;
    kart.vy = nfy * fKept + ry * latKept;
  }
  kart.x += kart.vx * dt;
  kart.y += kart.vy * dt;
}

export function spinKart(kart, events, cause) {
  if (kart.spin > 0 || kart.immune > 0) return false;
  if (kart.shield > 0) {
    kart.shield = 0; kart.immune = 1.2;
    events.push({ type: 'shieldBlock', kart, cause });
    return false;
  }
  kart.spin = 1.05; kart.spinDir = kart.id % 2 ? 1 : -1; kart.immune = 2.2;
  kart.lantern = Math.max(0, kart.lantern - 25);
  events.push({ type: 'spin', kart, cause });
  return true;
}

export { angleWrap, clamp };
