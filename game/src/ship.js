// The survey ship: position, velocity, fuel and hull.
// Thrust accelerates along the input direction; drag bleeds speed off;
// fuel burns only while thrusting. A ship with no fuel is stranded —
// it drifts on, but no key will move it again until it is refuelled.

import {
  SHIP_ACCEL,
  SHIP_DRAG,
  SHIP_FUEL_MAX,
  SHIP_FUEL_START,
  SHIP_HULL_MAX,
  SHIP_MAX_SPEED,
  SHIP_RADIUS,
  SHIP_THRUST_BURN,
  WORLD_H,
  WORLD_W,
} from './config.js';

export function createShip() {
  return {
    x: 300,
    y: 380,
    vx: 0,
    vy: 0,
    angle: -Math.PI / 2, // nose up, away from Aurora Gate
    r: SHIP_RADIUS,
    fuel: SHIP_FUEL_START,
    hull: SHIP_HULL_MAX,
    thrusting: false,
    stranded: false,
    invuln: 0, // seconds of post-hit invulnerability left
  };
}

export function shipSpeed(ship) {
  return Math.hypot(ship.vx, ship.vy);
}

// One physics step. `thrust` is {x, y} unit direction or null.
export function stepShip(ship, thrust, dt) {
  ship.thrusting = false;
  if (thrust && ship.fuel > 0) {
    const len = Math.hypot(thrust.x, thrust.y);
    if (len > 0.01) {
      const nx = thrust.x / len;
      const ny = thrust.y / len;
      ship.vx += nx * SHIP_ACCEL * dt;
      ship.vy += ny * SHIP_ACCEL * dt;
      ship.angle = Math.atan2(ny, nx);
      ship.fuel = Math.max(0, ship.fuel - SHIP_THRUST_BURN * dt);
      ship.thrusting = true;
    }
  }

  // Drag: exponential decay toward rest.
  const dragFactor = Math.exp(-SHIP_DRAG * dt);
  ship.vx *= dragFactor;
  ship.vy *= dragFactor;

  // Cap speed.
  const speed = shipSpeed(ship);
  if (speed > SHIP_MAX_SPEED) {
    ship.vx = (ship.vx / speed) * SHIP_MAX_SPEED;
    ship.vy = (ship.vy / speed) * SHIP_MAX_SPEED;
  }

  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;

  // The sector edge is a wall: bounce softly, lose a little speed.
  if (ship.x < ship.r) { ship.x = ship.r; ship.vx = Math.abs(ship.vx) * 0.5; }
  if (ship.x > WORLD_W - ship.r) { ship.x = WORLD_W - ship.r; ship.vx = -Math.abs(ship.vx) * 0.5; }
  if (ship.y < ship.r) { ship.y = ship.r; ship.vy = Math.abs(ship.vy) * 0.5; }
  if (ship.y > WORLD_H - ship.r) { ship.y = WORLD_H - ship.r; ship.vy = -Math.abs(ship.vy) * 0.5; }

  if (ship.invuln > 0) ship.invuln = Math.max(0, ship.invuln - dt);
  ship.stranded = ship.fuel <= 0;
}

export function damageHull(ship, amount) {
  ship.hull = Math.max(0, ship.hull - amount);
}

export function repairHull(ship, amount) {
  ship.hull = Math.min(SHIP_HULL_MAX, ship.hull + amount);
}

export function refuelShip(ship, amount) {
  ship.fuel = Math.min(SHIP_FUEL_MAX, ship.fuel + amount);
}

export function isDestroyed(ship) {
  return ship.hull <= 0;
}
