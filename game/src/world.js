// The Veyra Reach: builds the star system and steps it forward.
// Planets orbit the star, the comet drifts on a long ellipse, and the
// asteroid belt tumbles in place. Nothing here draws or listens to input;
// it only owns positions, orbits and what has been found.

import { ASTEROIDS, PLANETS, SITES, WORLD } from './config.js';
import { makeRandom } from './random.js';

export const BODY_STAR = 'star';
export const BODY_PLANET = 'planet';
export const BODY_SITE = 'site';
export const BODY_ASTEROID = 'asteroid';

/** Distance between two points. */
export function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/**
 * Build a fresh Reach from a seed. Planets keep their tabled orbits but get
 * staggered starting angles and slightly elliptical paths, so every seed
 * reads as the same system seen from a different moment.
 */
export function createWorld(seed) {
  const rng = makeRandom(seed);
  const centre = WORLD.size / 2;
  const planets = PLANETS.map((def, index) => {
    const angle = rng.range(0, Math.PI * 2);
    const speed = 30 / def.orbit; // all worlds drift at ~30 units/s, inner ones turning faster
    return {
      id: `planet-${index}`,
      body: BODY_PLANET,
      name: def.name,
      kind: def.kind,
      orbit: def.orbit,
      size: def.size,
      tint: def.tint,
      resource: def.resource,
      yield: def.yield,
      bands: def.bands,
      rings: def.rings,
      scoop: Boolean(def.scoop),
      angle,
      speed,
      scanned: false,
      mined: 0, // ore units already taken from this world
      x: centre + Math.cos(angle) * def.orbit,
      y: centre + Math.sin(angle) * def.orbit,
    };
  });

  const sites = Object.entries(SITES).map(([key, def]) => ({
    id: `site-${key}`,
    body: BODY_SITE,
    key,
    name: def.name,
    orbit: def.orbit,
    angle: def.angle,
    size: def.size,
    value: def.value ?? 0,
    visited: false,
    x: centre + Math.cos(def.angle) * def.orbit,
    y: centre + Math.sin(def.angle) * def.orbit,
  }));

  const asteroids = [];
  for (let i = 0; i < ASTEROIDS.count; i += 1) {
    const angle = rng.range(0, Math.PI * 2);
    const orbit = rng.range(ASTEROIDS.beltInner, ASTEROIDS.beltOuter);
    asteroids.push({
      id: `rock-${i}`,
      body: BODY_ASTEROID,
      angle,
      orbit,
      size: rng.range(ASTEROIDS.minSize, ASTEROIDS.maxSize),
      spin: rng.range(-0.6, 0.6),
      rot: rng.range(0, Math.PI * 2),
      speed: 18 / orbit, // the belt tumbles along at ~18 units/s
      x: centre + Math.cos(angle) * orbit,
      y: centre + Math.sin(angle) * orbit,
    });
  }

  // A fixed starfield, three depths deep, so the camera parallax never
  // repeats a pattern the player can learn.
  const stars = [];
  for (let layer = 0; layer < 3; layer += 1) {
    const count = [260, 170, 90][layer];
    for (let i = 0; i < count; i += 1) {
      stars.push({
        x: rng.range(0, WORLD.size),
        y: rng.range(0, WORLD.size),
        size: rng.range(0.6, 1.4 + layer * 0.7),
        depth: 0.25 + layer * 0.25,
        twinkle: rng.range(0, Math.PI * 2),
      });
    }
  }

  return { seed, centre, planets, sites, asteroids, stars, time: 0 };
}

/** Advance every orbit by dt seconds. */
export function stepWorld(world, dt) {
  world.time += dt;
  for (const planet of world.planets) {
    planet.angle += planet.speed * dt;
    planet.x = world.centre + Math.cos(planet.angle) * planet.orbit;
    planet.y = world.centre + Math.sin(planet.angle) * planet.orbit;
  }
  for (const rock of world.asteroids) {
    rock.angle += rock.speed * dt;
    rock.rot += rock.spin * dt;
    rock.x = world.centre + Math.cos(rock.angle) * rock.orbit;
    rock.y = world.centre + Math.sin(rock.angle) * rock.orbit;
  }
  // The comet slides along its long ellipse; the other sites hold station.
  const comet = world.sites.find((site) => site.key === 'comet');
  if (comet) {
    comet.angle += 0.008 * dt;
    comet.x = world.centre + Math.cos(comet.angle) * comet.orbit * 1.15;
    comet.y = world.centre + Math.sin(comet.angle) * comet.orbit * 0.8;
  }
}

/** The nearest body of any kind to a point, with its distance. */
export function nearestBody(world, x, y) {
  let best = null;
  let bestDistance = Infinity;
  const consider = (body) => {
    const d = distance(x, y, body.x, body.y) - body.size;
    if (d < bestDistance) {
      bestDistance = d;
      best = body;
    }
  };
  for (const planet of world.planets) consider(planet);
  for (const site of world.sites) consider(site);
  return { body: best, distance: bestDistance };
}

/** The home station, where the skiff docks to refuel, repair and sell. */
export function homeStation(world) {
  return world.sites.find((site) => site.key === 'station');
}

/** How much of the Reach is charted: scanned planets and visited sites. */
export function surveyProgress(world) {
  const scanned = world.planets.filter((p) => p.scanned).length;
  const visited = world.sites.filter((s) => s.key !== 'station' && s.visited).length;
  const total = world.planets.length + 3; // three sites worth visiting
  return { scanned, visited, total, fraction: (scanned + visited) / total };
}
