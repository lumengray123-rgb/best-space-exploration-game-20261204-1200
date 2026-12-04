// Kestrel Survey — main game loop.
// Owns the game state, steps physics, collisions, docking, the star's
// radiation, crystal pickups and the win/lose conditions, and hands every
// frame to the renderer. Screenshot presets freeze the loop and render
// one deterministic frame instead.

import { ASTEROID_HIT_DAMAGE, ASTEROID_INVULN_SECONDS, BELT, CRYSTAL_FUEL, GOAL_HELIUM3, STAR_DANGER_EXTRA, STAR_DRAIN_PER_SECOND, STATION_REFUEL_RATE, STATION_REPAIR_RATE, TIME_BONUS_CAP, VIEW_H, VIEW_W, WORLD_H, WORLD_W } from './config.js';
import { buildWorld, dist, scannableBodies } from './world.js';
import { createShip, damageHull, isDestroyed, refuelShip, repairHull, stepShip } from './ship.js';
import { scanHeld, attachInput, createInput, thrustDirection } from './input.js';
import { stepScan, surveyComplete } from './scan.js';
import { addLog, createLog } from './log.js';
import { createAudio, playCrystal, playDock, playImpact, playLose, playScanComplete, playScanTick, playWin, setThrustHum, toggleMute, unlockAudio } from './audio.js';
import { render } from './render.js';
import { PRESET_TIME, applyPreset, presetFor } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

function createState() {
  const world = buildWorld();
  return {
    phase: 'title', // title | playing | won | lost
    world,
    ship: createShip(),
    log: createLog(),
    audio: createAudio(),
    input: createInput(),
    camera: { x: 0, y: 0 },
    score: 0,
    chartedCount: 0,
    derelictCharted: false,
    helium3: 0,
    resources: { Titanium: 0, 'Water Ice': 0, 'Helium-3': 0, Organics: 0 },
    missionSeconds: 0,
    scanProgress: 0,
    scanTarget: null,
    docked: false,
    inStarDanger: false,
    toast: null,
    toastLeft: 0,
    loseReason: null,
    winSeconds: 0,
    tickCount: 0,
  };
}

const state = createState();

function showToast(text, seconds = 3.5) {
  state.toast = { text, until: 0 };
  state.toastLeft = seconds;
}

// Camera follows the ship, clamped to the sector.
function updateCamera() {
  const targetX = state.ship.x - VIEW_W / 2;
  const targetY = state.ship.y - VIEW_H / 2;
  state.camera.x = Math.max(0, Math.min(WORLD_W - VIEW_W, targetX));
  state.camera.y = Math.max(0, Math.min(WORLD_H - VIEW_H, targetY));
}

function toWorld(sx, sy) {
  return { x: sx + state.camera.x, y: sy + state.camera.y };
}

attachInput(state.input, canvas, toWorld);

function resetGame() {
  // Keep the one input object (and its listeners) across resets: re-creating
  // it would stack a fresh set of window listeners on every restart.
  const input = state.input;
  setThrustHum(state.audio, false);
  const fresh = createState();
  for (const key of Object.keys(fresh)) state[key] = fresh[key];
  state.input = input;
  input.keys.clear();
  input.waypoint = null;
  input.pressedStart = false;
  input.pressedRestart = false;
  input.pressedMute = false;
  addLog(state.log, 0, 'Launched from Aurora Gate');
  showToast('SURVEY THE SECTOR — CHART 5 PLANETS, 60 HELIUM-3');
}

function startGame() {
  resetGame();
  state.phase = 'playing';
  unlockAudio(state.audio);
}

function endGame(won, reason) {
  if (won) {
    state.phase = 'won';
    state.winSeconds = state.missionSeconds;
    state.score += Math.max(0, TIME_BONUS_CAP - Math.floor(state.missionSeconds));
    addLog(state.log, state.missionSeconds, 'SURVEY COMPLETE — Kepler-442 mapped');
    playWin(state.audio);
  } else {
    state.phase = 'lost';
    state.loseReason = reason;
    addLog(state.log, state.missionSeconds, reason === 'destroyed' ? 'Ship destroyed — survey failed' : 'Survey failed');
    playLose(state.audio);
  }
  setThrustHum(state.audio, false);
}

// ---- hazards and pickups, one step ----

function stepHazards(dt) {
  const { ship, world } = state;
  // Star radiation.
  const dStar = dist(ship.x, ship.y, world.star.x, world.star.y);
  state.inStarDanger = dStar < world.star.r + STAR_DANGER_EXTRA;
  if (state.inStarDanger) damageHull(ship, STAR_DRAIN_PER_SECOND * dt);

  // Asteroids drift, bounce off the belt's edge, and hurt on contact.
  for (const rock of world.rocks) {
    rock.x += rock.vx * dt;
    rock.y += rock.vy * dt;
    rock.rot += rock.spin * dt;
    const dBelt = dist(rock.x, rock.y, BELT.x, BELT.y);
    if (dBelt > BELT.r) {
      const nx = (rock.x - BELT.x) / dBelt;
      const ny = (rock.y - BELT.y) / dBelt;
      const dot = rock.vx * nx + rock.vy * ny;
      rock.vx -= 2 * dot * nx;
      rock.vy -= 2 * dot * ny;
    }
    if (ship.invuln <= 0 && dist(ship.x, ship.y, rock.x, rock.y) < ship.r + rock.r) {
      damageHull(ship, ASTEROID_HIT_DAMAGE);
      ship.invuln = ASTEROID_INVULN_SECONDS;
      // Bounce the ship away from the rock.
      const nx = (ship.x - rock.x) / Math.max(1, dist(ship.x, ship.y, rock.x, rock.y));
      const ny = (ship.y - rock.y) / Math.max(1, dist(ship.x, ship.y, rock.x, rock.y));
      ship.vx = nx * 220;
      ship.vy = ny * 220;
      addLog(state.log, state.missionSeconds, 'Asteroid impact — hull -12');
      playImpact(state.audio);
    }
  }

  // Fuel crystals: one touch, +15 fuel, gone.
  for (const c of world.crystals) {
    if (c.taken) continue;
    if (dist(ship.x, ship.y, c.x, c.y) < ship.r + c.r + 4) {
      c.taken = true;
      refuelShip(ship, CRYSTAL_FUEL);
      addLog(state.log, state.missionSeconds, 'Fuel crystal +15');
      showToast('FUEL CRYSTAL +15');
      playCrystal(state.audio);
    }
  }
}

function stepDocking(dt) {
  const { ship, world } = state;
  const wasDocked = state.docked;
  state.docked = dist(ship.x, ship.y, world.station.x, world.station.y) < world.station.dockRange;
  if (state.docked) {
    refuelShip(ship, STATION_REFUEL_RATE * dt);
    repairHull(ship, STATION_REPAIR_RATE * dt);
    if (!wasDocked) {
      addLog(state.log, state.missionSeconds, 'Docked at Aurora Gate — refuelling');
      playDock(state.audio);
    }
  }
}

let lastScanTick = 0;

function step(dt, time) {
  state.tickCount += 1;
  const input = state.input;

  if (input.pressedMute) {
    const muted = toggleMute(state.audio);
    showToast(muted ? 'SOUND OFF' : 'SOUND ON', 1.5);
  }
  if (input.pressedRestart && state.phase !== 'title') {
    startGame();
    return;
  }
  if (state.phase === 'title') {
    // Slow drift over the sector behind the title, so it never sits static.
    state.camera.x = Math.max(0, Math.min(WORLD_W - VIEW_W, 660 + 260 * Math.sin(time * 0.05)));
    state.camera.y = Math.max(0, Math.min(WORLD_H - VIEW_H, 500 + 150 * Math.cos(time * 0.04)));
    if (input.pressedStart) startGame();
    input.pressedStart = false;
    input.pressedRestart = false;
    input.pressedMute = false;
    return;
  }
  if (state.phase === 'won' || state.phase === 'lost') {
    input.pressedStart = false;
    input.pressedRestart = false;
    input.pressedMute = false;
    return;
  }

  // Playing.
  state.missionSeconds += dt;
  if (state.toastLeft > 0) {
    state.toastLeft -= dt;
    if (state.toastLeft <= 0) state.toast = null;
  }

  const thrust = thrustDirection(input);
  stepShip(state.ship, thrust, dt);
  setThrustHum(state.audio, state.ship.thrusting);
  stepHazards(dt);
  stepDocking(dt);

  // Scanning.
  const done = stepScan(state.world, state.ship, state, scanHeld(input), dt);
  state.ship.scanArc = state.scanProgress;
  if (state.scanTarget && scanHeld(input) && time - lastScanTick > 0.3) {
    lastScanTick = time;
    playScanTick(state.audio);
  }
  if (done) {
    const body = done.body;
    const line = body.kind === 'planet'
      ? `Charted ${body.name} — ${done.resource} x${done.amount}`
      : `Salvaged ${body.name} — ${done.resource} x${done.amount}`;
    addLog(state.log, state.missionSeconds, line);
    if (body.kind === 'derelict') addLog(state.log, state.missionSeconds, `"${body.story}"`);
    showToast(`${body.kind === 'planet' ? 'CHARTED' : 'SALVAGED'} ${body.name.toUpperCase()} — ${done.resource.toUpperCase()} x${done.amount}`);
    playScanComplete(state.audio);
  }

  updateCamera();

  if (isDestroyed(state.ship)) {
    endGame(false, 'destroyed');
    return;
  }
  if (surveyComplete(state)) {
    endGame(true);
    return;
  }

  input.pressedStart = false;
  input.pressedRestart = false;
  input.pressedMute = false;
}

// ---- frame loop ----

let lastTime = performance.now();
function frame(now) {
  const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
  lastTime = now;
  step(dt, now / 1000);
  render(ctx, state, now / 1000);
  requestAnimationFrame(frame);
}

// ---- boot ----

const shotName = presetFor(window.location.search);
if (shotName && applyPreset(state, shotName)) {
  // Frozen deterministic frame for screenshots: no loop, no input.
  updateCamera();
  render(ctx, state, PRESET_TIME);
  document.title = `Kestrel Survey — ${shotName}`;
} else {
  addLog(state.log, 0, 'Launched from Aurora Gate');
  updateCamera();
  requestAnimationFrame(frame);
}

// A small read-only handle for play-testing and debugging. The game never
// reads it; automated tests use it to observe state and place the ship.
window.Kestrel = {
  state,
  scannableBodies: () => scannableBodies(state.world),
  start: () => startGame(),
  reset: () => { resetGame(); state.phase = 'playing'; },
};
