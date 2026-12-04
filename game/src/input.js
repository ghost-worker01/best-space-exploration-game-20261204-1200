// Keyboard and mouse: WASD or arrows thrust, Space brakes, E scans, P pauses,
// Enter starts, R restarts, 1-4 buy upgrades at a dock, F refuels, X sells cargo.
// A mouse click sets a waypoint the skiff steers toward on its own; clicking a site
// sets the waypoint on that site. The canvas reports its own logical coordinates.
import { FIELD } from './config.js';

/** Keys the game listens to, so the page never scrolls while playing. */
const HANDLED = new Set([
  'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' ',
  'w', 'a', 's', 'd', 'W', 'A', 'S', 'D', 'e', 'E', 'p', 'P', 'f', 'F', 'x', 'X', 'r', 'R', 'Enter',
  '1', '2', '3', '4',
]);

/**
 * Attach input to the canvas. Returns an object the loop reads every frame:
 * thrustX/thrustY, brake, scan (held), waypoint, and one-shot flags the loop
 * consumes (confirm, pause, restart, refuel, sell, buyKey) — each flag clears when read.
 */
export function createInput(canvas) {
  const keys = new Set();
  const state = {
    thrustX: 0,
    thrustY: 0,
    brake: false,
    scan: false,
    waypoint: null,
    confirm: false,
    pause: false,
    restart: false,
    refuel: false,
    sell: false,
    buyKey: null,
  };
  let scale = 1;
  let offsetX = 0;
  let offsetY = 0;

  /** Tell input how the 1280x720 field maps onto the canvas on screen. */
  function setViewport(rect) {
    scale = Math.min(rect.width / FIELD.width, rect.height / FIELD.height);
    offsetX = (rect.width - FIELD.width * scale) / 2;
    offsetY = (rect.height - FIELD.height * scale) / 2;
  }

  function keyDown(event) {
    if (!HANDLED.has(event.key)) return;
    event.preventDefault();
    if (event.repeat) return;
    keys.add(event.key.length === 1 ? event.key.toLowerCase() : event.key);
    if (event.key === 'Enter') state.confirm = true;
    if (event.key === 'p' || event.key === 'P') state.pause = true;
    if (event.key === 'r' || event.key === 'R') state.restart = true;
    if (event.key === 'f' || event.key === 'F') state.refuel = true;
    if (event.key === 'x' || event.key === 'X') state.sell = true;
    if (event.key >= '1' && event.key <= '4') state.buyKey = event.key;
  }
  function keyUp(event) {
    keys.delete(event.key.length === 1 ? event.key.toLowerCase() : event.key);
  }
  function mouseDown(event) {
    const rect = canvas.getBoundingClientRect();
    setViewport(rect);
    const x = (event.clientX - rect.left - offsetX) / scale;
    const y = (event.clientY - rect.top - offsetY) / scale;
    state.waypoint = { x, y };
  }
  function blur() {
    keys.clear();
  }

  window.addEventListener('keydown', keyDown);
  window.addEventListener('keyup', keyUp);
  window.addEventListener('blur', blur);
  canvas.addEventListener('mousedown', mouseDown);

  /** Read the held keys into thrust and brake, and clear one-shot flags. */
  function poll() {
    let x = 0;
    let y = 0;
    if (keys.has('a') || keys.has('ArrowLeft')) x -= 1;
    if (keys.has('d') || keys.has('ArrowRight')) x += 1;
    if (keys.has('w') || keys.has('ArrowUp')) y -= 1;
    if (keys.has('s') || keys.has('ArrowDown')) y += 1;
    state.thrustX = x;
    state.thrustY = y;
    state.brake = keys.has(' ');
    state.scan = keys.has('e');
    const flags = {
      confirm: state.confirm,
      pause: state.pause,
      restart: state.restart,
      refuel: state.refuel,
      sell: state.sell,
      buyKey: state.buyKey,
    };
    state.confirm = false;
    state.pause = false;
    state.restart = false;
    state.refuel = false;
    state.sell = false;
    state.buyKey = null;
    return flags;
  }

  return { state, poll, setViewport };
}
