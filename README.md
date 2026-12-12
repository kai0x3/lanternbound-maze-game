# Lanternbound: The Sunken Atlas

[![make.fun bounty](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![make.fun rank](https://make.fun/badge/best-maze-game-20261212-1200/kai0x3/lanternbound-maze-game/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![make.fun reward](https://make.fun/badge/best-maze-game-20261212-1200/kai0x3/lanternbound-maze-game/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)

**Map a flooded labyrinth by lantern light. Recover the brass astrolabes, outwit the tide wraiths, and ink every corridor before the water takes the page.**

Lanternbound is an original, complete maze game built for the [make.fun Best Maze Game bounty](https://make.fun/bounty/best-maze-game-20261212-1200). It plays offline in a desktop browser from static files, with keyboard and mouse, generated sound, and no network requests.

![Lanternbound cover](screenshots/1-cover.jpg)

## The descent

You are the last cartographer of a drowned atlas. Each of the five descents is a seeded procedural labyrinth with a visible maze, a marked Moon Gate, a parchment map that fills as you explore, and a run that is timed and counted in steps.

- **Find the astrolabes** to unseal the Moon Gate.
- **Ink the atlas** by walking; your dotted trail remembers wrong turns.
- **Spend tools to change the route:** sun flares reveal and stun, chalk marks junctions, brass keys open barred shortcuts, and levers work sluice gates.
- **Respect the tide:** when the tide bell empties, floodwater spreads, flooded cells slow you and drink lantern oil, and wraiths quicken.
- **Choose your pressure:** Story, Standard, or Deluge difficulty.
- **Finish the campaign:** five increasingly large, stranger floors, from the Drowned Stair to the Heart of the Atlas.

## Controls

| Input | Action |
| --- | --- |
| WASD / arrow keys | Move |
| Mouse click | Chart a route to a corridor and walk it |
| Shift | Sprint (stamina) |
| Space | Sun flare: reveal the atlas and stun wraiths |
| C | Leave a chalk mark |
| M | Full-screen atlas |
| H | Field notes |
| P / Esc | Pause |
| R | Restart floor |
| N | Sound on/off |

## Run it

Serve the static game locally:

```sh
node serve.ts
```

Then open <http://localhost:8080>. You can also serve `game/` with any static HTTP server. The game loads only files under `game/`.

To produce the make.fun hand-in output locally:

```sh
mkdir -p out
MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Structure

- `game/index.html` — the offline page.
- `game/src/main.js` — game state, movement, tools, tide, wraiths and campaign flow.
- `game/src/maze.js` — procedural labyrinth carving and route finding.
- `game/src/world.js` — floors, objectives, gates, pickups, floodwater and wraith spawns.
- `game/src/render.js` — flooded labyrinth, lantern light, HUD and objective panel.
- `game/src/atlas.js` — the parchment map that inks itself as you explore.
- `game/src/overlays.js` — title, field notes, pause and descent summaries.
- `game/src/audio.js` — generated WebAudio; no audio files.
- `game/src/shots.js` — deterministic staged scenes for the screenshots.
- `main.ts` — copies `game/` and `screenshots/` to the output and writes `dossier.json`.
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged.
- `screenshots/` — four real renders of the game itself.

## License

MIT. See [LICENSE](LICENSE).
