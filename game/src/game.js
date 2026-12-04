// The rules engine: one shared step for the live game and the screenshot
// autopilot. It owns the whole game state (world, ship, mission, screens)
// and advances it by dt seconds under a control bundle.

import { SHIP } from './config.js';
import { createMission, stepDiscoveries } from './discoveries.js';
import { createShip, damageHull, stepShip } from './ship.js';
import { createWorld, distance, homeStation, stepWorld } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';

/** A fresh run: a new Reach, a docked skiff and an empty mission log. */
export function createGameState(seed) {
  const world = createWorld(seed);
  const ship = createShip(homeStation(world));
  const mission = createMission();
  return {
    world,
    ship,
    mission,
    seed,
    screen: SCREEN_TITLE,
    paused: false,
    mapMode: false,
    navTarget: null,
    time: 0,
    lastHitAt: -10,
  };
}

/**
 * Advance one tick. `controls` is {thrust, brake, left, right, scan, mine}.
 * Returns sound events: {burning, scan, discovery, thud, sell, warning}.
 */
export function stepGame(state, controls, dt) {
  const events = {};
  state.time += dt;
  stepWorld(state.world, dt);
  events.burning = stepShip(state.ship, controls, dt);
  stepDiscoveries(state.world, state.ship, state.mission, controls, dt, events);
  checkAsteroidHits(state, events);
  if (state.mission.finished && state.screen === SCREEN_PLAY) {
    state.screen = SCREEN_OVER;
  }
  return events;
}

/** Rock strikes: bounce the skiff off and dent the hull, at most once a second. */
function checkAsteroidHits(state, events) {
  const { world, ship } = state;
  if (state.time - state.lastHitAt < 1.2) return;
  for (const rock of world.asteroids) {
    const d = distance(ship.x, ship.y, rock.x, rock.y);
    if (d < rock.size + SHIP.radius) {
      state.lastHitAt = state.time;
      const destroyed = damageHull(ship, 8);
      // Shove the skiff clear of the rock so it is not hit twice at once.
      const push = Math.max(0.001, d);
      const nx = (ship.x - rock.x) / push;
      const ny = (ship.y - rock.y) / push;
      ship.x = rock.x + nx * (rock.size + SHIP.radius + 4);
      ship.y = rock.y + ny * (rock.size + SHIP.radius + 4);
      ship.vx = nx * 140 + ship.vx * 0.3;
      ship.vy = ny * 140 + ship.vy * 0.3;
      events.thud = true;
      if (destroyed) state.mission.finished = 'destroyed';
      return;
    }
  }
}

export function startGame(state) {
  state.screen = SCREEN_PLAY;
  state.mission.startedAt = state.time;
}

/** Start over from the same seed: a fresh Reach, skiff and mission. */
export function restartGame(state) {
  const fresh = createGameState(state.seed);
  fresh.screen = SCREEN_PLAY;
  return fresh;
}
