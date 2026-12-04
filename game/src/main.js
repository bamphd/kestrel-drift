// Boot and the one loop for KESTREL DRIFT: input is read every frame, the world
// advances in fixed 1/60 s steps, and the renderer paints what is there. Screens:
// title, play, paused, win and game over.
//
// ?seed=N fixes the chart. ?shot=start|play|chart|end (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets window.__shotReady.
import { BEST_KEY, STEP, VIEW, WORLD } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_BEACON, EVENT_DOCK, EVENT_HAZARD, EVENT_OVER, EVENT_SCAN, EVENT_WIN } from './world.js';
import { ACTION_CONFIRM, ACTION_CYCLE, ACTION_PAUSE, ACTION_SCAN, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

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
    // Storage can be off (private windows): the best then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best);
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
  let scanQueued = false;

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    audio.unlock();
    announce('Playing. Chart 8 beacons, then reach the Far Gate.');
  }

  function endGame(won) {
    screen = won ? SCREEN_WIN : SCREEN_OVER;
    audio.setThrust(false);
    if (won) audio.win(); else audio.over();
    if (world.state.data > best) {
      best = world.state.data;
      saveBest(best);
    }
    announce(`${won ? 'Chart complete' : 'Game over'}. Data ${world.state.data}. Best ${best}.`);
  }

  function cycleTarget() {
    const planets = world.state.planets;
    let next = world.state.target;
    for (let k = 0; k < planets.length; k += 1) {
      next = (next + 1) % planets.length;
      if (!planets[next].docked) break;
    }
    world.setTarget(next);
  }

  function pickByClick(click) {
    const wx = world.state.camX + click.x * VIEW.width;
    const wy = world.state.camY + click.y * VIEW.height;
    let bestI = -1;
    let bestD = 160;
    for (let i = 0; i < world.state.planets.length; i += 1) {
      const p = world.state.planets[i];
      const d = Math.hypot(p.x - wx, p.y - wy);
      if (d < bestD) { bestD = d; bestI = i; }
    }
    if (bestI >= 0) world.setTarget(bestI);
    void WORLD;
  }

  function handleActions() {
    const actions = input.takeActions();
    const click = input.takeClick();
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER || screen === SCREEN_WIN)) {
      startGame();
      return;
    }
    if (screen === SCREEN_PLAY && click) pickByClick(click);
    if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      audio.setThrust(false);
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
    if (actions & ACTION_SCAN && screen === SCREEN_PLAY) scanQueued = true;
    if (actions & ACTION_CYCLE && screen === SCREEN_PLAY) cycleTarget();
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, { thrust: false, left: false, right: false, brake: false, scan: false }, true);
      return;
    }
    const held = input.held();
    const frameInput = { thrust: held.thrust, left: held.left, right: held.right, brake: held.brake, scan: scanQueued };
    scanQueued = false;
    const events = world.step(STEP, frameInput, false);
    audio.setThrust(world.state.ship.thrusting);
    if (events & EVENT_SCAN) audio.scan();
    if (events & EVENT_DOCK) audio.dock();
    if (events & EVENT_BEACON) audio.beacon();
    if (events & EVENT_HAZARD) audio.hazard();
    if (events & EVENT_WIN) endGame(true);
    else if (events & EVENT_OVER) endGame(false);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      audio.setThrust(false);
      announce('Paused.');
    }
  });

  announce('Kestrel Drift. Press Space or click to launch.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
