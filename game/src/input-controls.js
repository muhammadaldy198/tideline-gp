// Keyboard, mouse and touch input. Mouse steering: hold and point where
// the car should go; the wheel of the car follows the pointer.
const held = new Set();
let pointer = null;

export function installInput(canvas, onAction) {
  window.addEventListener('keydown', (event) => {
    const key = event.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) event.preventDefault();
    if (!event.repeat) onAction(key);
    held.add(key);
  });
  window.addEventListener('keyup', (event) => held.delete(event.key.toLowerCase()));
  canvas.addEventListener('pointerdown', (event) => {
    pointer = pointerPosition(canvas, event);
    onAction('pointer');
  });
  canvas.addEventListener('pointermove', (event) => {
    if (pointer) pointer = pointerPosition(canvas, event);
  });
  window.addEventListener('pointerup', () => { pointer = null; });
  document.querySelectorAll('[data-hold]').forEach((button) => {
    const name = button.getAttribute('data-hold');
    button.addEventListener('pointerdown', (event) => { event.preventDefault(); held.add(`touch:${name}`); });
    button.addEventListener('pointerup', () => held.delete(`touch:${name}`));
    button.addEventListener('pointerleave', () => held.delete(`touch:${name}`));
  });
}

function pointerPosition(canvas, event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * canvas.width,
    y: ((event.clientY - rect.top) / rect.height) * canvas.height,
  };
}

export function readPlayerInput(carScreen, carAngle) {
  const input = { gas: 0, brake: 0, steer: 0, handbrake: false, nitro: false };
  if (held.has('arrowup') || held.has('w') || held.has('touch:gas')) input.gas = 1;
  if (held.has('arrowdown') || held.has('s') || held.has('touch:brake')) input.brake = 1;
  if (held.has('arrowleft') || held.has('a') || held.has('touch:left')) input.steer -= 1;
  if (held.has('arrowright') || held.has('d') || held.has('touch:right')) input.steer += 1;
  if (held.has(' ') || held.has('touch:brake') && held.has('touch:gas')) input.handbrake = true;
  if (held.has('shift') || held.has('touch:nitro')) input.nitro = true;
  if (pointer && carScreen) {
    const wanted = Math.atan2(pointer.y - carScreen.y, pointer.x - carScreen.x);
    let error = wanted - carAngle;
    while (error > Math.PI) error -= Math.PI * 2;
    while (error < -Math.PI) error += Math.PI * 2;
    input.steer = Math.max(-1, Math.min(1, error * 2.2));
    if (Math.abs(error) < 1.15) input.gas = 1;
    else input.brake = 0.7;
  }
  return input;
}

export function clearHeldKeys() {
  held.clear();
  pointer = null;
}
