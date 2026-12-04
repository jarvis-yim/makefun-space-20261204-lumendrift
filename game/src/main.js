// Lumen Drift — boot, game loop, HUD and screens. The loop steps the
// rules engine, plays the sound events it returns, and keeps the HUD's
// numbers, bars and discovery log in step with the mission.

import { KEYS, RESOURCES, SCAN, SHIP, VIEW, WORLD } from './config.js';
import { createAudio, playDiscovery, playScan, playSell, playThud, playWarning, setThrustSound, unlockAudio } from './audio.js';
import { createGameState, restartGame, startGame, stepGame } from './game.js';
import { attachInput, clearPressed, createInput, readControls, wasClicked, wasPressed } from './input.js';
import { cameraFor, drawWorld } from './render.js';
import { missionProgress, scannableBody } from './discoveries.js';
import { stageShot } from './shots.js';
import { distance } from './world.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW.width;
canvas.height = VIEW.height;

const hud = {
  fuelBar: document.getElementById('fuel-bar'),
  fuelText: document.getElementById('fuel-text'),
  hullBar: document.getElementById('hull-bar'),
  hullText: document.getElementById('hull-text'),
  surveyText: document.getElementById('survey-text'),
  surveyBar: document.getElementById('survey-bar'),
  creditsText: document.getElementById('credits-text'),
  oreText: document.getElementById('ore-text'),
  timeText: document.getElementById('time-text'),
  chartedText: document.getElementById('charted-text'),
  logList: document.getElementById('log-list'),
  objectiveText: document.getElementById('objective-text'),
  hintText: document.getElementById('hint-text'),
  titleScreen: document.getElementById('title-screen'),
  overScreen: document.getElementById('over-screen'),
  overTitle: document.getElementById('over-title'),
  overStats: document.getElementById('over-stats'),
  pauseScreen: document.getElementById('pause-screen'),
};

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') ?? '7') || 7;

let state = shotName ? stageShot(shotName, seed) : createGameState(seed);
const input = createInput();
attachInput(input, canvas);
const audio = createAudio();
let visualTime = 0;
let lastTimestamp = 0;
let warnedFuel = false;
let warnedHull = false;

document.getElementById('start-button').addEventListener('click', () => {
  unlockAudio(audio);
  startGame(state);
});
document.getElementById('restart-button').addEventListener('click', () => {
  unlockAudio(audio);
  state = restartGame(state);
});
document.getElementById('again-button').addEventListener('click', () => {
  unlockAudio(audio);
  state = restartGame(state);
});
window.addEventListener('keydown', () => unlockAudio(audio), { once: true });
window.addEventListener('mousedown', () => unlockAudio(audio), { once: true });

function formatClock(seconds) {
  const left = Math.max(0, Math.ceil(seconds));
  const minutes = Math.floor(left / 60);
  const secs = left % 60;
  return `${minutes}:${String(secs).padStart(2, '0')}`;
}

function formatElapsed(seconds) {
  const minutes = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${minutes}:${String(secs).padStart(2, '0')}`;
}

/** Keep the HUD's numbers, bars and log in step with the mission. */
function updateHud() {
  const { ship, mission, world } = state;
  const progress = missionProgress(mission, world);
  hud.fuelBar.style.width = `${ship.fuel.toFixed(1)}%`;
  hud.fuelText.textContent = `FUEL ${ship.fuel.toFixed(0)}%`;
  hud.fuelBar.classList.toggle('low', ship.fuel < 25);
  hud.hullBar.style.width = `${ship.hull.toFixed(1)}%`;
  hud.hullText.textContent = `HULL ${ship.hull.toFixed(0)}%`;
  hud.hullBar.classList.toggle('low', ship.hull < 30);
  hud.surveyText.textContent = `${mission.surveyValue.toLocaleString('en-US')}`;
  hud.surveyBar.style.width = `${(progress.fraction * 100).toFixed(1)}%`;
  hud.creditsText.textContent = `${mission.credits.toLocaleString('en-US')} cr`;
  const oreLabel = mission.oreKind ? RESOURCES[mission.oreKind].label : '—';
  hud.oreText.textContent = mission.ore > 0 ? `${mission.ore.toFixed(0)}u ${oreLabel}` : `0u —`;
  hud.timeText.textContent = formatClock(WORLD.missionSeconds - mission.elapsed);
  hud.chartedText.textContent = `CHARTED ${progress.charted}`;
  hud.objectiveText.textContent = mission.finished
    ? 'DONE'
    : WORLD.surveyTarget.toLocaleString('en-US');

  const near = scannableBody(world, ship);
  if (state.screen === 'play' && near && !mission.finished) {
    const what = near.body === 'planet'
      ? (near.scanned ? `Mine ${near.name} — hold SPACE` : `Scan ${near.name} — hold E`)
      : (near.visited ? `${near.name} — surveyed` : `Scan ${near.name} — hold E`);
    hud.hintText.textContent = what;
  } else if (state.screen === 'play') {
    hud.hintText.textContent = state.navTarget
      ? `En route to ${state.navTarget.name} — click a world to retarget`
      : 'Click a planet to set a course — W thrust, A/D steer, E scan, SPACE mine';
  } else {
    hud.hintText.textContent = '';
  }

  const lines = mission.log.map((entry) => {
    const cls = entry.kind === 'warn' ? 'warn' : entry.kind === 'win' ? 'win' : entry.kind === 'sale' ? 'sale' : '';
    return `<li class="${cls}"><span class="log-time">${formatElapsed(entry.at)}</span> ${entry.text}</li>`;
  });
  hud.logList.innerHTML = lines.join('') || '<li><span class="log-time">--:--</span> No discoveries yet — fly to a world and hold E to scan.</li>';
}

function showOver() {
  const { mission, world } = state;
  const progress = missionProgress(mission, world);
  const titles = {
    complete: 'SURVEY COMPLETE',
    time: 'SHIFT OVER',
    adrift: 'ADRIFT',
    destroyed: 'KESTREL LOST',
  };
  hud.overTitle.textContent = titles[mission.finished] ?? 'MISSION OVER';
  hud.overStats.innerHTML = [
    `Survey value <b>${mission.surveyValue.toLocaleString('en-US')}</b> of ${WORLD.surveyTarget.toLocaleString('en-US')}`,
    `Worlds charted <b>${progress.charted}</b>`,
    `Credits earned <b>${mission.credits.toLocaleString('en-US')} cr</b>`,
    `Time on the clock <b>${formatElapsed(mission.elapsed)}</b>`,
    mission.finished === 'complete'
      ? 'The Veyra Reach is charted. Harborlight salutes the Kestrel.'
      : 'The Reach keeps its secrets — for now. Press R to fly again.',
  ].map((line) => `<li>${line}</li>`).join('');
  hud.overScreen.classList.remove('hidden');
}

function setScreenVisibility() {
  hud.titleScreen.classList.toggle('hidden', state.screen !== 'title');
  hud.pauseScreen.classList.toggle('hidden', !(state.screen === 'play' && state.paused));
  if (state.screen === 'over') showOver();
  else hud.overScreen.classList.add('hidden');
}

/** Turn a canvas click into a nav target: the nearest body to the click. */
function handleClick() {
  if (state.screen !== 'play' || state.paused) return;
  const camera = cameraFor(state.ship, state.mapMode);
  const wx = (input.mouse.clickX - VIEW.width / 2) / camera.zoom + camera.x;
  const wy = (input.mouse.clickY - VIEW.height / 2) / camera.zoom + camera.y;
  let best = null;
  let bestDistance = 160;
  const consider = (body) => {
    const d = distance(wx, wy, body.x, body.y) - body.size;
    if (d < bestDistance) {
      bestDistance = d;
      best = body;
    }
  };
  for (const planet of state.world.planets) consider(planet);
  for (const site of state.world.sites) consider(site);
  state.navTarget = best;
}

/** One animation frame: step, sound, draw, HUD. */
function frame(timestamp) {
  const dt = Math.min(1 / 30, Math.max(0, (timestamp - lastTimestamp) / 1000 || 0));
  lastTimestamp = timestamp;
  visualTime += dt;

  if (!shotName) {
    if (wasPressed(input, KEYS.pause) && state.screen === 'play') state.paused = !state.paused;
    if (wasPressed(input, KEYS.restart)) state = restartGame(state);
    if (wasPressed(input, KEYS.map) && state.screen === 'play') state.mapMode = !state.mapMode;
    if (wasClicked(input)) handleClick();
    if (state.screen === 'title' && (input.keys.size > 0 || wasClicked(input))) startGame(state);
  }

  let events = {};
  if (state.screen === 'play' && !state.paused && !shotName) {
    const controls = readControls(input);
    events = stepGame(state, controls, dt);
    if (events.scan) playScan(audio);
    if (events.discovery) playDiscovery(audio);
    if (events.thud) playThud(audio);
    if (events.sell) playSell(audio);
    if (events.warning) playWarning(audio);
    setThrustSound(audio, events.burning ? 1 : 0);
    if (state.ship.fuel < 20 && !warnedFuel) {
      warnedFuel = true;
      playWarning(audio);
    } else if (state.ship.fuel > 30) warnedFuel = false;
    if (state.ship.hull < 30 && !warnedHull) {
      warnedHull = true;
      playWarning(audio);
    } else if (state.ship.hull > 40) warnedHull = false;
  } else {
    setThrustSound(audio, 0);
  }

  const camera = cameraFor(state.ship, state.mapMode);
  drawWorld(ctx, state.world, state.ship, state.mission, camera, visualTime, state.navTarget);
  updateHud();
  setScreenVisibility();
  clearPressed(input);
  window.requestAnimationFrame(frame);
}

updateHud();
window.requestAnimationFrame(frame);
