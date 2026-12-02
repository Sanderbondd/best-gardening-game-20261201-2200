// The garden itself: plots, crops, water, pests, coins and the day cycle.
// Everything the player can do is a small exported action, so the same rules run
// for a mouse click, a key press, or the scripted pilot behind the screenshots.
import {
  CAN_CAPACITY, COMPOST_COST, DAY_SECONDS, DAYS_PER_SEASON, DRY_RATE,
  GARDEN_X, GARDEN_Y, GOAL_COINS, MOISTURE_MAX, PEST_BASE_CHANCE,
  PEST_KILL_DAYS, PEST_SUMMER_BONUS, PLOT_COLS, PLOT_GAP_X, PLOT_GAP_Y,
  PLOT_H, PLOT_ROWS, PLOT_W, SEASONS, START_COINS, WALK_SPEED,
  WATER_AMOUNT, WATER_COST,
} from './config.js';
import { cropById, growthPerDay, isMature, seasonOfDay } from './crops.js';
import { makeRng } from './random.js';
import { rollWeather } from './seasons.js';

export const TOTAL_DAYS = SEASONS.length * DAYS_PER_SEASON;

/** A fresh garden: 18 empty plots, a pocket of coins and a few starter seeds. */
export function createWorld(seed = 7) {
  const rng = makeRng(seed);
  const plots = [];
  for (let index = 0; index < PLOT_COLS * PLOT_ROWS; index += 1) {
    plots.push({ cropId: null, progress: 0, moisture: 0, pest: false, pestDays: 0, withered: false });
  }
  const world = {
    seed,
    rng,
    day: 1,
    dayTime: 0,
    weather: rollWeather(rng),
    coins: START_COINS,
    seeds: { radish: 4, lettuce: 2, carrot: 2, strawberry: 0, tomato: 0, pumpkin: 0 },
    harvest: { radish: 0, lettuce: 0, carrot: 0, strawberry: 0, tomato: 0, pumpkin: 0 },
    canWater: CAN_CAPACITY,
    compost: 1,
    plots,
    gardener: {
      x: GARDEN_X + (PLOT_COLS * (PLOT_W + PLOT_GAP_X)) / 2,
      y: GARDEN_Y + PLOT_ROWS * (PLOT_H + PLOT_GAP_Y) + 26,
      faceX: 0, faceY: -1, walkPhase: 0, waterTimer: 0, digTimer: 0,
    },
    tool: 'can',
    screen: 'title',
    message: 'Welcome to Sprout Hollow! Plant a seed, water it, watch it grow.',
    messageTimer: 6,
    stats: { planted: 0, watered: 0, harvested: 0, earned: 0, pestsSquashed: 0, sold: 0 },
    particles: [],
    best: 0,
  };
  return world;
}

/** Reset the world to a fresh garden with the same seed. */
export function resetWorld(world) {
  const fresh = createWorld(world.seed);
  for (const key of Object.keys(fresh)) world[key] = fresh[key];
}

/** The screen rectangle of plot `index`, in canvas pixels. */
export function plotRect(index) {
  const col = index % PLOT_COLS;
  const row = Math.floor(index / PLOT_COLS);
  return {
    x: GARDEN_X + col * (PLOT_W + PLOT_GAP_X),
    y: GARDEN_Y + row * (PLOT_H + PLOT_GAP_Y),
    w: PLOT_W,
    h: PLOT_H,
  };
}

/** The plot index under a canvas point, or -1 when the point is on no bed. */
export function plotIndexAt(x, y) {
  for (let index = 0; index < PLOT_COLS * PLOT_ROWS; index += 1) {
    const r = plotRect(index);
    if (x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h) return index;
  }
  return -1;
}

/** The pond's rectangle: click it (or press R) to refill the watering can. */
export function pondRect() {
  return { x: GARDEN_X, y: GARDEN_Y + PLOT_ROWS * (PLOT_H + PLOT_GAP_Y) + 8, w: 150, h: 52 };
}

export function setMessage(world, text, seconds = 4) {
  world.message = text;
  world.messageTimer = seconds;
}

function addParticles(world, x, y, count, color, kind) {
  for (let i = 0; i < count; i += 1) {
    world.particles.push({
      x: x + (world.rng() - 0.5) * 36,
      y: y + (world.rng() - 0.5) * 16,
      vx: (world.rng() - 0.5) * 40,
      vy: -30 - world.rng() * 50,
      life: 0.7 + world.rng() * 0.4,
      maxLife: 1.1,
      color,
      kind,
    });
  }
  if (world.particles.length > 240) world.particles.splice(0, world.particles.length - 240);
}

/** Choose the current tool: 'can', 'basket', 'compost', or 'seed:<cropId>'. */
export function selectTool(world, tool) {
  world.tool = tool;
}

/** Sow a seed in an empty plot. Returns true when a seed went in. */
export function plantSeed(world, index, cropId) {
  const plot = world.plots[index];
  const crop = cropById(cropId);
  if (!plot || !crop || plot.cropId || plot.withered) return false;
  if ((world.seeds[cropId] ?? 0) <= 0) {
    setMessage(world, `No ${crop.name} seeds left — buy more in the seed box.`);
    return false;
  }
  world.seeds[cropId] -= 1;
  plot.cropId = cropId;
  plot.progress = 0;
  plot.moisture = Math.max(plot.moisture, 25);
  world.stats.planted += 1;
  const r = plotRect(index);
  world.gardener.digTimer = 0.35;
  addParticles(world, r.x + r.w / 2, r.y + r.h / 2, 8, '#8a5a33', 'soil');
  setMessage(world, `${crop.name} sown. Water it, and mind the ${seasonOfDay(world.day)} sun.`);
  return true;
}

/** Water a plot from the can. Returns true when water fell. */
export function waterPlot(world, index) {
  const plot = world.plots[index];
  if (!plot || plot.withered) return false;
  if (world.canWater < WATER_COST) {
    setMessage(world, 'The can is empty — refill it at the pond (click the pond or press R).');
    return false;
  }
  world.canWater -= WATER_COST;
  plot.moisture = Math.min(MOISTURE_MAX, plot.moisture + WATER_AMOUNT);
  world.stats.watered += 1;
  const r = plotRect(index);
  world.gardener.waterTimer = 0.5;
  addParticles(world, r.x + r.w / 2, r.y + r.h / 2 - 10, 12, '#5db9e8', 'drop');
  return true;
}

/** Pick a mature crop into the harvest basket. Returns true when picked. */
export function harvestPlot(world, index) {
  const plot = world.plots[index];
  if (!plot || !plot.cropId || !isMature(plot.progress)) return false;
  const crop = cropById(plot.cropId);
  world.harvest[plot.cropId] = (world.harvest[plot.cropId] ?? 0) + 1;
  world.stats.harvested += 1;
  const r = plotRect(index);
  addParticles(world, r.x + r.w / 2, r.y + r.h / 2, 10, crop.fruit, 'spark');
  setMessage(world, `Harvested a ${crop.name}! Sell the basket when it fills up.`);
  plot.cropId = null;
  plot.progress = 0;
  plot.moisture = Math.max(0, plot.moisture - 20);
  return true;
}

/** Clear a withered plant so the bed can be sown again. */
export function clearWithered(world, index) {
  const plot = world.plots[index];
  if (!plot || !plot.withered) return false;
  plot.withered = false;
  plot.progress = 0;
  plot.moisture = 0;
  setMessage(world, 'Bed cleared and ready to sow again.');
  return true;
}

/** Squash the aphid on a plot. Returns true when a pest was there. */
export function squashPest(world, index) {
  const plot = world.plots[index];
  if (!plot || !plot.pest) return false;
  plot.pest = false;
  plot.pestDays = 0;
  world.stats.pestsSquashed += 1;
  const r = plotRect(index);
  addParticles(world, r.x + r.w / 2, r.y + r.h / 2 - 20, 8, '#7a4a21', 'puff');
  setMessage(world, 'Aphid squashed! The crop can breathe again.');
  return true;
}

/** Refill the watering can at the pond. Free, and instant. */
export function refillCan(world) {
  if (world.canWater >= CAN_CAPACITY) return false;
  world.canWater = CAN_CAPACITY;
  setMessage(world, 'Can refilled at the pond. Fresh and full.');
  return true;
}

/** Buy one seed packet. Returns true when the coins covered it. */
export function buySeed(world, cropId) {
  const crop = cropById(cropId);
  if (!crop) return false;
  if (world.coins < crop.seedCost) {
    setMessage(world, `Not enough coins for ${crop.name} seeds (${crop.seedCost} coins).`);
    return false;
  }
  world.coins -= crop.seedCost;
  world.seeds[cropId] = (world.seeds[cropId] ?? 0) + 1;
  setMessage(world, `Bought a ${crop.name} seed for ${crop.seedCost} coins.`);
  return true;
}

/** Buy a bag of compost. */
export function buyCompost(world) {
  if (world.coins < COMPOST_COST) {
    setMessage(world, `Compost costs ${COMPOST_COST} coins — save up a little.`);
    return false;
  }
  world.coins -= COMPOST_COST;
  world.compost += 1;
  setMessage(world, 'Bought a bag of compost. Click a growing crop to feed it.');
  return true;
}

/** Feed a growing crop one whole growth stage with compost. */
export function applyCompost(world, index) {
  const plot = world.plots[index];
  if (!plot || !plot.cropId || isMature(plot.progress)) return false;
  if (world.compost <= 0) {
    setMessage(world, 'No compost left — buy a bag in the seed box.');
    return false;
  }
  world.compost -= 1;
  const crop = cropById(plot.cropId);
  plot.progress = Math.min(1, plot.progress + 1 / crop.growDays);
  const r = plotRect(index);
  addParticles(world, r.x + r.w / 2, r.y + r.h / 2, 10, '#6b8e23', 'spark');
  setMessage(world, `Compost fed the ${crop.name} — it surged a whole stage.`);
  return true;
}

/** Sell everything in the harvest basket for coins. Returns the coins earned. */
export function sellHarvest(world) {
  let earned = 0;
  let count = 0;
  for (const cropId of Object.keys(world.harvest)) {
    const n = world.harvest[cropId] ?? 0;
    if (n > 0) {
      const crop = cropById(cropId);
      earned += n * crop.sell;
      count += n;
      world.harvest[cropId] = 0;
    }
  }
  if (count === 0) {
    setMessage(world, 'The harvest basket is empty — pick something first.');
    return 0;
  }
  world.coins += earned;
  world.stats.earned += earned;
  world.stats.sold += count;
  setMessage(world, `Sold ${count} crops for ${earned} coins!`);
  if (world.coins >= GOAL_COINS && world.screen === 'play') {
    world.screen = 'won';
  }
  return earned;
}

/**
 * Use the current tool at a canvas point: a pest is squashed first, then the tool
 * acts on the plot, the pond refills the can, and anything else is ignored.
 */
export function useToolAt(world, x, y) {
  const pond = pondRect();
  if (x >= pond.x && x < pond.x + pond.w && y >= pond.y && y < pond.y + pond.h) {
    refillCan(world);
    return;
  }
  const index = plotIndexAt(x, y);
  if (index === -1) return;
  const plot = world.plots[index];
  if (plot.pest && squashPest(world, index)) return;
  if (plot.withered) {
    clearWithered(world, index);
    return;
  }
  if (world.tool === 'can') {
    waterPlot(world, index);
  } else if (world.tool === 'basket') {
    if (!harvestPlot(world, index)) {
      setMessage(world, 'Nothing ripe here yet — wait for the crop to mature.');
    }
  } else if (world.tool === 'compost') {
    applyCompost(world, index);
  } else if (world.tool.startsWith('seed:')) {
    const cropId = world.tool.slice(5);
    if (plot.cropId) {
      setMessage(world, 'That bed is already sown — pick another one.');
    } else {
      plantSeed(world, index, cropId);
    }
  }
}

/** Walk the gardener by a unit direction vector for `dt` seconds. */
export function moveGardener(world, dx, dy, dt) {
  const g = world.gardener;
  if (dx === 0 && dy === 0) return;
  const minX = GARDEN_X - 10;
  const maxX = GARDEN_X + PLOT_COLS * (PLOT_W + PLOT_GAP_X) - PLOT_GAP_X + 30;
  const minY = GARDEN_Y - 34;
  const maxY = GARDEN_Y + PLOT_ROWS * (PLOT_H + PLOT_GAP_Y) + 60;
  g.x = Math.min(maxX, Math.max(minX, g.x + dx * WALK_SPEED * dt));
  g.y = Math.min(maxY, Math.max(minY, g.y + dy * WALK_SPEED * dt));
  g.faceX = dx;
  g.faceY = dy;
  g.walkPhase += dt * 10;
}

/** Advance the day: dry the soil, grow the wet crops, age the pests. */
function stepDay(world, dt) {
  const season = seasonOfDay(world.day);
  const dry = DRY_RATE * (world.weather.id === 'rain' ? 0.4 : 1);
  for (const plot of world.plots) {
    if (plot.moisture > 0) plot.moisture = Math.max(0, plot.moisture - dry * dt);
    if (plot.cropId && plot.moisture > 0 && !plot.withered) {
      const crop = cropById(plot.cropId);
      plot.progress = Math.min(1, plot.progress + growthPerDay(crop, season) * (dt / DAY_SECONDS));
    }
  }
  world.dayTime += dt;
  if (world.dayTime >= DAY_SECONDS) endDay(world);
}

/** Close the day: pests arrive and age, the weather rolls, soil keeps some water. */
export function endDay(world) {
  // Pests already on a crop age a day; neglected ones kill their crop.
  for (const plot of world.plots) {
    if (plot.pest) {
      plot.pestDays += 1;
      if (plot.pestDays >= PEST_KILL_DAYS && plot.cropId) {
        plot.cropId = null;
        plot.progress = 0;
        plot.withered = true;
        plot.pest = false;
        setMessage(world, 'An aphid-ridden crop withered overnight. Check your beds!');
      }
    }
  }
  // Fresh aphids move in overnight, more of them in summer. Any planted crop can
  // catch one, ripe ones included — a pest on a ripe crop must be squashed first.
  const season = seasonOfDay(world.day);
  const chance = PEST_BASE_CHANCE + (season === 'Summer' ? PEST_SUMMER_BONUS : 0);
  for (const plot of world.plots) {
    if (plot.cropId && !plot.pest && world.rng() < chance) {
      plot.pest = true;
      plot.pestDays = 0;
    }
  }
  // Soil keeps half its water into the next day.
  for (const plot of world.plots) plot.moisture *= 0.5;
  world.day += 1;
  world.dayTime = 0;
  if (world.day > TOTAL_DAYS) {
    world.day = TOTAL_DAYS;
    world.screen = world.coins >= GOAL_COINS ? 'won' : 'lost';
    return;
  }
  world.weather = rollWeather(world.rng);
  if (world.weather.id === 'rain') {
    for (const plot of world.plots) plot.moisture = MOISTURE_MAX;
    setMessage(world, `Day ${world.day} — ${seasonOfDay(world.day)}. Rain! Every bed is watered.`);
  } else {
    setMessage(world, `Day ${world.day} — ${seasonOfDay(world.day)}. ${world.weather.name} skies.`);
  }
}

/** One simulation step: the day clock, the gardener's timers, the particles. */
export function stepWorld(world, dt, move) {
  if (world.screen !== 'play') return;
  if (move) moveGardener(world, move.x, move.y, dt);
  stepDay(world, dt);
  const g = world.gardener;
  if (g.waterTimer > 0) g.waterTimer = Math.max(0, g.waterTimer - dt);
  if (g.digTimer > 0) g.digTimer = Math.max(0, g.digTimer - dt);
  if (world.messageTimer > 0) world.messageTimer = Math.max(0, world.messageTimer - dt);
  for (let i = world.particles.length - 1; i >= 0; i -= 1) {
    const p = world.particles[i];
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 60 * dt;
    if (p.life <= 0) world.particles.splice(i, 1);
  }
}
