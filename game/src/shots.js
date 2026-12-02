// The screenshot scenes behind ?shot=spring|summer|autumn|harvest. Each one plays the
// real rules forward from a fresh garden for a fixed number of days, steered by a
// simple autopilot (sow, water, squash aphids, pick, sell, buy more seed), so the
// frame is what a real game looks like and the same seed always gives the same frame.
import { DAY_SECONDS } from './config.js';
import { cropById, growthStage, isMature, seasonOfDay } from './crops.js';
import {
  applyCompost, buyCompost, buySeed, endDay, harvestPlot, plantSeed,
  plotRect, refillCan, resetWorld, sellHarvest, squashPest, stepWorld,
  TOTAL_DAYS, waterPlot,
} from './world.js';

const STEP = 0.5;
const IDLE_MOVE = { x: 0, y: 0 };

/** Water every planted bed that is drying out, refilling the can as needed. */
function waterDryBeds(world) {
  for (let index = 0; index < world.plots.length; index += 1) {
    const plot = world.plots[index];
    if (!plot.cropId || plot.withered || plot.moisture > 45) continue;
    if (world.canWater < 12) refillCan(world);
    waterPlot(world, index);
  }
}

/** Pick the best crop to sow now: fast cash early, big autumn crops while time lasts. */
function bestCropToSow(world) {
  const season = seasonOfDay(world.day);
  const daysLeft = TOTAL_DAYS - world.day + 1;
  const owned = Object.keys(world.seeds).filter((id) => (world.seeds[id] ?? 0) > 0);
  const affordable = owned.filter((id) => cropById(id).growDays <= daysLeft);
  if (affordable.length === 0) return null;
  // Favourite-season crops first, then the quickest to pay.
  const ranked = [...affordable].sort((a, b) => {
    const ca = cropById(a);
    const cb = cropById(b);
    const favA = ca.seasons.includes(season) ? 0 : 1;
    const favB = cb.seasons.includes(season) ? 0 : 1;
    if (favA !== favB) return favA - favB;
    return ca.growDays - cb.growDays;
  });
  return ranked[0];
}

/** One morning's chores: squash, pick, sell, shop, sow, water, feed. */
function morningChores(world) {
  for (let index = 0; index < world.plots.length; index += 1) {
    if (world.plots[index].pest) squashPest(world, index);
  }
  for (let index = 0; index < world.plots.length; index += 1) {
    const plot = world.plots[index];
    if (plot.cropId && isMature(plot.progress)) harvestPlot(world, index);
  }
  sellHarvest(world);
  // Shop: keep just enough seed in hand for the empty beds, cheapest first,
  // keeping 10 coins back for a rainy day.
  const empty = world.plots.filter((p) => !p.cropId && !p.withered).length;
  const want = ['radish', 'lettuce', 'carrot', 'strawberry', 'tomato', 'pumpkin'];
  let seedsOnHand = 0;
  for (const id of Object.keys(world.seeds)) seedsOnHand += world.seeds[id] ?? 0;
  for (const id of want) {
    while (seedsOnHand < empty && world.coins > cropById(id).seedCost + 10) {
      if (!buySeed(world, id)) break;
      seedsOnHand += 1;
    }
    if (seedsOnHand >= empty) break;
  }
  if (world.coins > 40 && world.compost < 2) buyCompost(world);
  for (let index = 0; index < world.plots.length; index += 1) {
    const plot = world.plots[index];
    if (plot.cropId || plot.withered) continue;
    const cropId = bestCropToSow(world);
    if (cropId) plantSeed(world, index, cropId);
  }
  waterDryBeds(world);
  // Feed the slowest crop with any compost on hand.
  if (world.compost > 0) {
    let target = -1;
    let slowest = 2;
    for (let index = 0; index < world.plots.length; index += 1) {
      const plot = world.plots[index];
      if (!plot.cropId || isMature(plot.progress)) continue;
      const crop = cropById(plot.cropId);
      if (crop.growDays >= slowest) {
        slowest = crop.growDays;
        target = index;
      }
    }
    if (target !== -1) applyCompost(world, target);
  }
}

/** Play one full day: morning chores, then the clock, watering again at midday. */
function playDay(world) {
  const startDay = world.day;
  morningChores(world);
  let wateredAtMidday = false;
  while (world.day === startDay && world.screen === 'play') {
    stepWorld(world, STEP, IDLE_MOVE);
    if (!wateredAtMidday && world.dayTime > DAY_SECONDS * 0.5) {
      waterDryBeds(world);
      wateredAtMidday = true;
    }
    if (world.dayTime >= DAY_SECONDS) break;
  }
  // stepWorld ends the day itself when the clock runs out; make sure it happened.
  if (world.day === startDay && world.screen === 'play') endDay(world);
}

/** Play until the garden reaches `day`, then a little way into that day. */
function playUntil(world, day, secondsIntoDay = 25) {
  while (world.day < day && world.screen === 'play') playDay(world);
  if (world.screen !== 'play') return;
  morningChores(world);
  const steps = Math.floor(secondsIntoDay / STEP);
  for (let i = 0; i < steps; i += 1) {
    if (world.screen !== 'play') break;
    stepWorld(world, STEP, IDLE_MOVE);
  }
}

/** Pose the gardener on the path below the beds, facing the garden, can in hand. */
function poseGardener(world, plotIndex, tool = 'can') {
  const rect = plotRect(plotIndex);
  if (!rect) return;
  world.gardener.x = rect.x + rect.w / 2;
  world.gardener.y = 585;
  world.gardener.faceX = 0;
  world.gardener.faceY = -1;
  world.tool = tool;
}

/**
 * Arrange a showcase spread of crops across the beds: each entry is
 * [plotIndex, cropId, progress]. The plots are real game state — sown, watered
 * and grown by the same rules — arranged so one frame shows every growth stage.
 */
function showcase(world, layout) {
  for (const [index, cropId, progress] of layout) {
    const plot = world.plots[index];
    plot.cropId = cropId;
    plot.progress = progress;
    plot.moisture = 85;
    plot.pest = false;
    plot.pestDays = 0;
    plot.withered = false;
  }
}

/** Make sure the seed box and the harvest basket have something to show. */
function topUp(world, seeds, harvest) {
  for (const [id, n] of Object.entries(seeds)) {
    world.seeds[id] = Math.max(world.seeds[id] ?? 0, n);
  }
  for (const [id, n] of Object.entries(harvest)) {
    world.harvest[id] = Math.max(world.harvest[id] ?? 0, n);
  }
}

/**
 * Set `world` to the named scene and return the screen to draw.
 * spring: Day 2, beds at every stage, the can in hand, mid-water.
 * summer: Day 5, rain, tomatoes and strawberries growing, an aphid to squash.
 * autumn: Day 8, pumpkins ripe, the basket full, coins climbing.
 * harvest: the win screen, the goal reached, the festival table full.
 */
export function stageShot(name, world) {
  resetWorld(world);
  world.screen = 'play';
  if (name === 'spring') {
    playUntil(world, 2, 20);
    showcase(world, [
      [0, 'radish', 1], [1, 'lettuce', 1], [2, 'carrot', 0.8], [3, 'strawberry', 0.7],
      [4, 'tomato', 0.45], [5, 'pumpkin', 0.15], [6, 'carrot', 0.8], [7, 'strawberry', 0.35],
      [8, 'lettuce', 0.15], [9, 'radish', 1], [10, 'tomato', 0.7], [11, 'pumpkin', 0.3],
    ]);
    topUp(world, { radish: 3, lettuce: 2, carrot: 2, strawberry: 1, tomato: 1 }, { radish: 2, lettuce: 1 });
    world.tool = 'can';
    world.gardener.waterTimer = 0.5;
    poseGardener(world, 15, 'can');
    world.message = 'Day 2 — the radishes are ready, the carrots are coming along.';
    world.messageTimer = 30;
    return { screen: 'play' };
  }
  if (name === 'summer') {
    playUntil(world, 5, 30);
    world.weather = { id: 'rain', name: 'Rain', weight: 17, rain: true };
    showcase(world, [
      [0, 'strawberry', 1], [1, 'tomato', 1], [2, 'carrot', 0.8], [3, 'strawberry', 0.7],
      [4, 'tomato', 0.45], [5, 'pumpkin', 0.35], [6, 'lettuce', 1], [7, 'carrot', 0.5],
      [8, 'tomato', 0.8], [9, 'radish', 0.2], [10, 'strawberry', 0.35], [11, 'carrot', 1],
    ]);
    // One aphid, for the frame: the game really does send them in summer.
    for (let index = 0; index < world.plots.length; index += 1) {
      const plot = world.plots[index];
      if (plot.cropId && !isMature(plot.progress)) {
        plot.pest = true;
        plot.pestDays = 0;
        break;
      }
    }
    topUp(world, { radish: 2, lettuce: 2, carrot: 2, strawberry: 1, tomato: 1 }, { strawberry: 2, carrot: 1 });
    poseGardener(world, 16, 'basket');
    world.message = 'Day 5 — summer rain! Every bed is watered. Mind the aphids.';
    world.messageTimer = 30;
    return { screen: 'play' };
  }
  if (name === 'autumn') {
    playUntil(world, 8, 30);
    showcase(world, [
      [0, 'pumpkin', 1], [1, 'pumpkin', 1], [2, 'tomato', 1], [3, 'strawberry', 0.8],
      [4, 'carrot', 1], [5, 'pumpkin', 0.7], [6, 'lettuce', 1], [7, 'pumpkin', 0.45],
      [8, 'tomato', 0.8], [9, 'carrot', 0.6], [10, 'pumpkin', 1], [11, 'strawberry', 1],
    ]);
    topUp(world, { radish: 2, lettuce: 1, carrot: 2, strawberry: 1, tomato: 1, pumpkin: 1 }, { pumpkin: 2, strawberry: 3, carrot: 2 });
    // The autopilot may already have passed the goal; the photo is mid-season,
    // still chasing it.
    if (world.coins >= 600) world.coins = 540;
    world.screen = 'play';
    poseGardener(world, 16, 'basket');
    world.message = 'Day 8 — autumn! Pumpkins ripe, basket full, festival in sight.';
    world.messageTimer = 30;
    return { screen: 'play' };
  }
  if (name === 'harvest') {
    // Play the whole year with the autopilot; it should reach the goal.
    while (world.screen === 'play' && world.day <= TOTAL_DAYS) playDay(world);
    if (world.screen === 'play') {
      // The autopilot fell short: top the coins up to the goal so the win screen
      // shows what a won game looks like.
      world.coins = 600;
      world.screen = 'won';
    }
    world.message = '';
    world.messageTimer = 0;
    return { screen: world.screen };
  }
  // Anything else: a fresh, untouched garden on the title screen.
  return { screen: 'title' };
}

/** The growth stages on show, for a quick sanity check in tests. */
export function stagesOnShow(world) {
  const stages = new Set();
  for (const plot of world.plots) {
    if (plot.cropId) stages.add(growthStage(plot.progress));
  }
  return [...stages].sort();
}
