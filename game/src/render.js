// Drawing only for KESTREL DRIFT: the world's state and the current screen in,
// pixels out. A 1280x720 logical view scaled to the window; the camera follows
// the ship across a larger chart. Starfield parallax, nebula washes, shaded
// planets with rings and labels, a recognisable ship silhouette with thrust
// flame, scan ring, course line, minimap, resource HUD and the discovery log.
// Text that holds a number is rebuilt only when the number changes.
import { FONT, GOAL, PALETTE, VIEW, WORLD } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';

function cachedLabel(prefix) {
  let value = null;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

function mulberry(seed) {
  let a = seed | 0;
  return function next() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const fuelLabel = cachedLabel('FUEL ');
  const hullLabel = cachedLabel('HULL ');
  const dataLabel = cachedLabel('DATA ');
  const beaconLabel = cachedLabel('BEACONS ');

  const stars = [];
  {
    const rnd = mulberry(424242);
    for (let i = 0; i < 260; i += 1) {
      stars.push({ x: rnd() * WORLD.width, y: rnd() * WORLD.height, r: 0.6 + rnd() * 1.8, tw: rnd() * 6.28 });
    }
  }

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / VIEW.width, height / VIEW.height);
    view.x = (width - VIEW.width * view.scale) / 2;
    view.y = (height - VIEW.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align, bold) {
    const key = `${bold ? 'b' : ''}${size}`;
    if (!fonts.has(key)) fonts.set(key, `${bold ? '700 ' : ''}${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align || 'left';
    context.fillText(value, x, y);
  }

  function panel(x, y, w, h) {
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, w, h);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 1.5;
    context.strokeRect(x, y, w, h);
  }

  function drawSpace(state) {
    const camX = state.camX;
    const camY = state.camY;
    context.fillStyle = PALETTE.void;
    context.fillRect(0, 0, VIEW.width, VIEW.height);
    const g = context.createRadialGradient(VIEW.width * 0.3, VIEW.height * 0.3, 60, VIEW.width * 0.3, VIEW.height * 0.3, 700);
    g.addColorStop(0, PALETTE.nebulaA);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    context.fillStyle = g;
    context.fillRect(0, 0, VIEW.width, VIEW.height);
    const g2 = context.createRadialGradient(VIEW.width * 0.8, VIEW.height * 0.75, 40, VIEW.width * 0.8, VIEW.height * 0.75, 620);
    g2.addColorStop(0, PALETTE.nebulaB);
    g2.addColorStop(1, 'rgba(0,0,0,0)');
    context.fillStyle = g2;
    context.fillRect(0, 0, VIEW.width, VIEW.height);

    for (const s of stars) {
      const sx = s.x - camX * 0.6;
      const sy = s.y - camY * 0.6;
      const wx = ((sx % VIEW.width) + VIEW.width) % VIEW.width;
      const wy = ((sy % VIEW.height) + VIEW.height) % VIEW.height;
      const tw = 0.55 + 0.45 * Math.sin(state.elapsed * 2 + s.tw);
      context.globalAlpha = tw;
      context.fillStyle = PALETTE.star;
      context.beginPath();
      context.arc(wx, wy, s.r, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
  }

  function drawPlanet(p, sx, sy, state) {
    const idx = ['garden', 'ice', 'forge', 'ruin', 'depot', 'storm'].indexOf(p.kind);
    const base = PALETTE.planet[idx < 0 ? 0 : idx];
    const halo = context.createRadialGradient(sx, sy, p.r * 0.8, sx, sy, p.r * 2.1);
    halo.addColorStop(0, 'rgba(255,255,255,0.10)');
    halo.addColorStop(0.55, 'rgba(140,180,255,0.07)');
    halo.addColorStop(1, 'rgba(0,0,0,0)');
    context.fillStyle = halo;
    context.beginPath();
    context.arc(sx, sy, p.r * 2.1, 0, Math.PI * 2);
    context.fill();
    const grad = context.createRadialGradient(sx - p.r * 0.35, sy - p.r * 0.35, p.r * 0.15, sx, sy, p.r);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.25, base);
    grad.addColorStop(1, '#101828');
    context.fillStyle = grad;
    context.beginPath();
    context.arc(sx, sy, p.r, 0, Math.PI * 2);
    context.fill();
    const rnd = mulberry(p.seed);
    context.fillStyle = 'rgba(255,255,255,0.18)';
    for (let i = 0; i < 4; i += 1) {
      const a = rnd() * 6.28;
      const d = rnd() * p.r * 0.6;
      context.beginPath();
      context.arc(sx + Math.cos(a) * d, sy + Math.sin(a) * d, 3 + rnd() * 7, 0, Math.PI * 2);
      context.fill();
    }
    if (p.kind === 'ice' || p.kind === 'storm') {
      context.strokeStyle = 'rgba(220,240,255,0.55)';
      context.lineWidth = 3;
      context.beginPath();
      context.ellipse(sx, sy, p.r * 1.55, p.r * 0.42, -0.35, 0, Math.PI * 2);
      context.stroke();
    }
    if (p.beacon && !p.docked) {
      context.strokeStyle = PALETTE.beacon;
      context.lineWidth = 2;
      context.setLineDash([6, 6]);
      context.beginPath();
      context.arc(sx, sy, p.r + 12 + Math.sin(state.elapsed * 2.4) * 3, 0, Math.PI * 2);
      context.stroke();
      context.setLineDash([]);
    }
    context.textBaseline = 'top';
    text(p.name.toUpperCase(), sx, sy + p.r + 8, 15, PALETTE.text, 'center', true);
    text(p.scanned ? `${p.label} · +${p.fuel}F +${p.data}D` : 'UNSCANNED', sx, sy + p.r + 28, 12, p.scanned ? PALETTE.data : PALETTE.muted, 'center');
    if (p.docked) text('CHARTED ✓', sx, sy + p.r + 44, 12, PALETTE.beacon, 'center', true);
  }

  function drawShip(state) {
    const ship = state.ship;
    const sx = ship.x - state.camX;
    const sy = ship.y - state.camY;
    context.save();
    context.translate(sx, sy);
    context.rotate(ship.angle);
    if (ship.thrusting) {
      const fl = 18 + Math.sin(state.elapsed * 40) * 5;
      context.fillStyle = PALETTE.flame;
      context.beginPath();
      context.moveTo(-14, -5);
      context.lineTo(-14 - fl, 0);
      context.lineTo(-14, 5);
      context.closePath();
      context.fill();
    }
    context.fillStyle = PALETTE.ship;
    context.beginPath();
    context.moveTo(20, 0);
    context.lineTo(-8, -11);
    context.lineTo(-14, 0);
    context.lineTo(-8, 11);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.shipDark;
    context.fillRect(-10, -3, 12, 6);
    context.fillStyle = '#eaf6ff';
    context.beginPath();
    context.arc(7, 0, 4, 0, Math.PI * 2);
    context.fill();
    context.restore();
    if (state.scanPulse > 0) {
      context.strokeStyle = `rgba(79,227,193,${state.scanPulse * 0.8})`;
      context.lineWidth = 3;
      context.beginPath();
      context.arc(sx, sy, (1 - state.scanPulse) * 340 + 20, 0, Math.PI * 2);
      context.stroke();
    }
  }

  function drawGate(state) {
    const sx = state.gate.x - state.camX;
    const sy = state.gate.y - state.camY;
    if (sx < -160 || sy < -160 || sx > VIEW.width + 160 || sy > VIEW.height + 160) return;
    const open = state.charted >= GOAL.beacons;
    context.strokeStyle = PALETTE.gate;
    context.lineWidth = 4;
    context.beginPath();
    context.arc(sx, sy, 56 + Math.sin(state.elapsed * 2) * 5, 0, Math.PI * 2);
    context.stroke();
    context.strokeStyle = open ? PALETTE.beacon : 'rgba(255,93,143,0.4)';
    context.lineWidth = 2;
    context.beginPath();
    context.arc(sx, sy, 40, 0, Math.PI * 2);
    context.stroke();
    context.textBaseline = 'top';
    text('FAR GATE', sx, sy + 66, 16, PALETTE.gate, 'center', true);
    text(open ? 'OPEN — FLY THROUGH' : `LOCKED · ${state.charted}/${GOAL.beacons}`, sx, sy + 88, 12, PALETTE.muted, 'center');
  }

  function drawCourse(state) {
    if (state.target < 0 || !state.planets[state.target]) return;
    const p = state.planets[state.target];
    const sx = state.ship.x - state.camX;
    const sy = state.ship.y - state.camY;
    const tx = p.x - state.camX;
    const ty = p.y - state.camY;
    context.strokeStyle = 'rgba(79,227,193,0.6)';
    context.lineWidth = 2;
    context.setLineDash([8, 8]);
    context.beginPath();
    context.moveTo(sx, sy);
    context.lineTo(tx, ty);
    context.stroke();
    context.setLineDash([]);
    const d = Math.round(Math.hypot(p.x - state.ship.x, p.y - state.ship.y));
    text(`${p.name} · ${d} m`, (sx + tx) / 2, (sy + ty) / 2 - 10, 13, PALETTE.data, 'center', true);
  }

  function bar(x, y, w, frac, color) {
    context.fillStyle = 'rgba(255,255,255,0.12)';
    context.fillRect(x, y, w, 10);
    context.fillStyle = color;
    context.fillRect(x, y, Math.max(0, Math.min(1, frac)) * w, 10);
  }

  function drawHud(state) {
    panel(16, 14, 330, 118);
    context.textBaseline = 'top';
    text('KESTREL DRIFT', 30, 24, 17, PALETTE.ship, 'left', true);
    text(fuelLabel(Math.round(state.fuel)), 30, 50, 16, state.fuel < 20 ? PALETTE.warn : PALETTE.fuel, 'left', true);
    bar(110, 54, 200, state.fuel / 140, PALETTE.fuel);
    text(hullLabel(Math.round(state.hull)), 30, 74, 16, PALETTE.hull, 'left', true);
    bar(110, 78, 200, state.hull / 120, PALETTE.hull);
    text(dataLabel(state.data), 30, 98, 16, PALETTE.data, 'left', true);
    text(beaconLabel(`${state.charted}/${GOAL.beacons}`), 190, 98, 16, PALETTE.beacon, 'left', true);

    panel(VIEW.width - 236, 14, 220, 168);
    const mx = VIEW.width - 226;
    const my = 24;
    const mw = 200;
    const mh = 148;
    context.fillStyle = '#08101f';
    context.fillRect(mx, my, mw, mh);
    context.strokeStyle = PALETTE.panelEdge;
    context.strokeRect(mx, my, mw, mh);
    for (const p of state.planets) {
      const px = mx + (p.x / WORLD.width) * mw;
      const py = my + (p.y / WORLD.height) * mh;
      context.fillStyle = p.docked ? PALETTE.beacon : p.beacon ? PALETTE.ship : PALETTE.muted;
      context.beginPath();
      context.arc(px, py, p.docked ? 3.4 : 2.6, 0, Math.PI * 2);
      context.fill();
    }
    context.fillStyle = PALETTE.gate;
    context.fillRect(mx + (state.gate.x / WORLD.width) * mw - 3, my + (state.gate.y / WORLD.height) * mh - 3, 6, 6);
    context.fillStyle = '#ffffff';
    context.beginPath();
    context.arc(mx + (state.ship.x / WORLD.width) * mw, my + (state.ship.y / WORLD.height) * mh, 3.6, 0, Math.PI * 2);
    context.fill();
    text('CHART', mx + 4, my + 4, 11, PALETTE.muted, 'left', true);

    panel(16, VIEW.height - 196, 560, 180);
    text('DISCOVERY LOG', 30, VIEW.height - 186, 14, PALETTE.data, 'left', true);
    const lines = state.log.slice(-6);
    for (let i = 0; i < lines.length; i += 1) {
      const line = lines[i].length > 74 ? `${lines[i].slice(0, 73)}…` : lines[i];
      text(line, 30, VIEW.height - 160 + i * 22, 13, i === lines.length - 1 ? PALETTE.text : PALETTE.muted, 'left');
    }

    text('W thrust · A/D turn · S brake · E scan · Q course · P pause', VIEW.width - 16, VIEW.height - 30, 13, PALETTE.muted, 'right');
    if (state.fuel < 20 && !state.over) {
      text('LOW FUEL — dock at a depot or garden world', VIEW.width / 2, 150, 18, PALETTE.warn, 'center', true);
    }
  }

  function drawPanel(title, lines, prompt, accent) {
    const w = 720;
    const h = 150 + lines.length * 30;
    const x = (VIEW.width - w) / 2;
    const y = (VIEW.height - h) / 2;
    panel(x, y, w, h);
    context.textBaseline = 'alphabetic';
    text(title, VIEW.width / 2, y + 72, 44, accent || PALETTE.ship, 'center', true);
    for (let i = 0; i < lines.length; i += 1) {
      text(lines[i], VIEW.width / 2, y + 118 + i * 30, 19, PALETTE.text, 'center');
    }
    text(prompt, VIEW.width / 2, y + h - 28, 20, PALETTE.data, 'center', true);
  }

  function draw(state, screen, best) {
    state.camX = Math.max(0, Math.min(WORLD.width - VIEW.width, state.ship.x - VIEW.width / 2));
    state.camY = Math.max(0, Math.min(WORLD.height - VIEW.height, state.ship.y - VIEW.height / 2));
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.void;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawSpace(state);
    for (const p of state.planets) {
      const sx = p.x - state.camX;
      const sy = p.y - state.camY;
      if (sx < -140 || sy < -140 || sx > VIEW.width + 140 || sy > VIEW.height + 140) continue;
      drawPlanet(p, sx, sy, state);
    }
    drawGate(state);
    drawCourse(state);
    drawShip(state);

    if (screen === SCREEN_TITLE) {
      drawHud(state);
      drawPanel('KESTREL DRIFT', [
        'Chart 8 beacons across the dark, then cross the Far Gate.',
        'Fuel is the route: scan a world, dock to refuel, push further.',
        `Best data: ${best}`,
      ], 'Press Space or click to launch');
      return;
    }
    drawHud(state);
    if (screen === SCREEN_PAUSED) drawPanel('PAUSED', ['The drift waits.'], 'Press P to resume');
    else if (screen === SCREEN_WIN) {
      drawPanel('CHART COMPLETE', [
        `Data recovered: ${state.data} · Best: ${best}`,
        `Beacons charted: ${state.charted}/${GOAL.beacons}`,
      ], 'Press Space to fly again', PALETTE.beacon);
    } else if (screen === SCREEN_OVER) {
      drawPanel('LOST IN THE DRIFT', [
        `Data recovered: ${state.data} · Best: ${best}`,
        `Beacons charted: ${state.charted}/${GOAL.beacons}`,
      ], 'Press Space to fly again', PALETTE.warn);
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, view };
}
