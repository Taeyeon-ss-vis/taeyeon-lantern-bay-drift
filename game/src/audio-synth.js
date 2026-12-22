// WebAudio synth: engine hum, drift hiss, item chimes, swap sparkle and a
// gentle pentatonic music loop. Starts only after the first user input.
export function createAudio() {
  let ctx = null, master = null, engine = null, engineGain = null, muted = false;
  let musicTimer = 0, noteIndex = 0;
  const SCALE = [262, 294, 330, 392, 440, 523, 587, 659];
  const MELODY = [0, 2, 4, 2, 5, 4, 2, 1, 0, 2, 4, 7, 5, 4, 2, 1];

  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = muted ? 0 : 0.5;
    master.connect(ctx.destination);
    engine = ctx.createOscillator(); engine.type = 'sawtooth'; engine.frequency.value = 70;
    const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 520;
    engineGain = ctx.createGain(); engineGain.gain.value = 0;
    engine.connect(filter); filter.connect(engineGain); engineGain.connect(master);
    engine.start();
    return true;
  }
  function tone(freq, dur, type = 'sine', vol = 0.22, slideTo = null, delay = 0) {
    if (!ctx) return;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator(), gain = ctx.createGain();
    osc.type = type; osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain); gain.connect(master);
    osc.start(t); osc.stop(t + dur + 0.02);
  }
  return {
    unlock: ensure,
    get muted() { return muted; },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.5;
      return muted;
    },
    update(dt, speedRatio, racing) {
      if (!ctx) return;
      engine.frequency.value = 65 + Math.abs(speedRatio) * 165;
      engineGain.gain.value = racing ? 0.035 + Math.abs(speedRatio) * 0.05 : 0;
      musicTimer -= dt;
      if (racing && musicTimer <= 0) {
        musicTimer = 0.34;
        const note = SCALE[MELODY[noteIndex % MELODY.length]];
        tone(note, 0.5, 'triangle', 0.07);
        if (noteIndex % 4 === 0) tone(note / 2, 1.1, 'sine', 0.08);
        noteIndex++;
      }
    },
    event(e) {
      if (!ctx) return;
      if (e.type === 'countBeep') tone(e.n === 0 ? 880 : 440, 0.22, 'square', 0.14);
      if (e.type === 'go') { tone(880, 0.4, 'square', 0.16); tone(1318, 0.5, 'triangle', 0.14, null, 0.08); }
      if (e.type === 'crate' && e.kart.id === 0) { tone(784, 0.14, 'triangle', 0.2); tone(1175, 0.2, 'triangle', 0.2, null, 0.09); }
      if (e.type === 'driftBoost' && e.kart.id === 0) tone(320, 0.4, 'sawtooth', 0.1, 900);
      if (e.type === 'lanternSwap') {
        tone(1046, 0.3, 'sine', 0.22, 1568);
        tone(1568, 0.42, 'triangle', 0.18, 2093, 0.1);
        tone(523, 0.5, 'sine', 0.12, 1046, 0.05);
      }
      if (e.type === 'lanternFizzle' && e.kart.id === 0) tone(220, 0.25, 'sine', 0.14, 160);
      if (e.type === 'spin' && e.kart.id === 0) tone(600, 0.55, 'square', 0.12, 140);
      if (e.type === 'shieldBlock' && e.kart.id === 0) tone(990, 0.25, 'triangle', 0.18, 1320);
      if (e.type === 'bump' && e.kart.id === 0) tone(120, 0.12, 'sine', 0.2, 70);
      if (e.type === 'useItem' && e.kart.id === 0) tone(660, 0.2, 'triangle', 0.18, 990);
      if (e.type === 'lap') { tone(784, 0.2, 'triangle', 0.18); tone(1046, 0.3, 'triangle', 0.18, null, 0.12); }
      if (e.type === 'finish' && e.kart.id === 0) {
        [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.5, 'triangle', 0.2, null, i * 0.14));
      }
    },
  };
}
