// Lantern Bay Drift: drift to charge a lantern, spend it to swap with the
// rival ahead. Entry point: menu, race loop, pause, results, screenshot scenes.
import { TRACKS } from './track-layouts.js';
import { createRace, updateRace, TOTAL_LAPS } from './race-state.js';
import { makeCamera, drawWorld } from './render-track.js';
import { drawKarts } from './render-karts.js';
import { drawHud, drawCountdown, drawPause, drawResults, drawItemIcon } from './render-hud.js';
import { createInput } from './input-controls.js';
import { createAudio } from './audio-synth.js';
import { stageShot } from './screenshot-scenes.js';
import { seedFromText } from './seeded-random.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const W = canvas.width, H = canvas.height;
const params = new URLSearchParams(location.search);
const seed = params.has('seed') ? seedFromText(params.get('seed')) : 20261222;
const shot = params.get('shot');
const input = createInput(canvas);
const audio = createAudio();

let selectedTrack = Math.max(0, Math.min(TRACKS.length - 1, Number(params.get('track') || 0) || 0));
let screen = 'menu'; // menu | race
let race = null, paused = false, frozen = false, zoom = 1;
let raceSeed = seed;

function startRace(trackIndex) {
  selectedTrack = trackIndex;
  race = createRace(TRACKS[trackIndex], raceSeed);
  paused = false; frozen = false; zoom = 1;
  screen = 'race';
}
if (shot) {
  race = createRace(TRACKS[selectedTrack], seed);
  const staged = stageShot(race, shot);
  zoom = staged.zoom; frozen = staged.frozen;
  screen = 'race';
} else if (params.has('play')) {
  startRace(selectedTrack);
}

const TRACK_CARDS = TRACKS.map((_, i) => ({ x: 70 + i * 400, y: 356, w: 370, h: 196 }));

function drawMenu(time) {
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#101a3a'); grad.addColorStop(0.55, '#0b4453'); grad.addColorStop(1, '#0b5563');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);
  // Hanging lantern strings.
  for (let row = 0; row < 2; row++) {
    ctx.strokeStyle = 'rgba(255,241,214,0.35)'; ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = 0; x <= W; x += 16) {
      const y = 26 + row * 52 + Math.sin(x / W * Math.PI * 2 + row) * 16;
      if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
    const colors = ['#ffc857', '#ff8fab', '#7bf1d3', '#fff1d6', '#ff7a59'];
    for (let i = 0; i < 13; i++) {
      const x = 50 + i * 100;
      const y = 40 + row * 52 + Math.sin(x / W * Math.PI * 2 + row) * 16 + 16;
      const r = 13 + Math.sin(time * 3 + i * 1.4 + row * 2) * 1.6;
      const glow = ctx.createRadialGradient(x, y, 0, x, y, r * 3.4);
      glow.addColorStop(0, colors[(i + row) % 5] + 'aa'); glow.addColorStop(1, colors[(i + row) % 5] + '00');
      ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(x, y, r * 3.4, 0, 7); ctx.fill();
      ctx.fillStyle = colors[(i + row) % 5];
      ctx.beginPath(); ctx.ellipse(x, y, r * 0.74, r, 0, 0, 7); ctx.fill();
      ctx.strokeStyle = 'rgba(90,40,10,0.6)'; ctx.lineWidth = 1.4; ctx.stroke();
    }
  }
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = '900 76px system-ui, sans-serif';
  ctx.lineWidth = 11; ctx.strokeStyle = '#101a3a';
  ctx.strokeText('LANTERN BAY DRIFT', W / 2, 168);
  ctx.fillStyle = '#ffc857'; ctx.fillText('LANTERN BAY DRIFT', W / 2, 168);
  drawItemIcon(ctx, 'lantern', 196, 168, 74);
  drawItemIcon(ctx, 'lantern', W - 196, 168, 74);
  ctx.font = '800 27px system-ui, sans-serif'; ctx.fillStyle = '#fff6dd';
  ctx.fillText('Drift to charge a lantern. Spend it to swap places with the rival ahead.', W / 2, 226);
  ctx.font = '700 20px system-ui, sans-serif'; ctx.fillStyle = '#7bf1d3';
  ctx.fillText(`12 racers  -  3 tracks  -  6 items  -  ${TOTAL_LAPS} laps  -  shortcuts, rockets and ink`, W / 2, 264);
  ctx.font = '900 21px system-ui, sans-serif'; ctx.fillStyle = '#fff6dd';
  ctx.fillText('CHOOSE YOUR TRACK', W / 2, 316);

  TRACKS.forEach((def, i) => {
    const card = TRACK_CARDS[i];
    const selected = i === selectedTrack;
    ctx.fillStyle = selected ? 'rgba(255,200,87,0.20)' : 'rgba(13,20,48,0.72)';
    ctx.strokeStyle = selected ? '#ffc857' : 'rgba(255,246,221,0.35)';
    ctx.lineWidth = selected ? 4 : 2;
    ctx.beginPath(); ctx.roundRect(card.x, card.y, card.w, card.h, 18); ctx.fill(); ctx.stroke();
    // Mini outline from the real layout points.
    const pts = def.points;
    const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
    const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
    const scale = Math.min((card.w - 70) / (maxX - minX), 104 / (maxY - minY));
    const ox = card.x + card.w / 2 - (minX + maxX) / 2 * scale;
    const oy = card.y + 72 - (minY + maxY) / 2 * scale;
    ctx.strokeStyle = def.edgeA; ctx.lineWidth = 9; ctx.lineJoin = 'round';
    ctx.beginPath();
    pts.forEach((p, j) => { const px = ox + p[0] * scale, py = oy + p[1] * scale; j ? ctx.lineTo(px, py) : ctx.moveTo(px, py); });
    ctx.closePath(); ctx.stroke();
    ctx.strokeStyle = '#fff6dd'; ctx.lineWidth = 3; ctx.stroke();
    ctx.font = '900 25px system-ui, sans-serif'; ctx.fillStyle = selected ? '#ffc857' : '#fff6dd';
    ctx.fillText(`${i + 1}. ${def.name}`, card.x + card.w / 2, card.y + 142);
    ctx.font = '600 16.5px system-ui, sans-serif'; ctx.fillStyle = '#cfe8e2';
    ctx.fillText(def.tagline, card.x + card.w / 2, card.y + 170);
    if (def.shortcut) {
      ctx.font = '800 14px system-ui, sans-serif'; ctx.fillStyle = '#7bf1d3';
      ctx.fillText('has a shortcut', card.x + card.w / 2, card.y + 20);
    }
  });
  ctx.font = '800 20px system-ui, sans-serif'; ctx.fillStyle = '#fff6dd';
  ctx.fillText('Left / Right or 1-3: choose track      Enter or click a card: race', W / 2, 592);
  ctx.font = '600 18px system-ui, sans-serif'; ctx.fillStyle = '#cfe8e2';
  ctx.fillText('Arrows / WASD drive  -  Shift / Space drift  -  E item  -  F / Click lantern swap  -  P pause  -  R restart  -  M mute', W / 2, 630);
  ctx.fillStyle = '#ffc857'; ctx.font = '700 17px system-ui, sans-serif';
  ctx.fillText('A lost corner is never lost: light the lantern, steal the place ahead.', W / 2, 668);
}

function handleMenuInput() {
  if (input.wasPressed('ArrowLeft') || input.wasPressed('KeyA')) selectedTrack = (selectedTrack + TRACKS.length - 1) % TRACKS.length;
  if (input.wasPressed('ArrowRight') || input.wasPressed('KeyD')) selectedTrack = (selectedTrack + 1) % TRACKS.length;
  for (let i = 0; i < TRACKS.length; i++) {
    if (input.wasPressed('Digit' + (i + 1))) selectedTrack = i;
  }
  const click = input.clickPoint(W, H);
  if (click) {
    const idx = TRACK_CARDS.findIndex((c) => click.x >= c.x && click.x <= c.x + c.w && click.y >= c.y && click.y <= c.y + c.h);
    if (idx >= 0) { audio.unlock(); startRace(idx); return; }
  }
  if (input.wasPressed('Enter') || input.wasPressed('Space')) { audio.unlock(); startRace(selectedTrack); }
}

let last = performance.now(), accumulator = 0, elapsed = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  elapsed += dt;
  if (input.anyKey()) audio.unlock();
  if (input.wasPressed('KeyM')) audio.toggleMute();

  if (screen === 'menu') {
    handleMenuInput();
    drawMenu(elapsed);
    input.endFrame();
    return;
  }

  if (!frozen) {
    if (input.wasPressed('KeyP') && race.state === 'racing') paused = !paused;
    if (input.wasPressed('KeyR')) { raceSeed += 1; startRace(selectedTrack); }
    if (input.wasPressed('Escape')) { screen = 'menu'; race = null; input.endFrame(); return; }
    if (race.state === 'finished' && (input.wasPressed('Enter'))) { raceSeed += 1; startRace(selectedTrack); }
    if (!paused) {
      accumulator += dt;
      const step = 1 / 60;
      let first = true;
      while (accumulator >= step) {
        const playerInput = first ? input.read() : { ...input.read(), useItem: false, useLantern: false };
        first = false;
        const events = updateRace(race, playerInput, step, []);
        events.forEach((e) => audio.event(e));
        accumulator -= step;
        if (race.state === 'finished') { accumulator = 0; break; }
      }
    }
  }
  const player = race.karts[0];
  const cam = makeCamera(player, W, H, zoom);
  drawWorld(ctx, race, cam, elapsed);
  drawKarts(ctx, race, cam, elapsed);
  if (race.state === 'finished') {
    drawResults(ctx, race, W, H);
  } else {
    drawHud(ctx, race, cam, elapsed, audio.muted);
    if (race.state === 'countdown') drawCountdown(ctx, race, W, H);
  }
  if (paused) drawPause(ctx, W, H);
  audio.update(dt, player.speed / 430, race.state === 'racing' && !paused && !frozen);
  input.endFrame();
}
requestAnimationFrame(frame);
