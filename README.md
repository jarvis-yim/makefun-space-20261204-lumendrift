[![make.fun](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/jarvis-yim/makefun-space-20261204-lumendrift/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/jarvis-yim/makefun-space-20261204-lumendrift/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)

# Lumen Drift — Survey of the Veyra Reach

An original space exploration game for the make.fun "Make the best space
exploration game" bounty. One skiff, nine worlds, eight minutes on the
clock: chart every planet, mine what it hides, sell it at Harborlight —
and follow the signal singing out past Halcyon.

## How to play

- Thrust: W / Up, Steer: A / D or Left / Right, Brake: S / Down
- Scan: hold E near a world or site (holding still scans faster)
- Mine: hold SPACE near a scanned world's deposit
- Mouse: click a planet or site to set a course — the nav arrow points the way
- M: star-chart view of the whole Reach, P: pause, R: restart

Fuel burns while the engine runs. Dock at Harborlight Station to refuel,
repair and sell ore, or scoop hydrogen by hovering close to the gas giant
Thessaly. The asteroid belt bites — a hull at zero ends the run. Solar
flares scorch anything too close to Veyra Prime while they rage.

Survey value is the score: scanning a world banks its worth, mining and
selling ore adds more, and the derelict SS Meridian, Ilyra's Comet and the
Quiet Signal each hide a bonus. Reach 5,000 survey value before the shift
ends to complete the survey — decoding the Quiet Signal charts every
uncharted world at once.

## Running it

Serve `game/` with any static server and open `game/index.html` in a
desktop browser. For local development:

```text
node serve.ts
```

then open http://localhost:8080. No build step, no network requests:
every file the game loads sits under `game/`, and all sound is
synthesised in WebAudio.

## Layout

- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to
  `/output` and writes `dossier.json`
- `game/index.html`, `game/style.css` — page shell and HUD
- `game/src/config.js` — tuning and the content tables (worlds, resources)
- `game/src/random.js` — seeded RNG so one seed builds one Reach
- `game/src/world.js` — the star system: orbits, belt, starfield
- `game/src/ship.js` — the Kestrel: thrust, drift, fuel, hull, docking
- `game/src/input.js` — keyboard and mouse
- `game/src/audio.js` — synthesised engine hum, scan pings, discovery chimes
- `game/src/discoveries.js` — scanning, mining, selling, the discovery log
- `game/src/game.js` — the rules engine both the game and the screenshots step
- `game/src/render.js` — canvas drawing: star, worlds, sites, ship, minimap
- `game/src/shots.js` — the screenshot scenes (`?shot=start|survey|discovery|complete`)
- `game/src/main.js` — boot, loop, HUD and screens
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged
