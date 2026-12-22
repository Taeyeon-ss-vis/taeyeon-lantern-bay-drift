// Headless tests: pure race logic, file references, screenshot limits and a
// clean build through main.ts. Run: node test-race.mjs
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { TRACKS, buildTrack } from './game/src/track-layouts.js';
import { createRace, updateRace, useLantern, useItem, standings, TOTAL_LAPS } from './game/src/race-state.js';
import { aiInput } from './game/src/rival-ai.js';
import { ITEMS, CRATE_ITEMS, chooseCrateItem } from './game/src/items-and-lanterns.js';
import { createRng } from './game/src/seeded-random.js';

const here = dirname(fileURLToPath(import.meta.url));
let checks = 0;
function ok(cond, label) {
  checks++;
  if (!cond) throw new Error('FAIL: ' + label);
  console.log('ok -', label);
}

// Counts promised in the README and HUD.
ok(TRACKS.length === 3, 'three tracks');
ok(Object.keys(ITEMS).length === 6, 'six items including lantern swap');
ok(CRATE_ITEMS.length === 5, 'five crate items');
ok(TOTAL_LAPS === 3, 'three laps');
for (const def of TRACKS) {
  const track = buildTrack(def);
  ok(track.samples.length === 420 && track.length > 3000, def.name + ' centreline builds');
  ok(track.itemRows.length === 4, def.name + ' has four item crate rows');
}
ok(TRACKS.filter((t) => t.shortcut).length >= 1, 'at least one shortcut track');

// Grid and field.
const race = createRace(TRACKS[0], 42);
ok(race.karts.length === 12, 'twelve racers on the grid');
ok(new Set(race.karts.map((k) => k.color)).size === 12, 'twelve distinct kart colours');
ok(new Set(race.karts.map((k) => k.name)).size === 12, 'twelve distinct racer names');
ok(race.crates.length === 12, 'twelve item crates placed');
ok(race.state === 'countdown', 'race starts in countdown');

// Simulate a full race with the AI driving the player kart too.
let events = [];
let sawDriftBoost = false, sawCrate = false, sawLap = false;
for (let step = 0; step < 60 * 300 && race.state !== 'finished'; step++) {
  const player = race.karts[0];
  const input = race.state === 'racing'
    ? { ...aiInput(race, player, 1 / 60), useItem: !!player.item, useLantern: player.lantern >= 100 }
    : { steer: 0, throttle: false, brake: false, drift: false };
  events = updateRace(race, input, 1 / 60, []);
  for (const e of events) {
    if (e.type === 'driftBoost') sawDriftBoost = true;
    if (e.type === 'crate') sawCrate = true;
    if (e.type === 'lap') sawLap = true;
  }
  for (const kart of race.karts) {
    if (!isFinite(kart.x) || !isFinite(kart.y) || !isFinite(kart.progress)) {
      throw new Error('FAIL: non-finite kart state for ' + kart.name);
    }
  }
}
ok(race.time > 40, 'simulated race ran a full distance, time ' + race.time.toFixed(1));
ok(race.karts[0].progress > race.track.count, 'player completed at least one lap of progress');
ok(sawLap || race.karts[0].lap > 1, 'lap counter advanced');
ok(sawCrate, 'item crates were collected');
console.log('info - drift boost seen:', sawDriftBoost, 'state:', race.state,
  'player lap:', race.karts[0].lap, 'position:', race.karts[0].position);
ok(standings(race).length === 12, 'standings cover the field');
ok(new Set(race.karts.map((k) => k.position)).size === 12, 'positions are unique');

// Lantern swap exchanges places with the rival directly ahead.
const swapRace = createRace(TRACKS[0], 7);
swapRace.state = 'racing';
const me = swapRace.karts[0], rival = swapRace.karts[1];
me.progress = 100; me.x = 0; me.y = 0; me.lantern = 100;
rival.progress = 130; rival.x = 300; rival.y = 40;
for (const k of swapRace.karts.slice(2)) k.progress = 10;
const swapEvents = [];
ok(useLantern(swapRace, me, swapEvents) === true, 'lit lantern swap fires');
ok(me.progress === 130 && rival.progress === 100, 'swap exchanges progress');
ok(me.x === 300 && rival.x === 0, 'swap exchanges positions');
ok(me.lantern === 0, 'swap spends the lantern');
ok(swapEvents.some((e) => e.type === 'lanternSwap'), 'swap event emitted');
me.lantern = 40;
ok(useLantern(swapRace, me, []) === false, 'unlit lantern does not swap');

// Every crate item can be used without errors.
for (const item of CRATE_ITEMS) {
  const r = createRace(TRACKS[1], 3);
  r.state = 'racing';
  r.karts[0].item = item;
  ok(useItem(r, r.karts[0], []) === true && r.karts[0].item === null, 'item usable: ' + item);
}
const rng = createRng(99);
for (let i = 0; i < 200; i++) {
  const item = chooseCrateItem(rng, 1 + (i % 12), 12);
  if (!CRATE_ITEMS.includes(item)) throw new Error('FAIL: bad crate item ' + item);
}
ok(true, 'crate item choice always valid');

// Deterministic seed: same seed, same grid skills.
const a = createRace(TRACKS[2], 1234), b = createRace(TRACKS[2], 1234);
ok(a.karts.every((k, i) => k.skill === b.karts[i].skill && k.x === b.karts[i].x), 'seeded race is deterministic');

// Files: references stay inside game/ and resolve; no network references.
const gameDir = join(here, 'game');
const html = readFileSync(join(gameDir, 'index.html'), 'utf8');
ok(!/https?:\/\//.test(html), 'index.html has no network references');
const refs = [...html.matchAll(/(?:src|href)="([^"]+)"/g)].map((m) => m[1]);
ok(refs.length > 0 && refs.every((r) => !r.startsWith('/') && existsSync(join(gameDir, r))),
  'index.html references are relative and exist: ' + refs.join(', '));
let sourceBytes = 0;
for (const file of readdirSync(join(gameDir, 'src'))) {
  const path = join(gameDir, 'src', file);
  sourceBytes += statSync(path).size;
  const code = readFileSync(path, 'utf8');
  ok(!/https?:\/\//.test(code), file + ' has no network references');
  for (const m of code.matchAll(/from '(\.[^']+)'/g)) {
    ok(existsSync(join(gameDir, 'src', m[1])), file + ' import resolves: ' + m[1]);
  }
}
sourceBytes += statSync(join(gameDir, 'index.html')).size;
ok(sourceBytes < 160 * 1024, 'game source under 160 KiB: ' + sourceBytes + ' bytes');

// Screenshots, when present, respect the size and dimension limits.
const shotsDir = join(here, 'screenshots');
const shots = existsSync(shotsDir) ? readdirSync(shotsDir).filter((f) => /\.(png|jpe?g)$/i.test(f)) : [];
if (shots.length === 0) {
  console.log('info - screenshots/ is empty for now; limits will be checked once shots land');
} else {
  ok(shots.length >= 3 && shots.length <= 4, 'three or four screenshots: ' + shots.length);
  for (const shot of shots) {
    const path = join(shotsDir, shot);
    const size = statSync(path).size;
    ok(size <= 256 * 1024, shot + ' at most 256 KiB: ' + size);
    if (/\.png$/i.test(shot)) {
      const buf = readFileSync(path);
      const w = buf.readUInt32BE(16), h = buf.readUInt32BE(20);
      ok(Math.max(w, h) <= 1280 && Math.min(w, h) >= 480, shot + ' dimensions ' + w + 'x' + h);
    }
  }
}

// Clean build through main.ts into a temp output. Until real screenshots
// land, buildDossier must refuse the empty screenshots folder by name.
const out = mkdtempSync(join(tmpdir(), 'lantern-bay-out-'));
if (shots.length === 0) {
  let failure = '';
  try {
    execFileSync(process.execPath, [join(here, 'main.ts')], {
      env: { ...process.env, MAKEFUN_OUTPUT_DIR: out }, stdio: 'pipe',
    });
  } catch (error) {
    failure = String(error.stderr || error.message);
  }
  ok(failure.includes('screenshots'), 'build refuses empty screenshots with a clear error');
  ok(existsSync(join(out, 'game', 'index.html')), 'build still copied game/index.html before the refusal');
  console.log('info - full dossier build check runs once screenshots exist');
} else {
  execFileSync(process.execPath, [join(here, 'main.ts')], {
    env: { ...process.env, MAKEFUN_OUTPUT_DIR: out }, stdio: 'pipe',
  });
  ok(existsSync(join(out, 'game', 'index.html')), 'build output has game/index.html');
  ok(existsSync(join(out, 'screenshots')), 'build output has screenshots/');
  ok(existsSync(join(out, 'dossier.json')), 'build output has dossier.json');
  const dossier = JSON.parse(readFileSync(join(out, 'dossier.json'), 'utf8'));
  ok(dossier && typeof dossier === 'object', 'dossier.json parses as an object');
}

console.log(`\nAll ${checks} checks passed.`);
