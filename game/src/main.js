// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The game moves between four screens: title, play, paused and game over.
//
// ?seed=N fixes the star map. ?shot=start|play|end (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, resetWorld, stepWorld, worldScore } from './world.js';
import { createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';
import { buyFuel, buyUpgrade, sellAllCargo } from './economy.js';
import { addLog } from './discoveries.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes and each hit.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    resetWorld(world);
    accumulator = 0;
    screen = SCREEN_PLAY;
    addLog(world.discoveries, 'Expedition launched from Halcyon Gate. Chart all 9 lanterns before Sol 12.');
    announce('Playing. Chart all nine lanterns before Sol 12 ends.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    const score = worldScore(world);
    if (score > best) {
      best = score;
      saveBest(best);
    }
    announce(`Expedition over. Score ${score}. Best ${best}.`);
  }

  function frame(now) {
    const elapsed = Math.min(MAX_FRAME, (now - last) / 1000);
    last = now;
    const flags = input.poll();
    if (flags.confirm && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startGame();
    if (flags.restart && screen === SCREEN_OVER) startGame();
    if (flags.pause && (screen === SCREEN_PLAY || screen === SCREEN_PAUSED)) {
      screen = screen === SCREEN_PLAY ? SCREEN_PAUSED : SCREEN_PLAY;
    }
    if (screen === SCREEN_PLAY) {
      const drive = {
        thrustX: input.state.thrustX,
        thrustY: input.state.thrustY,
        brake: input.state.brake,
        waypoint: input.state.waypoint,
      };
      const actions = { scan: input.state.scan };
      accumulator += elapsed;
      let stepped = false;
      while (accumulator >= STEP) {
        stepWorld(world, drive, actions);
        accumulator -= STEP;
        stepped = true;
        if (world.over) break;
      }
      if (stepped && world.ship.dockedAt) {
        if (flags.refuel) {
          const pumped = buyFuel(world.ledger, world.ship, 100);
          if (pumped > 0) addLog(world.discoveries, `Refuelled ${pumped} units at ${world.ship.dockedAt.name}.`);
        }
        if (flags.sell) {
          const paid = sellAllCargo(world.ledger);
          if (paid > 0) addLog(world.discoveries, `Sold cargo for ${paid} credits at ${world.ship.dockedAt.name}.`);
        }
        if (flags.buyKey) {
          const upgrade = buyUpgrade(world.ledger, world.ship, ['engine', 'tank', 'scanner', 'cargo'][Number(flags.buyKey) - 1]);
          if (upgrade) addLog(world.discoveries, `Installed ${upgrade.name}.`);
        }
      }
      if (world.over) endGame();
    }
    renderer.draw(world, screen, best);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
