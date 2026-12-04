// Input: keyboard thrust and actions, mouse waypoint.
// WASD / arrows thrust, E or Space scans, Enter starts, R restarts,
// M mutes. A click anywhere in the sector drops a waypoint the ship can
// fly toward; the render draws it dashed with a kilometre readout.

import { UNITS_PER_KM } from './config.js';

export function createInput() {
  return {
    keys: new Set(),
    waypoint: null, // { x, y } in world coordinates, or null
    mouseWorld: { x: 0, y: 0 },
    // One-shot actions consumed by the main loop each frame.
    pressedStart: false,
    pressedRestart: false,
    pressedMute: false,
  };
}

export function attachInput(input, canvas, toWorld) {
  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (e.repeat) return;
    input.keys.add(e.code);
    if (e.code === 'Enter') input.pressedStart = true;
    if (e.code === 'KeyR') input.pressedRestart = true;
    if (e.code === 'KeyM') input.pressedMute = true;
  });
  window.addEventListener('keyup', (e) => {
    input.keys.delete(e.code);
  });
  window.addEventListener('blur', () => {
    input.keys.clear();
  });
  canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseWorld = toWorld(e.clientX - rect.left, e.clientY - rect.top);
  });
  canvas.addEventListener('click', (e) => {
    const rect = canvas.getBoundingClientRect();
    const w = toWorld(e.clientX - rect.left, e.clientY - rect.top);
    input.waypoint = { x: w.x, y: w.y };
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
}

// Unit thrust direction from the keys held, or null when none.
export function thrustDirection(input) {
  let x = 0;
  let y = 0;
  const k = input.keys;
  if (k.has('KeyA') || k.has('ArrowLeft')) x -= 1;
  if (k.has('KeyD') || k.has('ArrowRight')) x += 1;
  if (k.has('KeyW') || k.has('ArrowUp')) y -= 1;
  if (k.has('KeyS') || k.has('ArrowDown')) y += 1;
  if (x === 0 && y === 0) return null;
  return { x, y };
}

export function scanHeld(input) {
  return input.keys.has('KeyE') || input.keys.has('Space');
}

// Kilometres from the ship to the waypoint, for the nav readout.
export function waypointKm(waypoint, ship) {
  if (!waypoint) return null;
  return Math.round(Math.hypot(waypoint.x - ship.x, waypoint.y - ship.y) / UNITS_PER_KM);
}
