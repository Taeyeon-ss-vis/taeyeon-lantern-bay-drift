// Three original lantern bay circuits. Pure logic, no DOM.
import { createRng } from './seeded-random.js';

export const TRACKS = [
  {
    id: 'harbour-loop', name: 'Harbour Loop', tagline: 'Lantern piers and a plank shortcut',
    width: 168, sky: '#101a3a', water: '#0b5563', waterDeep: '#07333f', surface: '#33415e',
    edgeA: '#ff7a59', edgeB: '#fff1d6', accent: '#ffc857',
    points: [[0,-620],[420,-560],[700,-300],[640,40],[820,300],[560,560],[140,500],[-160,660],[-560,520],[-720,180],[-520,-120],[-760,-420],[-420,-640]],
    shortcut: { from: 0.30, to: 0.43, width: 92, label: 'PLANK SHORTCUT' },
  },
  {
    id: 'coral-crescent', name: 'Coral Crescent', tagline: 'Sweeping crescent, tight lantern hairpin',
    width: 156, sky: '#171233', water: '#0a4a6b', waterDeep: '#062b42', surface: '#3b3358',
    edgeA: '#ff8fab', edgeB: '#ffe8c9', accent: '#7bf1d3',
    points: [[0,-680],[520,-600],[860,-220],[700,180],[900,520],[420,700],[-40,540],[-420,720],[-860,460],[-700,60],[-900,-300],[-520,-620]],
    shortcut: { from: 0.58, to: 0.69, width: 84, label: 'REEF CUT' },
  },
  {
    id: 'festival-docks', name: 'Festival Docks', tagline: 'Dockyard zigzags under festival strings',
    width: 160, sky: '#0d2136', water: '#0d5c57', waterDeep: '#06332f', surface: '#2e4a4a',
    edgeA: '#ffb347', edgeB: '#fff3d6', accent: '#ff6b6b',
    points: [[0,-640],[380,-520],[300,-180],[680,-80],[760,320],[380,420],[520,700],[60,620],[-300,760],[-680,520],[-460,180],[-780,-80],[-560,-460],[-240,-560]],
    shortcut: null,
  },
];

function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return [0, 1].map((i) => 0.5 * ((2 * p1[i]) + (-p0[i] + p2[i]) * t +
    (2 * p0[i] - 5 * p1[i] + 4 * p2[i] - p3[i]) * t2 +
    (-p0[i] + 3 * p1[i] - 3 * p2[i] + p3[i]) * t3));
}

// Builds an evenly indexed closed centreline with tangents and normals.
export function buildTrack(def, sampleCount = 420) {
  const pts = def.points, n = pts.length, samples = [];
  for (let i = 0; i < sampleCount; i++) {
    const f = (i / sampleCount) * n, seg = Math.floor(f) % n, t = f - Math.floor(f);
    const [x, y] = catmull(pts[(seg - 1 + n) % n], pts[seg], pts[(seg + 1) % n], pts[(seg + 2) % n], t);
    samples.push({ x, y, tx: 0, ty: 1, nx: 1, ny: 0 });
  }
  let length = 0;
  for (let i = 0; i < sampleCount; i++) {
    const a = samples[i], b = samples[(i + 1) % sampleCount], c = samples[(i - 1 + sampleCount) % sampleCount];
    length += Math.hypot(b.x - a.x, b.y - a.y);
    const dx = b.x - c.x, dy = b.y - c.y, m = Math.hypot(dx, dy) || 1;
    a.tx = dx / m; a.ty = dy / m; a.nx = -a.ty; a.ny = a.tx;
  }
  const rng = createRng(9000 + def.id.length * 137);
  const buoys = [];
  for (let i = 0; i < 90; i++) {
    const s = samples[rng.int(0, sampleCount - 1)], side = rng.chance(0.5) ? -1 : 1;
    const off = def.width * rng.range(0.85, 2.4) * side;
    buoys.push({ x: s.x + s.nx * off + rng.range(-60, 60), y: s.y + s.ny * off + rng.range(-60, 60),
      r: rng.range(5, 13), hue: rng.pick(['#ffc857', '#ff8fab', '#7bf1d3', '#fff1d6']), phase: rng.range(0, 6.28) });
  }
  let shortcut = null;
  if (def.shortcut) {
    const a = samples[Math.floor(def.shortcut.from * sampleCount)];
    const b = samples[Math.floor(def.shortcut.to * sampleCount)];
    shortcut = { ...def.shortcut, ax: a.x, ay: a.y, bx: b.x, by: b.y };
  }
  // Festival scenery in the water on both sides of the pier: lantern
  // strings, boats, market stalls and little islands. Placed with its own
  // seeded rng so the buoys above stay as they were, and kept clear of
  // every part of the centreline and the shortcut so nothing sits on the
  // racing surface. This fills the water in every camera direction.
  const scenery = [];
  const srng = createRng(41000 + def.id.length * 977);
  const kinds = ['string', 'boat', 'stall', 'island', 'boat', 'string', 'stall'];
  const hues = ['#ffc857', '#ff8fab', '#7bf1d3', '#fff1d6', '#ff7a59'];
  for (let attempt = 0; attempt < 900 && scenery.length < 64; attempt++) {
    const s = samples[srng.int(0, sampleCount - 1)];
    const side = srng.chance(0.5) ? -1 : 1;
    const off = def.width * srng.range(1.05, 3.3) * side;
    const x = s.x + s.nx * off + srng.range(-70, 70);
    const y = s.y + s.ny * off + srng.range(-70, 70);
    const kind = kinds[scenery.length % kinds.length];
    const r = kind === 'island' ? srng.range(46, 78) : kind === 'string' ? srng.range(70, 105) : srng.range(34, 52);
    let clear = true;
    for (const q of samples) {
      const need = def.width * 0.5 + (kind === 'string' ? 26 : r * 0.72);
      if ((q.x - x) ** 2 + (q.y - y) ** 2 < need * need) { clear = false; break; }
    }
    if (clear && shortcut) {
      const d = distanceToSegment(x, y, shortcut.ax, shortcut.ay, shortcut.bx, shortcut.by).dist;
      if (d < shortcut.width * 0.5 + r * 0.6) clear = false;
    }
    if (clear) {
      for (const other of scenery) {
        const gap = (r + other.r) * 0.82;
        if ((other.x - x) ** 2 + (other.y - y) ** 2 < gap * gap) { clear = false; break; }
      }
    }
    if (!clear) continue;
    scenery.push({
      kind, x, y, r,
      angle: Math.atan2(s.ty, s.tx) + srng.range(-0.7, 0.7),
      hue: srng.pick(hues), hue2: srng.pick(hues),
      phase: srng.range(0, 6.28),
    });
  }
  const itemRows = [0.10, 0.34, 0.56, 0.80].map((frac) => Math.floor(frac * sampleCount));
  return { def, samples, count: sampleCount, length, width: def.width, buoys, shortcut, scenery, itemRows };
}

export function pointAt(track, indexFloat, lane = 0) {
  const n = track.count;
  const i = ((Math.floor(indexFloat) % n) + n) % n, j = (i + 1) % n, t = indexFloat - Math.floor(indexFloat);
  const a = track.samples[i], b = track.samples[j];
  const x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t;
  const nx = a.nx + (b.nx - a.nx) * t, ny = a.ny + (b.ny - a.ny) * t;
  return { x: x + nx * lane, y: y + ny * lane, tx: a.tx, ty: a.ty, nx: a.nx, ny: a.ny, index: i };
}

export function distanceToSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay, len2 = dx * dx + dy * dy || 1;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2));
  return { dist: Math.hypot(px - (ax + dx * t), py - (ay + dy * t)), t };
}
