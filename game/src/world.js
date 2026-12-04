// KESTREL DRIFT rules and state, with no drawing and no browser in it: the ship,
// the chart of planets, thrust and drift, fuel, scanning, docking, the discovery
// log, beacons and the far gate. step() advances one fixed step and returns what
// happened as bit flags, so the caller can react without the world knowing about
// screens or sound.
import { GOAL, PLANET_KINDS, PLANET_NAMES, SHIP, START, WORLD } from './config.js';

export const EVENT_SCAN = 1;
export const EVENT_DOCK = 2;
export const EVENT_BEACON = 4;
export const EVENT_WIN = 8;
export const EVENT_OVER = 16;
export const EVENT_HAZARD = 32;

const LOG_MAX = 7;

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function createWorld(random) {
  const ship = { x: 300, y: 300, vx: 0, vy: 0, angle: 0, thrusting: false, braking: false };
  const planets = [];
  const log = [];
  const state = {
    ship, planets, log,
    fuel: START.fuel, hull: START.hull, data: START.data,
    charted: 0, elapsed: 0, scanPulse: 0, scanCd: 0, dockedAt: -1,
    target: -1, won: false, over: false,
    gate: { x: WORLD.width - 260, y: WORLD.height - 260 },
    camX: 0, camY: 0, message: '', messageT: 0,
  };

  function pushLog(text) {
    log.push(text);
    if (log.length > LOG_MAX) log.shift();
  }

  function layoutChart() {
    planets.length = 0;
    for (let i = 0; i < PLANET_NAMES.length; i += 1) {
      const spec = PLANET_KINDS[i % PLANET_KINDS.length];
      let x = 0;
      let y = 0;
      let ok = false;
      for (let tries = 0; tries < 40 && !ok; tries += 1) {
        x = 260 + random() * (WORLD.width - 520);
        y = 260 + random() * (WORLD.height - 520);
        ok = Math.hypot(x - ship.x, y - ship.y) > 420;
        for (const p of planets) {
          if (Math.hypot(x - p.x, y - p.y) < 460) { ok = false; break; }
        }
      }
      planets.push({
        name: PLANET_NAMES[i], kind: spec.kind, label: spec.label,
        x, y, r: 34 + random() * 30, seed: Math.floor(random() * 1e9),
        scanned: false, docked: false, beacon: i < GOAL.beacons,
        fuel: spec.fuel, data: spec.data, hull: spec.hull,
      });
    }
  }

  function reset() {
    ship.x = 300; ship.y = 300; ship.vx = 0; ship.vy = 0; ship.angle = -0.6;
    ship.thrusting = false; ship.braking = false;
    state.fuel = START.fuel; state.hull = START.hull; state.data = START.data;
    state.charted = 0; state.elapsed = 0; state.scanPulse = 0; state.dockedAt = -1;
    state.target = -1; state.won = false; state.over = false;
    state.message = ''; state.messageT = 0;
    log.length = 0;
    layoutChart();
    pushLog('Left Kestrel Prime dock. Chart 8 beacons, then reach the Far Gate.');
    pushLog('Burn sparingly: every thrust costs fuel. Scan before you dock.');
  }

  function nearestPlanet(range) {
    let best = -1;
    let bestD = range;
    for (let i = 0; i < planets.length; i += 1) {
      const d = Math.hypot(planets[i].x - ship.x, planets[i].y - ship.y);
      if (d < bestD) { bestD = d; best = i; }
    }
    return best;
  }

  function scan() {
    if (state.fuel < SHIP.scanFuel || state.over || state.scanCd > 0) return 0;
    state.scanCd = 0.9;
    state.fuel -= SHIP.scanFuel;
    state.scanPulse = 1;
    const i = nearestPlanet(SHIP.scanRange);
    if (i < 0) {
      pushLog('Scan: empty dark. No world in range.');
      return EVENT_SCAN;
    }
    const p = planets[i];
    if (p.scanned) {
      pushLog(`Scan: ${p.name} already charted.`);
      return EVENT_SCAN;
    }
    p.scanned = true;
    state.data += Math.round(p.data / 4);
    pushLog(`Scan: ${p.name}, ${p.label}. Dock for +${p.fuel} fuel, +${p.data} data.`);
    return EVENT_SCAN;
  }

  function dock(i) {
    const p = planets[i];
    if (!p.scanned || p.docked) return 0;
    p.docked = true;
    state.dockedAt = i;
    state.fuel = clamp(state.fuel + p.fuel, 0, 140);
    state.hull = clamp(state.hull + p.hull, 0, 120);
    state.data += p.data;
    let events = EVENT_DOCK;
    pushLog(`Docked at ${p.name}: +${p.fuel} fuel, +${p.data} data${p.hull ? `, hull ${p.hull > 0 ? '+' : ''}${p.hull}` : ''}.`);
    if (p.beacon) {
      state.charted += 1;
      events |= EVENT_BEACON;
      pushLog(`Beacon charted ${state.charted}/${GOAL.beacons}.`);
      if (state.charted >= GOAL.beacons) pushLog('All beacons charted. The Far Gate is open — fly to it.');
    }
    if (p.kind === 'storm') {
      events |= EVENT_HAZARD;
      pushLog('Storm shear chewed the hull on approach.');
    }
    return events;
  }

  /**
   * One fixed step. input: {thrust, left, right, brake, scan, targetAngle}.
   * With `harmless` set (title backdrop) the ship drifts but nothing is spent.
   */
  function step(dt, input, harmless) {
    let events = 0;
    state.elapsed += dt;
    if (state.scanPulse > 0) state.scanPulse = Math.max(0, state.scanPulse - dt * 1.4);
    if (state.scanCd > 0) state.scanCd = Math.max(0, state.scanCd - dt);
    if (state.messageT > 0) state.messageT = Math.max(0, state.messageT - dt);

    if (!harmless && !state.over) {
      if (input.left) ship.angle -= SHIP.turnRate * dt;
      if (input.right) ship.angle += SHIP.turnRate * dt;
      ship.thrusting = Boolean(input.thrust) && state.fuel > 0;
      ship.braking = Boolean(input.brake);
      if (ship.thrusting) {
        ship.vx += Math.cos(ship.angle) * SHIP.thrust * dt;
        ship.vy += Math.sin(ship.angle) * SHIP.thrust * dt;
        state.fuel = Math.max(0, state.fuel - SHIP.fuelPerSecond * dt);
      }
      if (input.scan) events |= scan();
    } else {
      ship.thrusting = false;
      ship.braking = false;
    }

    const drag = ship.braking ? SHIP.brakeDrag : SHIP.drag;
    ship.vx *= drag;
    ship.vy *= drag;
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > SHIP.maxSpeed) {
      ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
      ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
    }
    ship.x = clamp(ship.x + ship.vx * dt, 40, WORLD.width - 40);
    ship.y = clamp(ship.y + ship.vy * dt, 40, WORLD.height - 40);

    if (!harmless && !state.over) {
      const i = nearestPlanet(SHIP.dockRange);
      if (i >= 0 && planets[i].scanned && !planets[i].docked) events |= dock(i);
      const gateD = Math.hypot(state.gate.x - ship.x, state.gate.y - ship.y);
      if (state.charted >= GOAL.beacons && gateD < 120) {
        state.won = true;
        state.over = true;
        state.data += 500;
        pushLog('Far Gate crossed. The chart is complete.');
        events |= EVENT_WIN | EVENT_OVER;
      } else if (state.hull <= 0) {
        state.over = true;
        pushLog('Hull failed. The drift keeps the ship.');
        events |= EVENT_OVER;
      } else if (state.fuel <= 0 && speed < 6) {
        state.over = true;
        pushLog('Tanks dry and way lost. Stranded in the dark.');
        events |= EVENT_OVER;
      }
    }
    return events;
  }

  function setTarget(index) {
    state.target = index;
    if (index >= 0 && planets[index]) pushLog(`Course set: ${planets[index].name}.`);
  }

  reset();
  return { state, reset, step, setTarget, nearestPlanet };
}
