# Lantern Cartographer

[![make.fun competition](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/c/best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/agetity/lantern-cartographer-maze/rank.svg)](https://make.fun/c/best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/agetity/lantern-cartographer-maze/reward.svg)](https://make.fun/c/best-maze-game-20261212-1200)

A maze game for the [make.fun best maze game competition](https://make.fun/c/best-maze-game-20261212-1200).

You are the Lantern Cartographer. Three seeded stone mazes — the Sunken
Library, the Flooded Vault, the Cartographer's Tomb — each bigger and
hungrier than the last. Gather every sun shard to unseal the glowing exit
gate, pocket brass keys to open violet doors, and rest at campfires before
your lantern oil runs out: every step burns oil, so a wrong turn costs you,
and a dead lantern sends you back to the start with a time penalty.

Your map inks itself in as you explore, the compass always points at the
exit gate, and the run is timed and move-counted from the first step.

## Play

Open `game/index.html` in a desktop browser (or serve `game/` with any
static file server). No build step, no network, no dependencies.

- **WASD / arrow keys** — walk
- **Click a corridor** — pathfind there
- **P** pause · **R** restart level · **M** mute

## Layout

- `game/index.html` + `game/styles.css` — page, HUD and side panel
- `game/js/levels.js` — the three levels and scoring constants
- `game/js/maze-generator.js` — seeded maze generation, item placement, BFS pathfinding
- `game/js/renderer.js` — board, lantern glow, fog and icons
- `game/js/minimap.js` — the filling map and exit compass
- `game/js/input.js` — keyboard and mouse
- `game/js/audio.js` — WebAudio synth sounds, no audio files
- `game/js/main.js` — game state, movement, oil, shards, doors, timer
- `main.ts` — hand-in program: copies `game/` + `screenshots/` to the output
  directory and writes `dossier.json` via `vendor/makefun-game.ts`
- `screenshots/` — real renders of the game in a browser

## License

MIT — see `LICENSE`.
