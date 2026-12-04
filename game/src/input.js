// Keyboard and pointer input for KESTREL DRIFT. Held keys give thrust, turn and
// brake; one-shot presses (scan, confirm, pause, target cycle) are queued as bit
// flags and taken once by the loop, so a press between two frames is never lost
// and never counted twice. Mouse: click a planet on the chart to set course.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_SCAN = 4;
export const ACTION_CYCLE = 8;

const THRUST = new Set(['KeyW', 'ArrowUp']);
const BRAKE = new Set(['KeyS', 'ArrowDown']);
const LEFT = new Set(['KeyA', 'ArrowLeft']);
const RIGHT = new Set(['KeyD', 'ArrowRight']);
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const SCAN = new Set(['KeyE', 'KeyF']);
const CYCLE = new Set(['Tab', 'KeyQ']);

export function createInput(target) {
  const held = { thrust: false, brake: false, left: false, right: false };
  let actions = 0;
  let click = null;

  window.addEventListener('keydown', (event) => {
    if (THRUST.has(event.code)) held.thrust = true;
    else if (BRAKE.has(event.code)) held.brake = true;
    else if (LEFT.has(event.code)) held.left = true;
    else if (RIGHT.has(event.code)) held.right = true;
    else if (CONFIRM.has(event.code)) { if (!event.repeat) actions |= ACTION_CONFIRM; }
    else if (PAUSE.has(event.code)) { if (!event.repeat) actions |= ACTION_PAUSE; }
    else if (SCAN.has(event.code)) { if (!event.repeat) actions |= ACTION_SCAN; }
    else if (CYCLE.has(event.code)) { if (!event.repeat) actions |= ACTION_CYCLE; }
    else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (THRUST.has(event.code)) held.thrust = false;
    else if (BRAKE.has(event.code)) held.brake = false;
    else if (LEFT.has(event.code)) held.left = false;
    else if (RIGHT.has(event.code)) held.right = false;
  });
  window.addEventListener('blur', () => {
    held.thrust = false; held.brake = false; held.left = false; held.right = false;
  });
  target.addEventListener('pointerdown', (event) => {
    const rect = target.getBoundingClientRect();
    click = {
      x: (event.clientX - rect.left) / rect.width,
      y: (event.clientY - rect.top) / rect.height,
    };
    actions |= ACTION_CONFIRM;
  });

  return {
    /** Held controls for this frame. */
    held() {
      return held;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** Last click as 0..1 fractions of the canvas, or null. Consumed once. */
    takeClick() {
      const c = click;
      click = null;
      return c;
    },
  };
}
