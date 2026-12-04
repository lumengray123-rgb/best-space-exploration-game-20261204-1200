// Deterministic screenshot presets, chosen by the `shot` query parameter.
// Each preset puts the game into one exact, reproducible state and freezes
// the clock, so the same URL always renders the same frame:
//   ?shot=start — title screen over the sector
//   ?shot=play  — mid-scan of Verdant at 55%, three planets charted, waypoint to Nyx
//   ?shot=dock  — docked at Aurora Gate, refuelling
//   ?shot=end   — the complete screen with full log and stats
// No preset runs the loop; the main loop renders one frozen frame instead.

import { SCAN_HOLD_SECONDS } from './config.js';
import { addLog } from './log.js';

export function presetFor(search) {
  const params = new URLSearchParams(search);
  return params.get('shot');
}

// The frozen frame time each preset renders at (seconds).
export const PRESET_TIME = 12.5;

export function applyPreset(state, name) {
  const { world, ship } = state;
  if (name === 'start') {
    state.phase = 'title';
    state.camera.x = 660;
    state.camera.y = 500;
    ship.x = 640;
    ship.y = 700;
    return true;
  }
  if (name === 'play') {
    state.phase = 'playing';
    const verdant = world.planets.find((p) => p.id === 'verdant');
    const ferrum = world.planets.find((p) => p.id === 'ferrum');
    const thalassa = world.planets.find((p) => p.id === 'thalassa');
    const cinder = world.planets.find((p) => p.id === 'cinder');
    const nyx = world.planets.find((p) => p.id === 'nyx');
    // Three planets already charted; the ship is mid-scan of Verdant.
    for (const p of [ferrum, thalassa, cinder]) {
      p.charted = true;
      state.chartedCount += 1;
      state.score += 50 + 2 * p.amount;
      state.resources[p.resource] = (state.resources[p.resource] || 0) + p.amount;
      state.helium3 += p.resource === 'Helium-3' ? p.amount : 0;
    }
    verdant.scanProgress = SCAN_HOLD_SECONDS * 0.55;
    state.scanTarget = verdant;
    state.scanProgress = 0.55;
    ship.scanArc = 0.55;
    // Off to the planet's lower-left, inside its scan ring but clear of its
    // name label, nose pointed at Verdant.
    ship.x = verdant.x - 110;
    ship.y = verdant.y + 30;
    ship.angle = Math.atan2(verdant.y - ship.y, verdant.x - ship.x);
    ship.fuel = 61;
    ship.hull = 88;
    state.missionSeconds = 214;
    addLog(state.log, 41, 'Charted Ferrum — Titanium x18');
    addLog(state.log, 118, 'Charted Thalassa — Water Ice x14');
    addLog(state.log, 189, 'Charted Cinder — Helium-3 x30');
    addLog(state.log, 203, 'Fuel crystal +15 — belt run');
    addLog(state.log, 214, 'Scanning Verdant…');
    state.input.waypoint = { x: nyx.x, y: nyx.y };
    state.toast = { text: 'CHARTED CINDER — HELIUM-3 x30', until: Infinity };
    state.camera.x = ship.x - 640;
    state.camera.y = ship.y - 400;
    return true;
  }
  if (name === 'dock') {
    state.phase = 'playing';
    const ferrum = world.planets.find((p) => p.id === 'ferrum');
    ferrum.charted = true;
    state.chartedCount = 1;
    state.score = 50 + 2 * ferrum.amount;
    state.resources[ferrum.resource] = ferrum.amount;
    ship.x = world.station.x + 95;
    ship.y = world.station.y + 85;
    ship.angle = Math.PI;
    ship.fuel = 34;
    ship.hull = 71;
    state.docked = true;
    state.missionSeconds = 96;
    addLog(state.log, 12, 'Launched from Aurora Gate');
    addLog(state.log, 58, 'Charted Ferrum — Titanium x18');
    addLog(state.log, 96, 'Docked at Aurora Gate — refuelling');
    state.camera.x = ship.x - 640;
    state.camera.y = ship.y - 400;
    return true;
  }
  if (name === 'end') {
    state.phase = 'won';
    for (const p of world.planets) {
      p.charted = true;
      state.resources[p.resource] = (state.resources[p.resource] || 0) + p.amount;
      state.helium3 += p.resource === 'Helium-3' ? p.amount : 0;
    }
    world.derelict.charted = true;
    state.derelictCharted = true;
    state.resources['Helium-3'] += world.derelict.amount;
    state.helium3 += world.derelict.amount;
    state.chartedCount = 5;
    state.score = 5 * 50 + 2 * (18 + 14 + 30 + 12 + 20 + 10) + Math.max(0, 900 - 486);
    state.missionSeconds = 486;
    addLog(state.log, 41, 'Charted Ferrum — Titanium x18');
    addLog(state.log, 118, 'Charted Thalassa — Water Ice x14');
    addLog(state.log, 189, 'Charted Cinder — Helium-3 x30');
    addLog(state.log, 262, 'Charted Verdant — Organics x12');
    addLog(state.log, 351, 'Salvaged SS Meridian — Helium-3 x10');
    addLog(state.log, 402, 'Fuel crystal +15 — belt run');
    addLog(state.log, 468, 'Charted Nyx — Helium-3 x20');
    addLog(state.log, 486, 'SURVEY COMPLETE — Kepler-442 mapped');
    ship.fuel = 22;
    ship.hull = 76;
    ship.x = 2260;
    ship.y = 1420;
    state.camera.x = 1620;
    state.camera.y = 1020;
    return true;
  }
  return false;
}
