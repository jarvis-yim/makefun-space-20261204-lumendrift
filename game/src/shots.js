// The screenshot scenes behind ?shot=start|survey|discovery|complete.
// Each one plays the real rules forward from a fresh world, steered by a
// simple autopilot (point at the nearest uncharted world, thrust when lined
// up, brake to scan, mine a little, run home when the tanks run low), so
// the frame is what a real game looks like and one seed always gives the
// same frame.

import { SCAN, WORLD } from './config.js';
import { scannableBody } from './discoveries.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, createGameState, stepGame } from './game.js';
import { distance, homeStation } from './world.js';

const STEP = 1 / 30;
const START_SECONDS = 5;
const SURVEY_LIMIT_SECONDS = 120;
const DISCOVERY_LIMIT_SECONDS = 300;
const COMPLETE_LIMIT_SECONDS = 600;

function normAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

/**
 * Pick where the autopilot flies next: home when the tanks are low or the
 * hold is full, the anomaly once the first find is banked (discovery
 * scene), else the nearest uncharted world or unvisited site, else the
 * nearest scanned world with ore left to mine.
 */
function pickTarget(state, preferAnomaly, skip) {
  const { world, ship, mission } = state;
  const station = homeStation(world);
  if (ship.fuel < 35 || mission.ore >= WORLD.cargoCap - 2) return station;
  if (preferAnomaly && mission.surveyValue > 0) {
    const anomaly = world.sites.find((s) => s.key === 'anomaly');
    if (anomaly && !anomaly.visited) return anomaly;
  }
  let best = null;
  let bestDistance = Infinity;
  for (const planet of world.planets) {
    if (planet.scanned) continue;
    const d = distance(ship.x, ship.y, planet.x, planet.y);
    if (d < bestDistance) {
      bestDistance = d;
      best = planet;
    }
  }
  if (best) return best;
  for (const site of world.sites) {
    if (site.key === 'station' || site.visited) continue;
    const d = distance(ship.x, ship.y, site.x, site.y);
    if (d < bestDistance) {
      bestDistance = d;
      best = site;
    }
  }
  if (best) return best;
  // Nothing new to chart: mine the nearest scanned world with ore left.
  if (mission.ore < WORLD.cargoCap - 2) {
    best = null;
    bestDistance = Infinity;
    for (const planet of world.planets) {
      if (!planet.scanned || planet.yield - planet.mined <= 0 || skip.has(planet.id)) continue;
      const d = distance(ship.x, ship.y, planet.x, planet.y);
      if (d < bestDistance) {
        bestDistance = d;
        best = planet;
      }
    }
    if (best) return best;
  }
  return station;
}

/**
 * One tick of autopilot. `mem` remembers which body it is mining and for
 * how long, so it moves on once a deposit has given up enough ore.
 */
function autopilot(state, mem, options) {
  const { ship, mission } = state;
  // A sold hold reopens every deposit: the autopilot may mine them again.
  if (mission.ore === 0 && mem.skip.size > 0) mem.skip.clear();
  const target = pickTarget(state, options.preferAnomaly, mem.skip);
  if (mem.targetId !== target.id) {
    mem.targetId = target.id;
    mem.mineTime = 0;
  }
  const dx = target.x - ship.x;
  const dy = target.y - ship.y;
  const dist = Math.hypot(dx, dy);
  const speed = Math.hypot(ship.vx, ship.vy);
  const want = Math.atan2(dy, dx);
  const diff = normAngle(want - ship.angle);
  const controls = { thrust: false, brake: false, left: false, right: false, scan: false, mine: false };

  if (diff > 0.12) controls.right = true;
  else if (diff < -0.12) controls.left = true;

  const inMineRange = target.body === 'planet' && target.scanned && dist < target.size + SCAN.mineRange;
  const mining = inMineRange && mission.ore < WORLD.cargoCap && mem.mineTime < options.mineBudget;
  if (mining) {
    controls.mine = true;
    mem.mineTime += STEP;
    if (mem.mineTime >= options.mineBudget) mem.skip.add(target.id);
  }

  // Scan whatever body is actually nearest and in range, holding still:
  // the nearest body is what the scan lands on, not always the target.
  // Only a body with something left to find is worth stopping for.
  const near = scannableBody(state.world, ship);
  const worthScanning = near
    && ((near.body === 'planet' && !near.scanned)
      || (near.body === 'site' && near.key !== 'station' && !near.visited));
  if (worthScanning && dist < target.size + SCAN.range + 320) {
    // Arrival mode: kill speed first, then hold the scan, creeping closer
    // if the body is still out of comfortable range.
    if (speed > 50) {
      controls.brake = true;
    } else {
      controls.scan = true;
      if (dist > target.size + 130 && Math.abs(diff) < 0.5) controls.thrust = true;
    }
  } else if (dist > target.size + 110) {
    if (Math.abs(diff) < 0.5) controls.thrust = true;
  } else if (speed > 60) {
    controls.brake = true;
  }

  // Dodge rocks: a rock close ahead wins over the course — steer to the
  // side it is not on and cut the engine until it is past.
  let dodge = null;
  let dodgeDistance = 150;
  for (const rock of state.world.asteroids) {
    const d = distance(ship.x, ship.y, rock.x, rock.y);
    if (d < dodgeDistance) {
      dodgeDistance = d;
      dodge = rock;
    }
  }
  if (dodge) {
    const toRock = Math.atan2(dodge.y - ship.y, dodge.x - ship.x);
    const rel = normAngle(toRock - ship.angle);
    if (Math.abs(rel) < 1.2) {
      controls.thrust = false;
      controls.left = rel > 0;
      controls.right = rel <= 0;
    }
  }
  return controls;
}

/**
 * Set the game to the named scene and return the state to draw. Unknown
 * names fall back to the title scene.
 */
export function stageShot(name, seed) {
  const state = createGameState(seed);
  if (name !== 'survey' && name !== 'discovery' && name !== 'complete') {
    for (let i = 0; i < START_SECONDS / STEP; i += 1) {
      stepGame(state, { thrust: false, brake: false, left: false, right: false, scan: false, mine: false }, STEP);
    }
    state.screen = SCREEN_TITLE;
    return state;
  }

  const mem = { targetId: null, mineTime: 0, skip: new Set() };
  const options = {
    preferAnomaly: name !== 'survey',
    mineBudget: name === 'complete' ? 4 : 6,
  };
  const limit = name === 'complete' ? COMPLETE_LIMIT_SECONDS : name === 'discovery' ? DISCOVERY_LIMIT_SECONDS : SURVEY_LIMIT_SECONDS;
  for (let i = 0; i < limit / STEP; i += 1) {
    stepGame(state, autopilot(state, mem, options), STEP);
    const { mission } = state;
    if (name === 'survey') {
      const scanned = state.world.planets.filter((p) => p.scanned).length;
      const freshToast = mission.toasts.some((t) => t.age < 1.2);
      if (scanned >= 2 && freshToast) break;
    }
    if (name === 'discovery' && mission.anomalySolved) break;
    if (name === 'complete' && mission.finished) break;
  }
  state.screen = state.mission.finished ? SCREEN_OVER : SCREEN_PLAY;
  // Toasts fade in over their first instants: hold every toast at full
  // strength so the discovery lands in the frame, not mid-fade.
  for (const t of state.mission.toasts) t.age = 0.5;
  return state;
}
