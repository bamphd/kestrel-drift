// Screenshot scenes behind ?shot=start|play|chart|end for KESTREL DRIFT. Each
// scene plays the real rules forward from a fresh world with a simple autopilot
// (steer to the nearest unscanned or undocked world, scan in range, brake on
// approach), so the frame is what a real voyage looks like and the same seed
// always gives the same frame.
import { STEP } from './config.js';
import { EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';

const START_SECONDS = 4;
const PLAY_SECONDS = 18;
const CHART_SECONDS = 38;
const END_LIMIT_SECONDS = 600;

function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

function autopilot(world) {
  const state = world.state;
  const ship = state.ship;
  let target = null;
  let bestD = Infinity;
  for (const p of state.planets) {
    if (p.docked) continue;
    const d = Math.hypot(p.x - ship.x, p.y - ship.y);
    if (d < bestD) { bestD = d; target = p; }
  }
  if (state.charted >= 8 || !target) {
    target = { x: state.gate.x, y: state.gate.y, scanned: true };
    bestD = Math.hypot(target.x - ship.x, target.y - ship.y);
  }
  const want = Math.atan2(target.y - ship.y, target.x - ship.x);
  const diff = angleDiff(want, ship.angle);
  const speed = Math.hypot(ship.vx, ship.vy);
  return {
    thrust: Math.abs(diff) < 0.5 && bestD > 130,
    left: diff < -0.08,
    right: diff > 0.08,
    brake: bestD < 170 && speed > 70,
    scan: bestD < 330 && !target.scanned,
  };
}

function fly(world, seconds) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    const input = autopilot(world);
    const events = world.step(STEP, input, false);
    if (events & EVENT_OVER) break;
  }
}

export function stageShot(name, world) {
  world.reset();
  if (name === 'play') {
    fly(world, PLAY_SECONDS);
    return { screen: SCREEN_PLAY, best: world.state.data };
  }
  if (name === 'chart') {
    fly(world, CHART_SECONDS);
    return { screen: SCREEN_PLAY, best: world.state.data };
  }
  if (name === 'end') {
    fly(world, END_LIMIT_SECONDS);
    return { screen: world.state.won ? SCREEN_WIN : SCREEN_OVER, best: world.state.data };
  }
  for (let i = 0; i < START_SECONDS / STEP; i += 1) {
    world.step(STEP, { thrust: false, left: false, right: false, brake: false, scan: false }, true);
  }
  return { screen: SCREEN_TITLE, best: 0 };
}
