// Sprout Hollow — boot and the game loop. The loop reads the keyboard and mouse,
// turns them into the world's small actions, steps the simulation and draws a frame.
// With ?shot=<name> in the URL the game stages a screenshot scene instead of
// starting on the title screen, and the clock stays frozen for a steady frame.
import { VIEW_H, VIEW_W } from './config.js';
import { cropById, isMature } from './crops.js';
import {
  attachInput, clearPressed, createInput, moveDirection, wasPressed,
} from './input.js';
import { hitTestUI, render } from './render.js';
import { stageShot } from './shots.js';
import {
  buySeed, createWorld, endDay, plotRect, refillCan, resetWorld,
  selectTool, sellHarvest, stepWorld, useToolAt,
} from './world.js';
import { createAudio, playSound } from './audio.js';

const canvas = document.getElementById('game');
const statusLine = document.getElementById('status');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') ?? '7') || 7;

const input = createInput();
attachInput(input, canvas);
const audio = createAudio();
const world = createWorld(seed);

let shotMode = false;
let frozenTime = 2.5;
if (shotName) {
  shotMode = true;
  const staged = stageShot(shotName, world);
  world.screen = staged.screen === 'title' ? 'title' : staged.screen;
}

/** Fit the 1280x800 canvas into the window without stretching it. */
function fitCanvas() {
  const scale = Math.min(window.innerWidth / VIEW_W, window.innerHeight / VIEW_H);
  canvas.style.width = `${Math.floor(VIEW_W * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW_H * scale)}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

/** The nearest planted plot to the gardener, for the Space key. */
function nearestPlotIndex() {
  let best = -1;
  let bestDistance = Infinity;
  for (let index = 0; index < world.plots.length; index += 1) {
    const plot = world.plots[index];
    if (!plot.cropId && !plot.withered) continue;
    const rect = plotRect(index);
    const cx = rect.x + rect.w / 2;
    const cy = rect.y + rect.h / 2;
    const distance = Math.hypot(cx - world.gardener.x, cy - world.gardener.y);
    if (distance < bestDistance) {
      best = index;
      bestDistance = distance;
    }
  }
  return best;
}

function soundForTool() {
  if (world.tool === 'can') return 'water';
  if (world.tool === 'basket') return 'harvest';
  return 'plant';
}

/** Handle one click: screens first (any click starts or restarts), then the UI. */
function handleClick(point) {
  if (world.screen === 'title') {
    world.screen = 'play';
    playSound(audio, 'click');
    return;
  }
  if (world.screen === 'won' || world.screen === 'lost') {
    resetWorld(world);
    world.screen = 'play';
    playSound(audio, 'click');
    return;
  }
  if (world.screen === 'paused') {
    world.screen = 'play';
    return;
  }
  const hit = hitTestUI(point.x, point.y);
  if (!hit) return;
  if (hit.type === 'mute') {
    audio.muted = !audio.muted;
    playSound(audio, 'click');
    return;
  }
  if (hit.type === 'tool') {
    selectTool(world, hit.tool);
    playSound(audio, 'click');
  } else if (hit.type === 'seed') {
    const crop = cropById(hit.id);
    if ((world.seeds[hit.id] ?? 0) > 0) {
      selectTool(world, `seed:${hit.id}`);
      playSound(audio, 'click');
    } else if (buySeed(world, hit.id)) {
      selectTool(world, `seed:${hit.id}`);
      playSound(audio, 'coin');
    }
  } else if (hit.type === 'sell') {
    if (sellHarvest(world) > 0) playSound(audio, 'coin');
  } else if (hit.type === 'endday') {
    endDay(world);
    playSound(audio, 'click');
  } else if (hit.type === 'pond') {
    if (refillCan(world)) playSound(audio, 'water');
  } else if (hit.type === 'plot') {
    const before = world.plots[hit.index];
    const hadPest = before.pest;
    const wasMature = before.cropId && isMature(before.progress);
    useToolAt(world, point.x, point.y);
    if (hadPest) playSound(audio, 'pest');
    else if (wasMature && world.tool === 'basket') playSound(audio, 'harvest');
    else playSound(audio, soundForTool());
  }
}

/** Handle the keys pressed since the last frame. */
function handleKeys() {
  const seedKeys = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6'];
  const seedIds = ['radish', 'lettuce', 'carrot', 'strawberry', 'tomato', 'pumpkin'];
  seedKeys.forEach((code, i) => {
    if (wasPressed(input, code)) {
      if ((world.seeds[seedIds[i]] ?? 0) > 0) selectTool(world, `seed:${seedIds[i]}`);
      else if (buySeed(world, seedIds[i])) selectTool(world, `seed:${seedIds[i]}`);
    }
  });
  if (wasPressed(input, 'Digit7')) selectTool(world, 'can');
  if (wasPressed(input, 'Digit8')) selectTool(world, 'basket');
  if (wasPressed(input, 'Digit9')) selectTool(world, 'compost');
  if (wasPressed(input, 'KeyM')) audio.muted = !audio.muted;
  if (wasPressed(input, 'KeyR')) {
    if (world.screen === 'won' || world.screen === 'lost') {
      resetWorld(world);
      world.screen = 'play';
    } else if (world.screen === 'play') {
      refillCan(world);
    }
  }
  if (wasPressed(input, 'KeyP') || wasPressed(input, 'Escape')) {
    if (world.screen === 'play') world.screen = 'paused';
    else if (world.screen === 'paused') world.screen = 'play';
  }
  if (wasPressed(input, 'Enter')) {
    if (world.screen === 'title') world.screen = 'play';
    else if (world.screen === 'won' || world.screen === 'lost') {
      resetWorld(world);
      world.screen = 'play';
    } else if (world.screen === 'play') endDay(world);
  }
  if (wasPressed(input, 'Space') && world.screen === 'play') {
    const index = nearestPlotIndex();
    if (index !== -1) {
      const plot = world.plots[index];
      const hadPest = plot.pest;
      const wasMature = plot.cropId && isMature(plot.progress);
      const rect = plotRect(index);
      useToolAt(world, rect.x + rect.w / 2, rect.y + rect.h / 2);
      if (hadPest) playSound(audio, 'pest');
      else if (wasMature && world.tool === 'basket') playSound(audio, 'harvest');
      else playSound(audio, soundForTool());
    }
  }
  clearPressed(input);
}

let lastTime = performance.now();
let lastScreen = world.screen;
let lastMessage = world.message;

function frame(now) {
  const dt = Math.min(0.1, (now - lastTime) / 1000);
  lastTime = now;
  const time = now / 1000;

  if (!shotMode) {
    if (input.clicked) {
      handleClick(input.clicked);
      input.clicked = null;
    }
    handleKeys();
    const move = world.screen === 'play' ? moveDirection(input) : { x: 0, y: 0 };
    stepWorld(world, dt, move);
    render(ctx, world, input, time, audio.muted);
  } else {
    // A staged scene: the same frame every time, so the screenshot is steady.
    render(ctx, world, input, frozenTime, false);
  }

  if (world.screen !== lastScreen) {
    if (world.screen === 'won') playSound(audio, 'win');
    if (world.screen === 'lost') playSound(audio, 'lose');
    lastScreen = world.screen;
  }
  if (world.message !== lastMessage) {
    statusLine.textContent = world.message;
    lastMessage = world.message;
  }
  requestAnimationFrame(frame);
}

statusLine.textContent = world.message;
requestAnimationFrame(frame);
