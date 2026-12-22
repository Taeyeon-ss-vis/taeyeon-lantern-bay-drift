# Lantern Bay Drift: drift to charge a lantern, spend it to swap with the rival ahead

[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/Taeyeon-ss-vis/taeyeon-lantern-bay-drift/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/Taeyeon-ss-vis/taeyeon-lantern-bay-drift/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

Competition slug: `best-kart-racer-game-20261222-1600`
Repository: `Taeyeon-ss-vis/taeyeon-lantern-bay-drift`

Drifting charges a paper lantern, and spending a lit lantern swaps your kart's
place with the rival directly ahead, turning a lost corner into a position
steal. That one sentence is the whole game: every corner is a chance to light
the lantern, and a lit lantern makes the kart in front of you a target, not a
wall.

A complete kart racer at dusk in a lantern bay: teal water, warm paper
lanterns, coral and cream kerbs, and a chase camera that keeps the rival you
are about to steal from in frame.

## Counts

- **12 racers** with distinct colours and names, full starting grid
- **3 tracks**: Harbour Loop, Coral Crescent, Festival Docks
- **6 items**: Lantern Swap plus Ember Boost, Bubble Shield, Ink Slick,
  Firework Rocket, Tide Magnet
- **3 laps** per race, with lap timing, best lap, live standings and minimap
- Drift with two charge tiers and boost release, item crates, off-track
  slowdown in the water, plank shortcuts on two tracks, rival AI with mild
  rubber-banding, collisions, spin-out once per hit, countdown, pause,
  results podium, synthesized sound effects and music

## Screenshots

1. `screenshots/1-cover.jpg` - cover shot, lantern lit swap moment:
   mid-drift with a lit lantern, big swap arrows to the rival ahead, item
   crates ahead, plank shortcut sign, festival scenery in the water,
   12 racers, HUD and minimap. One of 3 tracks, 3 laps per race.
2. `screenshots/2-grid.jpg` - starting grid countdown: all 12 racers on
   the grid under the lantern gantry, game title in the HUD, countdown
   running clear of the karts.
3. `screenshots/3-final-lap.jpg` - final lap item action: firework
   rocket, ink slick, bubble shield, boost flames and a crate row,
   6 items in play on lap 3 of 3.
4. `screenshots/4-finish.jpg` - podium results: finish podium with mini
   karts and drivers, plus the results table for all 12 racers with
   lap times.

## How to play

| Input | Action |
| --- | --- |
| Arrows / WASD | Steer, accelerate, brake and reverse |
| Shift / Space | Drift. Release after a charge tier for a boost |
| F / Click | Spend a lit lantern: swap places with the rival ahead |
| E | Use the held item from a crate |
| Mouse move | Optional steering |
| P | Pause |
| R | Restart the race |
| M | Mute |
| Esc | Back to track select |
| 1 / 2 / 3, Enter | Choose a track and race |

Drifting fills the lantern meter. At full charge the lantern glows, arrows
point at the rival directly ahead, and one press swaps your places, headings
and momentum. Item crates give comeback-weighted items: racers further back
draw rockets and magnets more often. Water off the pier slows you down, so
racing lines and the plank shortcuts matter.

## Requirement map

| Requirement | Where it lives |
| --- | --- |
| Complete kart racer: track, grid, pickups, lap counter, finish | `game/src/race-state.js`, `game/src/render-hud.js` |
| Headline mechanic transforms the race | Lantern Swap in `game/src/race-state.js` (`useLantern`), charged by drift in `game/src/kart-physics.js` |
| Fun and depth: racing lines, comeback items, shortcuts | `game/src/track-layouts.js`, `game/src/items-and-lanterns.js`, `game/src/rival-ai.js` |
| Feel: drift tiers, boost release, hits spin once | `game/src/kart-physics.js` |
| Look: one dusk lantern bay theme, distinct kart colours | `game/src/render-track.js`, `game/src/render-karts.js` |
| Structure: one job per file, named for what it does | `game/src/` module list below |
| Static game, no network, references inside `game/` | `game/index.html` plus relative module imports only |
| Deterministic scenes and seed | `?shot=cover\|grid\|items\|finish`, `?seed=` in `game/src/screenshot-scenes.js` |

## Files

- `game/index.html` - page shell, canvas, no external assets
- `game/src/main.js` - menu, race loop, pause and results flow
- `game/src/track-layouts.js` - three circuit layouts and centreline building
- `game/src/race-state.js` - grid, laps, positions, items, lantern swaps
- `game/src/kart-physics.js` - grip, drift tiers, boost, spin-outs, racer list
- `game/src/rival-ai.js` - racing lines, cornering, rubber-banding, item use
- `game/src/items-and-lanterns.js` - item definitions and comeback weighting
- `game/src/render-track.js` - water, piers, kerbs, crates, lanterns, effects
- `game/src/render-karts.js` - karts, drivers, lantern glow, name tags
- `game/src/render-hud.js` - position, lap, item slots, minimap, standings
- `game/src/input-controls.js` - keyboard and mouse
- `game/src/audio-synth.js` - WebAudio engine, effects and music, starts on input
- `game/src/screenshot-scenes.js` - staged deterministic screenshot scenes
- `game/src/seeded-random.js` - seeded RNG and math helpers
- `main.ts` - copies `game/` and `screenshots/` to output, writes `dossier.json`
- `serve.ts` - local static server for `game/`
- `test-race.mjs` - headless logic and build tests

## Run and test

```sh
node serve.ts            # play at http://localhost:8080/
node test-race.mjs       # logic, file and build checks
MAKEFUN_OUTPUT_DIR=/tmp/lantern-out node main.ts
```

Screenshot scenes, rendered by the real engine:
`/?shot=cover`, `/?shot=grid`, `/?shot=items`, `/?shot=finish`, plus
`?seed=<text>` for a deterministic race and `?track=0|1|2` to pick a circuit.

## License

MIT, see `LICENSE`. All art is drawn in code on canvas; there are no external
assets and no network calls in the game.
