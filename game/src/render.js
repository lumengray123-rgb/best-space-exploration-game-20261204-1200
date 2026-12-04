// Rendering: every pixel of Kestrel Survey is drawn in code — planets,
// the ship, the HUD, the log, the minimap and every screen. No images,
// no fonts fetched, nothing from the network.

import { GOAL_HELIUM3, VIEW_H, VIEW_W, WORLD_H, WORLD_W } from './config.js';
import { formatClock, visibleLog } from './log.js';
import { waypointKm } from './input.js';
import { dist } from './world.js';

const FONT = '13px monospace';
const FONT_BIG = 'bold 15px monospace';

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function bar(ctx, x, y, w, h, frac, color, bg = '#1c2733') {
  ctx.fillStyle = bg;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, Math.max(0, Math.min(1, frac)) * w, h);
  ctx.strokeStyle = '#3a4a5a';
  ctx.strokeRect(x + 0.5, y + 0.5, w, h);
}

// ---- sector ----

function drawBackground(ctx, cam, time) {
  ctx.fillStyle = '#05070d';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}

function drawNebulae(ctx, world, cam) {
  for (const n of world.nebulae) {
    const sx = n.x - cam.x;
    const sy = n.y - cam.y;
    if (sx < -n.r || sx > VIEW_W + n.r || sy < -n.r || sy > VIEW_H + n.r) continue;
    const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, n.r);
    g.addColorStop(0, `hsla(${n.hue}, 70%, 45%, ${n.alpha})`);
    g.addColorStop(1, 'hsla(220, 70%, 40%, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(sx, sy, n.r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawStars(ctx, world, cam, time) {
  for (const s of world.stars) {
    const sx = s.x - cam.x;
    const sy = s.y - cam.y;
    if (sx < 0 || sx > VIEW_W || sy < 0 || sy > VIEW_H) continue;
    const tw = 0.55 + 0.45 * Math.sin(time * s.twinkle + s.phase);
    ctx.fillStyle = `rgba(220, 230, 255, ${0.85 * tw})`;
    ctx.beginPath();
    ctx.arc(sx, sy, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawStar(ctx, world, cam, time) {
  const star = world.star;
  const sx = star.x - cam.x;
  const sy = star.y - cam.y;
  const pulse = 1 + 0.03 * Math.sin(time * 1.4);
  const glow = ctx.createRadialGradient(sx, sy, star.r * 0.4, sx, sy, star.r * 2.6 * pulse);
  glow.addColorStop(0, 'rgba(255, 214, 110, 0.85)');
  glow.addColorStop(0.35, 'rgba(255, 150, 50, 0.28)');
  glow.addColorStop(1, 'rgba(255, 120, 30, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(sx, sy, star.r * 2.6 * pulse, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffd66e';
  ctx.beginPath();
  ctx.arc(sx, sy, star.r * pulse, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ff9d2e';
  ctx.beginPath();
  ctx.arc(sx - star.r * 0.2, sy - star.r * 0.15, star.r * 0.62, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffe9a8';
  ctx.font = FONT;
  ctx.textAlign = 'center';
  ctx.fillText('KEPLER-442', sx, sy + star.r + 18);
  // Danger ring.
  ctx.strokeStyle = 'rgba(255, 90, 40, 0.55)';
  ctx.setLineDash([8, 8]);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(sx, sy, star.r + 150, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = 'rgba(255, 120, 60, 0.9)';
  ctx.fillText('DANGER', sx, sy - star.r - 158);
}

function drawPlanet(ctx, p, cam, time) {
  const sx = p.x - cam.x;
  const sy = p.y - cam.y;
  if (sx < -p.r - 90 || sx > VIEW_W + p.r + 90 || sy < -p.r - 90 || sy > VIEW_H + p.r + 90) return;
  // Atmosphere halo.
  const halo = ctx.createRadialGradient(sx, sy, p.r * 0.7, sx, sy, p.r * 1.35);
  halo.addColorStop(0, p.color + '44');
  halo.addColorStop(1, p.color + '00');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(sx, sy, p.r * 1.35, 0, Math.PI * 2);
  ctx.fill();
  // Body.
  ctx.fillStyle = p.color;
  ctx.beginPath();
  ctx.arc(sx, sy, p.r, 0, Math.PI * 2);
  ctx.fill();
  // Surface markings: darker patches and a lighter cap.
  ctx.fillStyle = p.dark;
  ctx.beginPath();
  ctx.arc(sx - p.r * 0.3, sy + p.r * 0.25, p.r * 0.45, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(sx + p.r * 0.35, sy - p.r * 0.3, p.r * 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath();
  ctx.arc(sx - p.r * 0.15, sy - p.r * 0.35, p.r * 0.38, 0, Math.PI * 2);
  ctx.fill();
  // Ring for Nyx, the ice giant.
  if (p.id === 'nyx') {
    ctx.strokeStyle = 'rgba(180, 205, 255, 0.5)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(sx, sy, p.r * 1.7, p.r * 0.42, -0.35, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Name, resource and charted tick.
  ctx.fillStyle = '#e8f0f8';
  ctx.font = FONT_BIG;
  ctx.textAlign = 'center';
  ctx.fillText(p.name.toUpperCase(), sx, sy + p.r + 20);
  ctx.font = FONT;
  ctx.fillStyle = p.charted ? '#7fe08a' : '#c8d4de';
  const label = p.charted ? `✓ ${p.resource} x${p.amount}` : `${p.resource} x${p.amount}`;
  ctx.fillText(label, sx, sy + p.r + 38);
  // Scan ring while uncharted.
  if (!p.charted) {
    ctx.strokeStyle = 'rgba(140, 200, 255, 0.35)';
    ctx.setLineDash([4, 7]);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(sx, sy, p.r + 70, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
}

function drawStation(ctx, station, cam) {
  const sx = station.x - cam.x;
  const sy = station.y - cam.y;
  ctx.strokeStyle = '#8fd0ff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(sx, sy, station.r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#12283a';
  ctx.beginPath();
  ctx.arc(sx, sy, station.r - 6, 0, Math.PI * 2);
  ctx.fill();
  // Spokes and docking arms.
  ctx.strokeStyle = '#cfe8ff';
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + 0.4;
    ctx.beginPath();
    ctx.moveTo(sx + Math.cos(a) * 8, sy + Math.sin(a) * 8);
    ctx.lineTo(sx + Math.cos(a) * (station.r + 12), sy + Math.sin(a) * (station.r + 12));
    ctx.stroke();
  }
  ctx.fillStyle = '#ffe9a8';
  ctx.beginPath();
  ctx.arc(sx, sy, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e8f0f8';
  ctx.font = FONT_BIG;
  ctx.textAlign = 'center';
  ctx.fillText('AURORA GATE', sx, sy + station.r + 20);
  ctx.font = FONT;
  ctx.fillStyle = '#9fc6e8';
  ctx.fillText('HOME · DOCK TO REFUEL', sx, sy + station.r + 38);
}

function drawDerelict(ctx, d, cam, time) {
  const sx = d.x - cam.x;
  const sy = d.y - cam.y;
  const blink = 0.4 + 0.6 * Math.abs(Math.sin(time * 1.1 + 2));
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(-0.5);
  ctx.fillStyle = '#5a6672';
  ctx.fillRect(-26, -7, 52, 14);
  ctx.fillStyle = '#7c8a96';
  ctx.fillRect(-14, -12, 22, 10);
  ctx.fillStyle = '#39434c';
  ctx.fillRect(14, -5, 12, 10);
  ctx.fillStyle = `rgba(255, 80, 60, ${blink})`;
  ctx.beginPath();
  ctx.arc(-18, 0, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#e8f0f8';
  ctx.font = FONT_BIG;
  ctx.textAlign = 'center';
  ctx.fillText('SS MERIDIAN', sx, sy + d.r + 20);
  ctx.font = FONT;
  ctx.fillStyle = d.charted ? '#7fe08a' : '#c8d4de';
  ctx.fillText(d.charted ? '✓ Helium-3 x10 — salvaged' : 'DERELICT · Helium-3 x10', sx, sy + d.r + 38);
  if (!d.charted) {
    ctx.strokeStyle = 'rgba(140, 200, 255, 0.35)';
    ctx.setLineDash([4, 7]);
    ctx.beginPath();
    ctx.arc(sx, sy, d.r + 70, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
}

function drawRocks(ctx, world, cam) {
  for (const rock of world.rocks) {
    const sx = rock.x - cam.x;
    const sy = rock.y - cam.y;
    if (sx < -30 || sx > VIEW_W + 30 || sy < -30 || sy > VIEW_H + 30) continue;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(rock.rot);
    ctx.fillStyle = `rgb(${Math.round(120 * rock.shade)}, ${Math.round(110 * rock.shade)}, ${Math.round(100 * rock.shade)})`;
    ctx.beginPath();
    ctx.moveTo(-rock.r, -rock.r * 0.4);
    ctx.lineTo(-rock.r * 0.3, -rock.r);
    ctx.lineTo(rock.r * 0.7, -rock.r * 0.5);
    ctx.lineTo(rock.r, rock.r * 0.4);
    ctx.lineTo(rock.r * 0.2, rock.r);
    ctx.lineTo(-rock.r * 0.7, rock.r * 0.6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

function drawCrystals(ctx, world, cam, time) {
  for (const c of world.crystals) {
    if (c.taken) continue;
    const sx = c.x - cam.x;
    const sy = c.y - cam.y;
    if (sx < -20 || sx > VIEW_W + 20 || sy < -20 || sy > VIEW_H + 20) continue;
    const glow = 0.6 + 0.4 * Math.sin(time * 2.4 + c.phase);
    ctx.fillStyle = `rgba(90, 230, 255, ${0.25 * glow})`;
    ctx.beginPath();
    ctx.arc(sx, sy, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#5ae6ff';
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(Math.PI / 4);
    ctx.fillRect(-5, -5, 10, 10);
    ctx.restore();
    ctx.fillStyle = '#e8fbff';
    ctx.beginPath();
    ctx.arc(sx, sy, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawShip(ctx, ship, cam, time) {
  const sx = ship.x - cam.x;
  const sy = ship.y - cam.y;
  const blink = ship.invuln > 0 && Math.floor(time * 12) % 2 === 0;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(ship.angle);
  if (ship.thrusting) {
    const flame = 16 + 6 * Math.sin(time * 31);
    ctx.fillStyle = 'rgba(255, 170, 60, 0.9)';
    ctx.beginPath();
    ctx.moveTo(-12, -6);
    ctx.lineTo(-12 - flame, 0);
    ctx.lineTo(-12, 6);
    ctx.closePath();
    ctx.fill();
  }
  ctx.globalAlpha = blink ? 0.35 : 1;
  ctx.fillStyle = '#dfe9f2';
  ctx.beginPath();
  ctx.moveTo(18, 0);
  ctx.lineTo(-10, -11);
  ctx.lineTo(-5, 0);
  ctx.lineTo(-10, 11);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#2f7fc9';
  ctx.beginPath();
  ctx.arc(4, 0, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ff5a3c';
  ctx.fillRect(-12, -3, 4, 6);
  ctx.restore();
  // Scan progress arc around the ship.
  if (ship.scanArc > 0.02) {
    ctx.strokeStyle = '#7fe08a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(sx, sy, 26, -Math.PI / 2, -Math.PI / 2 + ship.scanArc * Math.PI * 2);
    ctx.stroke();
  }
}

function drawWaypoint(ctx, waypoint, ship, cam) {
  if (!waypoint) return;
  const sx = waypoint.x - cam.x;
  const sy = waypoint.y - cam.y;
  const hx = ship.x - cam.x;
  const hy = ship.y - cam.y;
  ctx.strokeStyle = '#ffd66e';
  ctx.setLineDash([7, 7]);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(hx, hy);
  ctx.lineTo(sx, sy);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.arc(sx, sy, 9, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(sx - 13, sy);
  ctx.lineTo(sx + 13, sy);
  ctx.moveTo(sx, sy - 13);
  ctx.lineTo(sx, sy + 13);
  ctx.stroke();
  const km = waypointKm(waypoint, ship);
  ctx.fillStyle = '#ffd66e';
  ctx.font = FONT;
  ctx.textAlign = 'left';
  ctx.fillText(`${km} km`, sx + 16, sy - 8);
}

function drawSectorEdge(ctx, cam) {
  ctx.strokeStyle = 'rgba(120, 160, 200, 0.35)';
  ctx.lineWidth = 2;
  ctx.strokeRect(-cam.x + 1, -cam.y + 1, WORLD_W - 2, WORLD_H - 2);
}

// ---- HUD ----

function drawTopBar(ctx, state) {
  ctx.fillStyle = 'rgba(6, 12, 20, 0.82)';
  ctx.fillRect(0, 0, VIEW_W, 52);
  ctx.strokeStyle = '#2c3e50';
  ctx.beginPath();
  ctx.moveTo(0, 52.5);
  ctx.lineTo(VIEW_W, 52.5);
  ctx.stroke();

  ctx.fillStyle = '#ffd66e';
  ctx.font = 'bold 17px monospace';
  ctx.textAlign = 'left';
  ctx.fillText('KESTREL SURVEY', 14, 22);
  ctx.fillStyle = '#9fc6e8';
  ctx.font = FONT;
  ctx.fillText(`Kepler-442 · ${state.chartedCount}/5 charted · He-3 ${state.helium3}/${GOAL_HELIUM3}`, 14, 42);

  const res = state.resources;
  const figures = `Ti ${res.Titanium || 0}   H₂O ${res['Water Ice'] || 0}   He-3 ${res['Helium-3'] || 0}   Org ${res.Organics || 0}`;
  ctx.fillStyle = '#e8f0f8';
  ctx.font = FONT_BIG;
  ctx.textAlign = 'center';
  ctx.fillText(figures, VIEW_W / 2, 24);
  ctx.font = FONT;
  ctx.fillStyle = '#9fc6e8';
  ctx.fillText(`SCORE ${state.score}   TIME ${formatClock(state.missionSeconds)}   SPEED ${Math.round(Math.hypot(state.ship.vx, state.ship.vy))} u/s`, VIEW_W / 2, 42);

  // Fuel and hull bars, right side.
  const bx = VIEW_W - 260;
  ctx.fillStyle = '#c8d4de';
  ctx.font = FONT;
  ctx.textAlign = 'left';
  ctx.fillText('FUEL', bx, 20);
  bar(ctx, bx + 46, 10, 150, 12, state.ship.fuel / 100, state.ship.fuel < 25 ? '#ff5a3c' : '#ffb02e');
  ctx.fillText('HULL', bx, 42);
  bar(ctx, bx + 46, 32, 150, 12, state.ship.hull / 100, state.ship.hull < 30 ? '#ff5a3c' : '#3fae5a');
  ctx.fillStyle = '#e8f0f8';
  ctx.fillText(`${Math.round(state.ship.fuel)}`, bx + 204, 20);
  ctx.fillText(`${Math.round(state.ship.hull)}`, bx + 204, 42);
}

function drawLogPanel(ctx, state) {
  const x = 12;
  const y = 64;
  const w = 330;
  const rows = visibleLog(state.log);
  const h = 30 + rows.length * 20;
  ctx.fillStyle = 'rgba(6, 12, 20, 0.78)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = '#2c3e50';
  ctx.strokeRect(x + 0.5, y + 0.5, w, h);
  ctx.fillStyle = '#ffd66e';
  ctx.font = 'bold 13px monospace';
  ctx.textAlign = 'left';
  ctx.fillText('MISSION LOG', x + 10, y + 19);
  ctx.font = FONT;
  rows.forEach((entry, i) => {
    ctx.fillStyle = i === 0 ? '#ffffff' : '#b8c8d8';
    ctx.fillText(`${entry.time}  ${entry.text}`, x + 10, y + 42 + i * 20);
  });
}

function drawMinimap(ctx, state) {
  const mw = 190;
  const mh = 132;
  const x = VIEW_W - mw - 12;
  const y = VIEW_H - mh - 12;
  const sx = mw / WORLD_W;
  const sy = mh / WORLD_H;
  ctx.fillStyle = 'rgba(6, 12, 20, 0.82)';
  ctx.fillRect(x, y, mw, mh);
  ctx.strokeStyle = '#2c3e50';
  ctx.strokeRect(x + 0.5, y + 0.5, mw, mh);
  const px = (wx) => x + wx * sx;
  const py = (wy) => y + wy * sy;
  // Star.
  ctx.fillStyle = '#ffd66e';
  ctx.beginPath();
  ctx.arc(px(state.world.star.x), py(state.world.star.y), 5, 0, Math.PI * 2);
  ctx.fill();
  // Planets.
  for (const p of state.world.planets) {
    ctx.fillStyle = p.charted ? '#7fe08a' : p.color;
    ctx.beginPath();
    ctx.arc(px(p.x), py(p.y), p.charted ? 4 : 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
  // Station and derelict.
  ctx.fillStyle = '#8fd0ff';
  ctx.fillRect(px(state.world.station.x) - 3, py(state.world.station.y) - 3, 6, 6);
  ctx.fillStyle = '#c8a0ff';
  ctx.beginPath();
  ctx.arc(px(state.world.derelict.x), py(state.world.derelict.y), 3, 0, Math.PI * 2);
  ctx.fill();
  // Waypoint.
  if (state.input.waypoint) {
    ctx.strokeStyle = '#ffd66e';
    ctx.beginPath();
    ctx.arc(px(state.input.waypoint.x), py(state.input.waypoint.y), 3, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Viewport rect.
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.strokeRect(px(state.camera.x), py(state.camera.y), VIEW_W * sx, VIEW_H * sy);
  // Ship.
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(px(state.ship.x), py(state.ship.y), 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#9fc6e8';
  ctx.font = '10px monospace';
  ctx.textAlign = 'left';
  ctx.fillText('SECTOR MAP', x + 6, y + 12);
}

function drawPrompts(ctx, state) {
  const cx = VIEW_W / 2;
  let line = null;
  if (state.docked) line = 'DOCKED — REFUELLING + REPAIRING';
  else if (state.scanTarget && state.ship.fuel >= 2) line = `HOLD E TO SCAN ${state.scanTarget.name.toUpperCase()} — ${Math.round(state.scanProgress * 100)}%`;
  else if (state.scanTarget) line = 'NOT ENOUGH FUEL TO SCAN — DOCK AT AURORA GATE';
  else if (state.ship.stranded) line = 'OUT OF FUEL — STRANDED · PRESS R TO RESTART';
  else if (state.inStarDanger) line = 'WARNING — STAR RADIATION · HULL DRAINING';
  if (!line) return;
  ctx.font = FONT_BIG;
  const w = ctx.measureText(line).width + 28;
  ctx.fillStyle = 'rgba(6, 12, 20, 0.8)';
  ctx.fillRect(cx - w / 2, VIEW_H - 46, w, 30);
  ctx.strokeStyle = state.ship.stranded || state.inStarDanger ? '#ff5a3c' : '#3a4a5a';
  ctx.strokeRect(cx - w / 2 + 0.5, VIEW_H - 46 + 0.5, w, 30);
  ctx.fillStyle = state.ship.stranded || state.inStarDanger ? '#ff8a70' : '#ffd66e';
  ctx.textAlign = 'center';
  ctx.fillText(line, cx, VIEW_H - 26);
}

function drawToast(ctx, state) {
  if (!state.toast) return;
  ctx.font = FONT_BIG;
  const w = ctx.measureText(state.toast.text).width + 30;
  ctx.fillStyle = 'rgba(10, 30, 16, 0.88)';
  ctx.fillRect(VIEW_W / 2 - w / 2, 66, w, 30);
  ctx.strokeStyle = '#7fe08a';
  ctx.strokeRect(VIEW_W / 2 - w / 2 + 0.5, 66.5, w, 30);
  ctx.fillStyle = '#a8f0b8';
  ctx.textAlign = 'center';
  ctx.fillText(state.toast.text, VIEW_W / 2, 86);
}

function drawScanLabel(ctx, state) {
  const t = state.scanTarget;
  if (!t || state.phase !== 'playing') return;
  const sx = t.x - state.camera.x;
  const sy = t.y - state.camera.y;
  ctx.fillStyle = '#7fe08a';
  ctx.font = FONT_BIG;
  ctx.textAlign = 'center';
  ctx.fillText(`SCANNING ${t.name.toUpperCase()} ${Math.round(state.scanProgress * 100)}%`, sx, sy - t.r - 84);
}

// ---- screens ----

function drawTitle(ctx, state, time) {
  ctx.fillStyle = 'rgba(4, 7, 12, 0.62)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = '#ffd66e';
  ctx.font = 'bold 54px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('KESTREL SURVEY', VIEW_W / 2, 250);
  ctx.fillStyle = '#e8f0f8';
  ctx.font = '20px monospace';
  ctx.fillText('A survey run through sector Kepler-442', VIEW_W / 2, 292);
  ctx.font = FONT_BIG;
  ctx.fillStyle = '#9fc6e8';
  ctx.fillText('Chart all 5 planets · Bring home 60 Helium-3 · Mind the star', VIEW_W / 2, 330);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 19px monospace';
  const pulse = 0.65 + 0.35 * Math.sin(time * 2.5);
  ctx.globalAlpha = pulse;
  ctx.fillText('PRESS ENTER TO LAUNCH', VIEW_W / 2, 420);
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#b8c8d8';
  ctx.font = FONT;
  ctx.fillText('WASD / ARROWS thrust · E hold to scan · CLICK set waypoint · M mute · R restart', VIEW_W / 2, 470);
  ctx.fillText('Dock at Aurora Gate to refuel and repair · Crystals in the belt restore 15 fuel', VIEW_W / 2, 494);
  ctx.fillStyle = '#7a8a9a';
  ctx.fillText('Kestrel Survey — an original game. No network, no libraries, all art and sound made in code.', VIEW_W / 2, 560);
}

function drawEndScreen(ctx, state, won) {
  ctx.fillStyle = 'rgba(4, 7, 12, 0.78)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  if (won) {
    ctx.fillStyle = '#7fe08a';
    ctx.font = 'bold 46px monospace';
    ctx.fillText('SURVEY COMPLETE', VIEW_W / 2, 180);
    ctx.fillStyle = '#e8f0f8';
    ctx.font = '18px monospace';
    ctx.fillText('All five planets charted. Sixty Helium-3 aboard. Kepler-442 is mapped.', VIEW_W / 2, 222);
  } else {
    ctx.fillStyle = '#ff8a70';
    ctx.font = 'bold 46px monospace';
    ctx.fillText(state.loseReason === 'destroyed' ? 'SHIP DESTROYED' : 'SURVEY FAILED', VIEW_W / 2, 180);
    ctx.fillStyle = '#e8f0f8';
    ctx.font = '18px monospace';
    ctx.fillText(
      state.loseReason === 'destroyed'
        ? 'The Kestrel broke apart. The sector keeps its secrets — for now.'
        : 'The survey ended before the map was finished.',
      VIEW_W / 2,
      222,
    );
  }
  const res = state.resources;
  const lines = [
    `FINAL SCORE  ${state.score}`,
    `TIME  ${formatClock(state.missionSeconds)}   TIME BONUS  ${won ? Math.max(0, 900 - Math.floor(state.missionSeconds)) : 0}`,
    `PLANETS CHARTED  ${state.chartedCount}/5   HELIUM-3  ${state.helium3}/60`,
    `TITANIUM ${res.Titanium || 0} · WATER ICE ${res['Water Ice'] || 0} · HELIUM-3 ${res['Helium-3'] || 0} · ORGANICS ${res.Organics || 0}`,
    `HULL ${Math.round(state.ship.hull)} · FUEL ${Math.round(state.ship.fuel)}`,
  ];
  ctx.font = '16px monospace';
  ctx.fillStyle = '#e8f0f8';
  lines.forEach((line, i) => ctx.fillText(line, VIEW_W / 2, 280 + i * 32));
  ctx.fillStyle = '#9fc6e8';
  ctx.font = FONT_BIG;
  ctx.fillText('— MISSION LOG —', VIEW_W / 2, 470);
  ctx.font = FONT;
  state.log.entries.slice(0, 8).forEach((entry, i) => {
    ctx.fillStyle = i === 0 ? '#ffffff' : '#b8c8d8';
    ctx.fillText(`${entry.time}  ${entry.text}`, VIEW_W / 2, 496 + i * 20);
  });
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 17px monospace';
  ctx.fillText('PRESS R TO FLY AGAIN', VIEW_W / 2, 690);
}

// ---- main entry ----

export function render(ctx, state, time) {
  const cam = state.camera;
  drawBackground(ctx, cam, time);
  drawNebulae(ctx, state.world, cam);
  drawStars(ctx, state.world, cam, time);
  drawStar(ctx, state.world, cam, time);
  for (const p of state.world.planets) drawPlanet(ctx, p, cam, time);
  drawStation(ctx, state.world.station, cam);
  drawDerelict(ctx, state.world.derelict, cam, time);
  drawRocks(ctx, state.world, cam);
  drawCrystals(ctx, state.world, cam, time);
  drawWaypoint(ctx, state.input.waypoint, state.ship, cam);
  if (state.phase !== 'title') drawShip(ctx, state.ship, cam, time);
  drawSectorEdge(ctx, cam);

  if (state.phase === 'playing') {
    drawTopBar(ctx, state);
    drawLogPanel(ctx, state);
    drawMinimap(ctx, state);
    drawScanLabel(ctx, state);
    drawPrompts(ctx, state);
    drawToast(ctx, state);
  } else if (state.phase === 'title') {
    drawTitle(ctx, state, time);
  } else if (state.phase === 'won' || state.phase === 'lost') {
    drawTopBar(ctx, state);
    drawEndScreen(ctx, state, state.phase === 'won');
  }
}
