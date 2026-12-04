// The survey skiff SSV Kestrel: position, Newtonian drift, fuel and hull.
// Thrust burns fuel and builds velocity; nothing stops the ship except
// retro thrust or the drag that keeps its drift bounded.

import { SHIP, WORLD } from './config.js';

/** A fresh skiff, docked at Harborlight with full tanks and hull. */
export function createShip(home) {
  return {
    x: home.x + home.size + 46,
    y: home.y,
    vx: 0,
    vy: 0,
    angle: -Math.PI / 2, // nose up, away from the station
    fuel: SHIP.fuelMax,
    hull: SHIP.hullMax,
    thrusting: false,
    docked: true,
    scooping: false,
  };
}

/**
 * Step the ship one tick. `input` carries thrust/left/right/brake booleans.
 * Returns true while the main engine is burning, for the flame and sound.
 */
export function stepShip(ship, input, dt) {
  let burning = false;
  if (input.left) ship.angle -= SHIP.turnRate * dt;
  if (input.right) ship.angle += SHIP.turnRate * dt;
  if (input.thrust && ship.fuel > 0) {
    ship.vx += Math.cos(ship.angle) * SHIP.thrust * dt;
    ship.vy += Math.sin(ship.angle) * SHIP.thrust * dt;
    ship.fuel = Math.max(0, ship.fuel - SHIP.fuelBurn * dt);
    burning = true;
    ship.docked = false;
  }
  if (input.brake) {
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > 0) {
      const cut = Math.min(speed, SHIP.brake * dt);
      ship.vx -= (ship.vx / speed) * cut;
      ship.vy -= (ship.vy / speed) * cut;
    }
  }
  // Drag and the speed cap keep the skiff from ever running away.
  const drag = Math.max(0, 1 - SHIP.drag * dt);
  ship.vx *= drag;
  ship.vy *= drag;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed) {
    ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
    ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  // The Reach has an edge: the skiff bounces softly off the chart boundary.
  const margin = 60;
  if (ship.x < margin) { ship.x = margin; ship.vx = Math.abs(ship.vx) * 0.5; }
  if (ship.x > WORLD.size - margin) { ship.x = WORLD.size - margin; ship.vx = -Math.abs(ship.vx) * 0.5; }
  if (ship.y < margin) { ship.y = margin; ship.vy = Math.abs(ship.vy) * 0.5; }
  if (ship.y > WORLD.size - margin) { ship.y = WORLD.size - margin; ship.vy = -Math.abs(ship.vy) * 0.5; }
  ship.thrusting = burning;
  return burning;
}

/** Refuel and repair while docked; returns the credits the repairs cost. */
export function dockService(ship, credits, dt) {
  ship.fuel = Math.min(SHIP.fuelMax, ship.fuel + SHIP.fuelDock * dt);
  ship.vx = 0;
  ship.vy = 0;
  ship.docked = true;
  const missing = SHIP.hullMax - ship.hull;
  if (missing <= 0) return { credits, repaired: 0 };
  const affordable = Math.floor(credits / SHIP.repairCost);
  const repaired = Math.min(missing, Math.floor(SHIP.fuelDock * dt * 2), affordable);
  ship.hull += repaired;
  return { credits: credits - repaired * SHIP.repairCost, repaired };
}

/** Scoop hydrogen from a gas giant's upper atmosphere while close in. */
export function scoopFuel(ship, dt) {
  ship.fuel = Math.min(SHIP.fuelMax, ship.fuel + SHIP.fuelScoop * dt);
  ship.scooping = true;
}

/** Hull damage from a rock strike; returns true when the skiff breaks up. */
export function damageHull(ship, amount) {
  ship.hull = Math.max(0, ship.hull - amount);
  return ship.hull <= 0;
}

export function shipSpeed(ship) {
  return Math.hypot(ship.vx, ship.vy);
}
