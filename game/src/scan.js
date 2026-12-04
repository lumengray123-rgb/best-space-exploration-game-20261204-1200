// Scanning: hold the scan key inside a body's ring and the survey
// completes after SCAN_HOLD_SECONDS. Completing a scan charts the body,
// collects its resource, costs fuel, and is the only way to win.

import { SCAN_FUEL_COST, SCAN_HOLD_SECONDS, SCAN_RING, SCORE_PER_CHART, SCORE_PER_RESOURCE } from './config.js';
import { dist } from './world.js';

// The nearest scannable body whose ring the ship is inside, or null.
export function scanTarget(world, ship) {
  let best = null;
  let bestDist = Infinity;
  for (const body of [...world.planets, world.derelict]) {
    if (body.charted) continue;
    const d = dist(ship.x, ship.y, body.x, body.y);
    if (d <= body.r + SCAN_RING && d < bestDist) {
      best = body;
      bestDist = d;
    }
  }
  return best;
}

// Advance the scan while the key is held. Returns a completed-scan event
// ({ body, resource, amount }) when a scan finishes, otherwise null.
// Releasing the key or drifting out of the ring resets progress.
export function stepScan(world, ship, state, scanning, dt) {
  const target = scanTarget(world, ship);
  state.scanTarget = target;
  if (!target) {
    for (const body of [...world.planets, world.derelict]) body.scanProgress = 0;
    state.scanProgress = 0;
    return null;
  }
  if (!scanning) {
    target.scanProgress = 0;
    state.scanProgress = 0;
    return null;
  }
  if (ship.fuel < SCAN_FUEL_COST) {
    target.scanProgress = 0;
    state.scanProgress = 0;
    return null;
  }
  target.scanProgress += dt;
  state.scanProgress = Math.min(1, target.scanProgress / SCAN_HOLD_SECONDS);
  if (target.scanProgress >= SCAN_HOLD_SECONDS) {
    target.scanProgress = 0;
    state.scanProgress = 0;
    target.charted = true;
    ship.fuel = Math.max(0, ship.fuel - SCAN_FUEL_COST);
    // Only planets count toward the "charted" objective; the derelict is a
    // cache, not a planet, though its Helium-3 still counts toward the goal.
    if (target.kind === 'planet') state.chartedCount += 1;
    else state.derelictCharted = true;
    state.score += SCORE_PER_CHART + SCORE_PER_RESOURCE * target.amount;
    state.resources[target.resource] = (state.resources[target.resource] || 0) + target.amount;
    if (target.resource === 'Helium-3') state.helium3 += target.amount;
    return { body: target, resource: target.resource, amount: target.amount };
  }
  return null;
}

// Has the survey goal been met? Every planet charted and 60 Helium-3 aboard.
export function surveyComplete(state) {
  return state.chartedCount >= 5 && state.helium3 >= 60;
}
