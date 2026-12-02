# Sprout Hollow — a gardening game

[![make.fun · best-gardening-game-20261201-2200](https://make.fun/badge/best-gardening-game-20261201-2200.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)
[![rank](https://make.fun/badge/best-gardening-game-20261201-2200/Sanderbondd/best-gardening-game-20261201-2200/rank.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)
[![reward](https://make.fun/badge/best-gardening-game-20261201-2200/Sanderbondd/best-gardening-game-20261201-2200/reward.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)

A year in the garden: twelve days, four seasons, one harvest festival. Sow seeds
in eighteen beds, keep the soil wet with your watering can, squash the aphids,
pick what ripens, and sell the harvest to reach **600 coins before winter ends**.

An entry for [make.fun's "Make the best gardening game" bounty](https://make.fun/bounty/best-gardening-game-20261201-2200).

## How to play

Open `game/index.html` in a desktop browser (or serve `game/` with any static
server — `node serve.ts` — and open http://localhost:8080). No network, no build
step, no libraries — plain canvas and vanilla JS, with sounds synthesised by
WebAudio.

| Action | Input |
| --- | --- |
| Walk the gardener | WASD / arrow keys |
| Use the selected tool on a bed | Click the bed |
| Use the tool on the nearest bed | Space |
| Select a seed / can / basket / compost | 1–6 / 7 / 8 / 9 (or click the tool belt) |
| Buy a seed | Click its packet in the seed box when you own none |
| Refill the watering can | Click the pond, or press R |
| Sell the whole harvest basket | Click "Sell all harvest" |
| End the day early | Enter (or the End Day button) |
| Pause / mute | P or Esc / M |

## The year

Each season lasts 3 days: Spring, Summer, Autumn, Winter. A day lasts 75 seconds
of real time, and the soil dries as it passes — a crop only grows while its bed is
wet, and wet soil carries halfway into the next day. Rain waters every bed for
free. Crops grow half again as fast in their favourite season, so the choice is
real: quick radishes now, or slow pumpkins that pay in autumn?

| Crop | Seed | Sells for | Days to grow | Loves |
| --- | --- | --- | --- | --- |
| Radish | 3 | 8 | 1 | any season |
| Lettuce | 4 | 10 | 1 | Spring, Autumn |
| Carrot | 6 | 16 | 2 | any season |
| Strawberry | 10 | 26 | 2 | Spring, Summer |
| Tomato | 12 | 34 | 3 | Summer |
| Pumpkin | 18 | 55 | 4 | Autumn |

Aphids move in overnight, more of them in summer. A pest left alone for two days
kills its crop — click it to squash it. Compost (15 coins a bag) feeds a growing
crop a whole stage at once.

Reach 600 coins and the harvest festival is yours. Finish Day 12 below it and the
year is over.

## Layout

- `game/index.html` — the page; `game/src/` holds the game, one file per job:
  `config.js` (tunables), `random.js` (seeded garden), `crops.js` (crop growth and
  seasons), `seasons.js` (calendar and weather), `input.js` (keyboard & mouse),
  `world.js` (the simulation: planting, watering, pests, selling, days),
  `render.js` (canvas & HUD: beds, crops, gardener, calendar, inventories),
  `audio.js` (synthesised sounds), `shots.js` (deterministic screenshot scenes),
  `main.js` (boot and the game loop).
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to `/output`
  and writes `dossier.json` with the vendored make.fun library.
- `shots.json` — the four deterministic screenshot scenes (`?shot=spring|summer|autumn|harvest`).
- `serve.ts` — a tiny static server for local play-testing.
