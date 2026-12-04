// The renderer: everything the player sees of the Reach, drawn on one
// canvas. Starfield parallax, the burning star, orbit rings, banded and
// ringed worlds, the drifting sites, the asteroid belt, the Kestrel with
// its engine flame, the scan ring, the nav arrow and the minimap.

import { RESOURCES, SHIP, VIEW, WORLD } from './config.js';
import { distance } from './world.js';

function shade(hex, amount) {
  const n = Number.parseInt(hex.slice(1), 16);
  const r = Math.min(255, Math.max(0, (n >> 16) + amount));
  const g = Math.min(255, Math.max(0, ((n >> 8) & 0xff) + amount));
  const b = Math.min(255, Math.max(0, (n & 0xff) + amount));
  return `rgb(${r},${g},${b})`;
}

/** Camera: follows the ship, or pulls back to show the whole Reach. */
export function cameraFor(ship, mapMode) {
  if (mapMode) return { x: WORLD.size / 2, y: WORLD.size / 2, zoom: 0.21 };
  return { x: ship.x, y: ship.y, zoom: 1 };
}

export function drawWorld(ctx, world, ship, mission, camera, time, navTarget) {
  const w = VIEW.width;
  const h = VIEW.height;
  ctx.fillStyle = '#04060f';
  ctx.fillRect(0, 0, w, h);

  // Deep-space backdrop: two soft nebula glows fixed to the world.
  drawNebula(ctx, camera, world.centre - 900, world.centre - 700, 900, 'rgba(64, 48, 140, 0.20)');
  drawNebula(ctx, camera, world.centre + 1100, world.centre + 900, 1000, 'rgba(16, 90, 110, 0.18)');
  drawNebula(ctx, camera, world.centre + 300, world.centre - 1300, 700, 'rgba(140, 48, 90, 0.14)');

  // Parallax starfield: each layer drifts against the camera at its depth.
  for (const star of world.stars) {
    const sx = (star.x - camera.x * star.depth) * camera.zoom + w / 2;
    const sy = (star.y - camera.y * star.depth) * camera.zoom + h / 2;
    if (sx < -4 || sx > w + 4 || sy < -4 || sy > h + 4) continue;
    const twinkle = 0.6 + 0.4 * Math.sin(time * 1.7 + star.twinkle);
    ctx.globalAlpha = twinkle;
    ctx.fillStyle = '#dfe9ff';
    ctx.fillRect(sx, sy, star.size * camera.zoom + 0.6, star.size * camera.zoom + 0.6);
  }
  ctx.globalAlpha = 1;

  const toScreen = (x, y) => [
    (x - camera.x) * camera.zoom + w / 2,
    (y - camera.y) * camera.zoom + h / 2,
  ];
  const zoom = camera.zoom;

  // Orbit rings, faint, so the system reads as a map even mid-flight.
  ctx.strokeStyle = 'rgba(140, 170, 220, 0.13)';
  ctx.lineWidth = 1;
  for (const planet of world.planets) {
    const [cx, cy] = toScreen(world.centre, world.centre);
    ctx.beginPath();
    ctx.arc(cx, cy, planet.orbit * zoom, 0, Math.PI * 2);
    ctx.stroke();
  }

  drawStar(ctx, toScreen, world, time, zoom);
  for (const planet of world.planets) drawPlanet(ctx, toScreen, planet, time, zoom);
  for (const site of world.sites) drawSite(ctx, toScreen, site, time, zoom);
  for (const rock of world.asteroids) drawAsteroid(ctx, toScreen, rock, zoom);
  drawNavArrow(ctx, toScreen, ship, navTarget, zoom);
  drawShip(ctx, toScreen, ship, time, zoom);
  drawScanRing(ctx, toScreen, mission, zoom);
  drawMinimap(ctx, world, ship, w, h);
  drawToasts(ctx, mission, w);
  if (mission.flareActive) drawFlareVignette(ctx, w, h, time);
}

function drawNebula(ctx, camera, x, y, radius, color) {
  const w = VIEW.width;
  const h = VIEW.height;
  const sx = (x - camera.x) * camera.zoom + w / 2;
  const sy = (y - camera.y) * camera.zoom + h / 2;
  const r = radius * camera.zoom;
  if (sx < -r || sx > w + r || sy < -r || sy > h + r) return;
  const grad = ctx.createRadialGradient(sx, sy, 0, sx, sy, r);
  grad.addColorStop(0, color);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(sx - r, sy - r, r * 2, r * 2);
}

function drawStar(ctx, toScreen, world, time, zoom) {
  const [sx, sy] = toScreen(world.centre, world.centre);
  const r = WORLD.starRadius * zoom;
  const pulse = 1 + 0.02 * Math.sin(time * 0.8);
  const glow = ctx.createRadialGradient(sx, sy, r * 0.2, sx, sy, r * 2.6);
  glow.addColorStop(0, 'rgba(255, 214, 130, 0.55)');
  glow.addColorStop(0.4, 'rgba(255, 150, 60, 0.18)');
  glow.addColorStop(1, 'rgba(255, 120, 40, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sx - r * 2.6, sy - r * 2.6, r * 5.2, r * 5.2);
  const body = ctx.createRadialGradient(sx - r * 0.25, sy - r * 0.25, r * 0.1, sx, sy, r * pulse);
  body.addColorStop(0, '#fff6d8');
  body.addColorStop(0.55, '#ffd76a');
  body.addColorStop(1, '#ff8c2e');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(sx, sy, r * pulse, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 246, 216, 0.9)';
  ctx.font = `600 ${Math.max(12, 15 * zoom)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText('VEYRA PRIME', sx, sy + r + 22);
}

function drawPlanet(ctx, toScreen, planet, time, zoom) {
  const [sx, sy] = toScreen(planet.x, planet.y);
  const r = Math.max(2, planet.size * zoom);
  if (sx < -r - 40 || sx > VIEW.width + r + 40 || sy < -r - 40 || sy > VIEW.height + r + 40) return;

  // Ring system first, so the planet sits on top of its back half.
  if (planet.rings) {
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(-0.4);
    ctx.strokeStyle = 'rgba(220, 210, 180, 0.55)';
    ctx.lineWidth = Math.max(1, 3 * zoom);
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.9, r * 0.55, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(220, 210, 180, 0.3)';
    ctx.lineWidth = Math.max(1, 1.5 * zoom);
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 2.25, r * 0.68, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  const grad = ctx.createRadialGradient(sx - r * 0.35, sy - r * 0.35, r * 0.1, sx, sy, r);
  grad.addColorStop(0, shade(planet.tint, 70));
  grad.addColorStop(0.55, planet.tint);
  grad.addColorStop(1, shade(planet.tint, -70));
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(sx, sy, r, 0, Math.PI * 2);
  ctx.fill();

  if (planet.bands) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, Math.PI * 2);
    ctx.clip();
    for (let i = -2; i <= 2; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.14)' : 'rgba(0,0,0,0.16)';
      ctx.fillRect(sx - r, sy + (i * r) / 2.4 - r * 0.14, r * 2, r * 0.28);
    }
    ctx.restore();
  }
  if (planet.kind === 'rock' || planet.kind === 'volcanic') {
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    const craters = [[-0.3, -0.2, 0.16], [0.25, 0.3, 0.12], [0.35, -0.35, 0.09], [-0.05, 0.45, 0.1]];
    for (const [cx, cy, cr] of craters) {
      ctx.beginPath();
      ctx.arc(sx + cx * r, sy + cy * r, cr * r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (planet.kind === 'volcanic') {
    ctx.fillStyle = `rgba(255, 120, 40, ${0.5 + 0.3 * Math.sin(time * 2)})`;
    ctx.beginPath();
    ctx.arc(sx + r * 0.2, sy - r * 0.1, r * 0.12, 0, Math.PI * 2);
    ctx.fill();
  }

  // Scanned worlds wear a soft charted halo; unscanned ones stay mysterious.
  if (planet.scanned) {
    ctx.strokeStyle = 'rgba(125, 231, 255, 0.7)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(sx, sy, r + 6, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (zoom > 0.45) {
    ctx.fillStyle = '#e8f2ff';
    ctx.font = `600 ${Math.max(11, 13 * zoom)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(planet.name.toUpperCase(), sx, sy + r + 16);
    if (planet.scanned) {
      ctx.fillStyle = RESOURCES[planet.resource].color;
      ctx.font = `${Math.max(10, 11 * zoom)}px system-ui, sans-serif`;
      ctx.fillText(RESOURCES[planet.resource].label, sx, sy + r + 30);
    }
  }
}

function drawSite(ctx, toScreen, site, time, zoom) {
  const [sx, sy] = toScreen(site.x, site.y);
  const r = Math.max(3, site.size * zoom);
  if (sx < -60 || sx > VIEW.width + 60 || sy < -60 || sy > VIEW.height + 60) return;
  ctx.save();
  ctx.translate(sx, sy);
  if (site.key === 'station') {
    ctx.rotate(time * 0.15);
    ctx.strokeStyle = '#9fd8ff';
    ctx.lineWidth = 2;
    ctx.strokeRect(-r, -r * 0.32, r * 2, r * 0.64);
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.42, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.lineTo(0, r);
    ctx.stroke();
  } else if (site.key === 'derelict') {
    ctx.rotate(0.5);
    ctx.fillStyle = '#8a7a5c';
    ctx.fillRect(-r, -r * 0.3, r * 2, r * 0.6);
    ctx.fillStyle = '#5c4f3c';
    ctx.fillRect(-r * 0.4, -r * 0.7, r * 0.5, r * 1.4);
    ctx.fillStyle = `rgba(255, 80, 60, ${0.4 + 0.4 * Math.sin(time * 3)})`;
    ctx.beginPath();
    ctx.arc(r * 0.7, 0, 2.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (site.key === 'comet') {
    const tail = 26 * zoom + 18 * Math.sin(time * 1.2);
    const grad = ctx.createLinearGradient(0, 0, -tail, 0);
    grad.addColorStop(0, 'rgba(190, 230, 255, 0.8)');
    grad.addColorStop(1, 'rgba(190, 230, 255, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.4);
    ctx.lineTo(-tail, 0);
    ctx.lineTo(0, r * 0.4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#dff4ff';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (site.key === 'anomaly') {
    const pulse = 1 + 0.25 * Math.sin(time * 2.4);
    ctx.strokeStyle = site.visited ? 'rgba(255, 127, 212, 0.5)' : '#ff7fd4';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, r * pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.45 * pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ff7fd4';
    ctx.beginPath();
    ctx.arc(0, 0, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  if (zoom > 0.45) {
    ctx.fillStyle = site.key === 'anomaly' && !site.visited ? '#ff7fd4' : '#cfe6ff';
    ctx.font = `600 ${Math.max(11, 12 * zoom)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(site.name.toUpperCase(), sx, sy + r + 16);
  }
}

function drawAsteroid(ctx, toScreen, rock, zoom) {
  const [sx, sy] = toScreen(rock.x, rock.y);
  const r = Math.max(1.5, rock.size * zoom);
  if (sx < -r - 10 || sx > VIEW.width + r + 10 || sy < -r - 10 || sy > VIEW.height + r + 10) return;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(rock.rot);
  ctx.fillStyle = '#7a6f5e';
  ctx.beginPath();
  for (let i = 0; i < 7; i += 1) {
    const a = (i / 7) * Math.PI * 2;
    const rr = r * (0.75 + 0.25 * Math.sin(i * 2.7 + rock.orbit));
    const px = Math.cos(a) * rr;
    const py = Math.sin(a) * rr;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawShip(ctx, toScreen, ship, time, zoom) {
  const [sx, sy] = toScreen(ship.x, ship.y);
  const r = Math.max(5, SHIP.radius * zoom);
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(ship.angle + Math.PI / 2);
  if (ship.thrusting) {
    const flicker = 0.7 + 0.3 * Math.sin(time * 40);
    const flame = ctx.createLinearGradient(0, r * 0.8, 0, r * 2.4 * flicker);
    flame.addColorStop(0, 'rgba(255, 220, 120, 0.95)');
    flame.addColorStop(0.5, 'rgba(255, 140, 50, 0.7)');
    flame.addColorStop(1, 'rgba(255, 80, 20, 0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-r * 0.45, r * 0.7);
    ctx.lineTo(0, r * 2.4 * flicker);
    ctx.lineTo(r * 0.45, r * 0.7);
    ctx.closePath();
    ctx.fill();
  }
  // The Kestrel: a swept dart hull with a cyan canopy stripe.
  ctx.fillStyle = '#dfe8f2';
  ctx.strokeStyle = '#5a7089';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(0, -r * 1.4);
  ctx.lineTo(r * 0.85, r * 0.9);
  ctx.lineTo(r * 0.35, r * 0.55);
  ctx.lineTo(-r * 0.35, r * 0.55);
  ctx.lineTo(-r * 0.85, r * 0.9);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#37e0ff';
  ctx.beginPath();
  ctx.moveTo(0, -r * 0.9);
  ctx.lineTo(r * 0.32, r * 0.1);
  ctx.lineTo(-r * 0.32, r * 0.1);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Scoop shimmer while refuelling from a gas giant.
  if (ship.scooping) {
    ctx.strokeStyle = `rgba(127, 231, 255, ${0.4 + 0.3 * Math.sin(time * 6)})`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(sx, sy, r + 10 + 4 * Math.sin(time * 6), 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawNavArrow(ctx, toScreen, ship, navTarget, zoom) {
  if (!navTarget) return;
  const [sx, sy] = toScreen(ship.x, ship.y);
  const [tx, ty] = toScreen(navTarget.x, navTarget.y);
  const dx = tx - sx;
  const dy = ty - sy;
  const dist = Math.hypot(dx, dy);
  if (dist < 120) return; // on screen already: no arrow needed
  const angle = Math.atan2(dy, dx);
  const edge = 46;
  const ax = VIEW.width / 2 + Math.cos(angle) * (Math.min(VIEW.width, VIEW.height) / 2 - edge);
  const ay = VIEW.height / 2 + Math.sin(angle) * (Math.min(VIEW.width, VIEW.height) / 2 - edge);
  ctx.save();
  ctx.translate(ax, ay);
  ctx.rotate(angle);
  ctx.fillStyle = 'rgba(125, 231, 255, 0.9)';
  ctx.beginPath();
  ctx.moveTo(14, 0);
  ctx.lineTo(-8, -9);
  ctx.lineTo(-8, 9);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = 'rgba(207, 230, 255, 0.9)';
  ctx.font = '600 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${navTarget.name.toUpperCase()} ${Math.round(dist / zoom / 100) * 100}km`, ax, ay + 26);
}

function drawScanRing(ctx, toScreen, mission, zoom) {
  if (!mission.scanTarget) return;
  const [sx, sy] = toScreen(mission.scanTarget.x, mission.scanTarget.y);
  const r = (mission.scanTarget.size + 26) * zoom;
  ctx.strokeStyle = 'rgba(125, 231, 255, 0.85)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(sx, sy, r, -Math.PI / 2, -Math.PI / 2 + mission.scanProgress * Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(125, 231, 255, 0.25)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(sx, sy, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#7fe7ff';
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`SCANNING ${Math.round(mission.scanProgress * 100)}%`, sx, sy - r - 12);
}

function drawMinimap(ctx, world, ship, w, h) {
  const size = 168;
  const x0 = w - size - 16;
  const y0 = h - size - 16;
  const scale = size / WORLD.size;
  ctx.fillStyle = 'rgba(4, 10, 24, 0.72)';
  ctx.strokeStyle = 'rgba(125, 231, 255, 0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.rect(x0, y0, size, size);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#ffb84d';
  ctx.beginPath();
  ctx.arc(x0 + world.centre * scale, y0 + world.centre * scale, 4, 0, Math.PI * 2);
  ctx.fill();
  for (const planet of world.planets) {
    ctx.fillStyle = planet.scanned ? '#7fe7ff' : planet.tint;
    ctx.beginPath();
    ctx.arc(x0 + planet.x * scale, y0 + planet.y * scale, planet.scanned ? 3.4 : 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const site of world.sites) {
    ctx.fillStyle = site.key === 'station' ? '#9fd8ff' : '#ff7fd4';
    ctx.fillRect(x0 + site.x * scale - 2, y0 + site.y * scale - 2, 4, 4);
  }
  // The ship blinks white on the map.
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(x0 + ship.x * scale, y0 + ship.y * scale, 3.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(207, 230, 255, 0.85)';
  ctx.font = '600 10px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('VEYRA REACH — CHART', x0, y0 - 6);
}

function drawToasts(ctx, mission, w) {
  const now = mission.toasts;
  now.forEach((t, i) => {
    const alpha = Math.min(1, (4 - t.age) / 0.6, t.age / 0.15 + 0.2);
    const y = 132 + i * 64;
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    ctx.fillStyle = 'rgba(4, 12, 28, 0.78)';
    const tw = Math.min(560, ctx.measureText(t.text).width + 260);
    ctx.fillRect(w / 2 - tw / 2, y - 26, tw, 52);
    ctx.strokeStyle = '#ffd94d';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(w / 2 - tw / 2, y - 26, tw, 52);
    ctx.fillStyle = '#ffd94d';
    ctx.font = '700 24px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(t.text, w / 2, y);
    if (t.sub) {
      ctx.fillStyle = '#dfe9ff';
      ctx.font = '14px system-ui, sans-serif';
      ctx.fillText(t.sub, w / 2, y + 20);
    }
  });
  ctx.globalAlpha = 1;
}

function drawFlareVignette(ctx, w, h, time) {
  const pulse = 0.10 + 0.05 * Math.sin(time * 5);
  const grad = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.32, w / 2, h / 2, Math.max(w, h) * 0.7);
  grad.addColorStop(0, 'rgba(255, 90, 40, 0)');
  grad.addColorStop(1, `rgba(255, 90, 40, ${pulse})`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
}
