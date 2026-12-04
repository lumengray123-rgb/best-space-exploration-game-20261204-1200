// The sector itself: hand-placed planets, station, derelict and star from
// config, plus the seeded asteroid belt, fuel crystals and starfield.
// buildWorld is pure: same seed, same sector, every time.

import { BELT, DERELICT, PLANETS, RNG_SEED, STAR, STATION, WORLD_H, WORLD_W } from './config.js';
import { mulberry32, range } from './random.js';

export function buildWorld() {
  const rng = mulberry32(RNG_SEED);

  const planets = PLANETS.map((p) => ({
    ...p,
    kind: 'planet',
    charted: false,
    scanProgress: 0,
  }));

  const station = { ...STATION, kind: 'station' };

  const derelict = {
    ...DERELICT,
    kind: 'derelict',
    charted: false,
    scanProgress: 0,
  };

  const star = { ...STAR, kind: 'star' };

  // Asteroid belt: rocks drift slowly on fixed headings.
  const rocks = [];
  for (let i = 0; i < BELT.rocks; i++) {
    const angle = rng() * Math.PI * 2;
    const dist = Math.sqrt(rng()) * BELT.r;
    const heading = rng() * Math.PI * 2;
    rocks.push({
      x: BELT.x + Math.cos(angle) * dist,
      y: BELT.y + Math.sin(angle) * dist,
      r: range(rng, 9, 22),
      vx: Math.cos(heading) * range(rng, 4, 14),
      vy: Math.sin(heading) * range(rng, 4, 14),
      spin: range(rng, -0.6, 0.6),
      rot: rng() * Math.PI * 2,
      shade: 0.55 + rng() * 0.35,
    });
  }

  // Fuel crystals glow inside the belt; each one is a single pickup.
  const crystals = [];
  for (let i = 0; i < BELT.crystals; i++) {
    const angle = rng() * Math.PI * 2;
    const dist = Math.sqrt(rng()) * BELT.r * 0.9;
    crystals.push({
      x: BELT.x + Math.cos(angle) * dist,
      y: BELT.y + Math.sin(angle) * dist,
      r: 10,
      taken: false,
      phase: rng() * Math.PI * 2,
    });
  }

  // Background starfield, seeded so the sky never changes.
  const stars = [];
  for (let i = 0; i < 240; i++) {
    stars.push({
      x: rng() * WORLD_W,
      y: rng() * WORLD_H,
      r: range(rng, 0.6, 2.1),
      twinkle: range(rng, 0.4, 1.6),
      phase: rng() * Math.PI * 2,
    });
  }

  // Faint nebula clouds for depth.
  const nebulae = [];
  for (let i = 0; i < 9; i++) {
    nebulae.push({
      x: rng() * WORLD_W,
      y: rng() * WORLD_H,
      r: range(rng, 180, 420),
      hue: [210, 265, 320, 180][i % 4],
      alpha: range(rng, 0.04, 0.08),
    });
  }

  return { planets, station, derelict, star, rocks, crystals, stars, nebulae };
}

// Every body that can be scanned: the five planets and the derelict.
export function scannableBodies(world) {
  return [...world.planets, world.derelict];
}

// Distance between two points.
export function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}
