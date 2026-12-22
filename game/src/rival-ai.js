// Rival driving: racing line, corner braking, drifting, mild rubber-banding,
// item use. Pure logic, no DOM.
import { pointAt } from './track-layouts.js';
import { clamp, angleWrap } from './seeded-random.js';

export function aiInput(race, kart, dt) {
  const track = race.track;
  const speed = Math.hypot(kart.vx, kart.vy);
  const lookAhead = 14 + speed * 0.055;
  // Lane wanders gently and avoids the kart directly ahead.
  let lane = kart.lanePref + Math.sin(race.time * 0.35 + kart.id * 1.7) * 0.16;
  for (const other of race.karts) {
    if (other === kart) continue;
    const gap = other.progress - kart.progress;
    if (gap > 0 && gap < 16) lane += lane >= 0 ? 0.35 : -0.35;
  }
  lane = clamp(lane, -0.72, 0.72);
  const target = pointAt(track, kart.idx + lookAhead, lane * track.width * 0.5);
  const desired = Math.atan2(target.y - kart.y, target.x - kart.x);
  const diff = angleWrap(desired - kart.heading);
  const steer = clamp(diff * 2.4, -1, 1);
  // Corner sharpness ahead decides braking and drifting.
  const far = pointAt(track, kart.idx + lookAhead + 26, 0);
  const farAngle = Math.atan2(far.ty, far.tx);
  const curve = Math.abs(angleWrap(farAngle - Math.atan2(target.ty, target.tx)));
  const player = race.karts[0];
  const gapToPlayer = kart.progress - player.progress;
  // Mild rubber-banding keeps the pack honest without feeling rigged.
  const rubber = clamp(1 - gapToPlayer * 0.00045, 0.93, 1.07);
  const topSpeed = 430 * kart.skill * rubber;
  const cornerSpeed = topSpeed * clamp(1.12 - curve * 0.85, 0.52, 1);
  const throttle = speed < cornerSpeed;
  const brake = speed > cornerSpeed * 1.18 && curve > 0.35;
  const drift = curve > 0.42 && speed > 230 && Math.abs(steer) > 0.45;
  return { steer, throttle, brake, drift };
}

export function aiWantsItem(race, kart) {
  if (!kart.item && kart.lantern < 100) return null;
  const ahead = race.karts.filter((k) => k !== kart && k.progress > kart.progress)
    .sort((a, b) => a.progress - b.progress)[0];
  const gap = ahead ? ahead.progress - kart.progress : 999;
  if (kart.lantern >= 100 && gap > 4 && gap < 90) return 'lantern';
  if (!kart.item) return null;
  if (kart.item === 'boost' && gap > 30) return 'item';
  if (kart.item === 'rocket' && gap > 18 && gap < 160) return 'item';
  if (kart.item === 'magnet' && gap > 25 && gap < 200) return 'item';
  if (kart.item === 'shield') return 'item';
  if (kart.item === 'ink' && race.karts.some((k) => k !== kart && kart.progress - k.progress > 2 && kart.progress - k.progress < 60)) return 'item';
  return null;
}
