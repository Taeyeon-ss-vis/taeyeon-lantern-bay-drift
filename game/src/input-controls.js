// Keyboard and mouse input. Edge-triggered actions are consumed once per frame.
export function createInput(canvas) {
  const keys = new Set();
  const pressed = new Set();
  let mouseSteer = 0, mouseActive = false;
  const GAME_KEYS = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'];
  window.addEventListener('keydown', (e) => {
    if (GAME_KEYS.includes(e.code)) e.preventDefault();
    if (!e.repeat) pressed.add(e.code);
    keys.add(e.code);
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('blur', () => keys.clear());
  canvas.addEventListener('pointermove', (e) => {
    const rect = canvas.getBoundingClientRect();
    mouseSteer = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
    mouseActive = true;
  });
  canvas.addEventListener('pointerdown', (e) => {
    pressed.add('MouseClick');
    const rect = canvas.getBoundingClientRect();
    pressed.add('ClickX:' + Math.round((e.clientX - rect.left) / rect.width * 1000));
    pressed.add('ClickY:' + Math.round((e.clientY - rect.top) / rect.height * 1000));
  });
  canvas.addEventListener('pointerleave', () => { mouseActive = false; });
  const down = (...codes) => codes.some((c) => keys.has(c));
  return {
    read() {
      let steer = (down('ArrowRight', 'KeyD') ? 1 : 0) - (down('ArrowLeft', 'KeyA') ? 1 : 0);
      if (steer === 0 && mouseActive && Math.abs(mouseSteer) > 0.22) {
        steer = Math.max(-1, Math.min(1, mouseSteer * 1.4));
      }
      const input = {
        steer,
        throttle: down('ArrowUp', 'KeyW'),
        brake: down('ArrowDown', 'KeyS'),
        drift: down('ShiftLeft', 'ShiftRight', 'Space'),
        useItem: pressed.has('KeyE'),
        useLantern: pressed.has('KeyF') || pressed.has('MouseClick'),
      };
      return input;
    },
    wasPressed: (code) => pressed.has(code),
    clickPoint(w, h) {
      for (const code of pressed) {
        if (code.startsWith('ClickX:')) {
          const x = Number(code.slice(7)) / 1000 * w;
          const yCode = [...pressed].find((c) => c.startsWith('ClickY:'));
          const y = yCode ? Number(yCode.slice(7)) / 1000 * h : 0;
          return { x, y };
        }
      }
      return null;
    },
    anyKey: () => pressed.size > 0,
    endFrame: () => pressed.clear(),
  };
}
