// Everything the player sees: the beds, the crops at every stage, the gardener with
// her watering can, the season calendar, the seed box, the harvest basket and the
// screens. All drawing is plain canvas 2D; the layout lives here so main.js can ask
// "what did the player click?" with hitTestUI.
import {
  CAN_CAPACITY, COMPOST_COST, DAY_SECONDS, GARDEN_X, GARDEN_Y, GOAL_COINS,
  PLOT_COLS, PLOT_GAP_X, PLOT_GAP_Y, PLOT_H, PLOT_ROWS, PLOT_W, SEASONS,
  SEASON_COLORS, VIEW_H, VIEW_W,
} from './config.js';
import { cropById, dayInSeason, growthStage, isMature, seasonOfDay } from './crops.js';
import { buildCalendar } from './seasons.js';
import { plotIndexAt, plotRect, pondRect, TOTAL_DAYS } from './world.js';

const SIDEBAR_X = 830;
const SIDEBAR_W = 410;
const SIDEBAR_Y = 118;

// ---- sidebar geometry (shared by drawing and hit-testing) -----------------

export function toolButtons() {
  return [
    { tool: 'can', label: 'Watering can', x: SIDEBAR_X, y: 150, w: 128, h: 62 },
    { tool: 'basket', label: 'Harvest basket', x: SIDEBAR_X + 141, y: 150, w: 128, h: 62 },
    { tool: 'compost', label: 'Compost', x: SIDEBAR_X + 282, y: 150, w: 128, h: 62 },
  ];
}

export function seedRows() {
  const rows = [];
  const ids = ['radish', 'lettuce', 'carrot', 'strawberry', 'tomato', 'pumpkin'];
  ids.forEach((id, i) => {
    rows.push({ id, x: SIDEBAR_X, y: 268 + i * 36, w: SIDEBAR_W, h: 32 });
  });
  return rows;
}

export function harvestCells() {
  const cells = [];
  const ids = ['radish', 'lettuce', 'carrot', 'strawberry', 'tomato', 'pumpkin'];
  ids.forEach((id, i) => {
    cells.push({
      id,
      x: SIDEBAR_X + (i % 3) * 140,
      y: 536 + Math.floor(i / 3) * 40,
      w: 130,
      h: 34,
    });
  });
  return cells;
}

export function sellButtonRect() {
  return { x: SIDEBAR_X, y: 624, w: SIDEBAR_W, h: 40 };
}

export function endDayButtonRect() {
  return { x: VIEW_W - 230, y: VIEW_H - 118, w: 190, h: 52 };
}

export function muteButtonRect() {
  return { x: VIEW_W - 96, y: 18, w: 72, h: 40 };
}

/**
 * What the player clicked: { type: 'plot', index } | { type: 'pond' } |
 * { type: 'tool', tool } | { type: 'seed', id } | { type: 'sell' } |
 * { type: 'endday' } | { type: 'mute' } | null.
 */
export function hitTestUI(x, y) {
  const pond = pondRect();
  if (x >= pond.x && x < pond.x + pond.w && y >= pond.y && y < pond.y + pond.h) return { type: 'pond' };
  const plot = plotIndexAt(x, y);
  if (plot !== -1) return { type: 'plot', index: plot };
  for (const button of toolButtons()) {
    if (x >= button.x && x < button.x + button.w && y >= button.y && y < button.y + button.h) {
      return { type: 'tool', tool: button.tool };
    }
  }
  for (const row of seedRows()) {
    if (x >= row.x && x < row.x + row.w && y >= row.y && y < row.y + row.h) {
      return { type: 'seed', id: row.id };
    }
  }
  const sell = sellButtonRect();
  if (x >= sell.x && x < sell.x + sell.w && y >= sell.y && y < sell.y + sell.h) return { type: 'sell' };
  const end = endDayButtonRect();
  if (x >= end.x && x < end.x + end.w && y >= end.y && y < end.y + end.h) return { type: 'endday' };
  const mute = muteButtonRect();
  if (x >= mute.x && x < mute.x + mute.w && y >= mute.y && y < mute.y + mute.h) return { type: 'mute' };
  return null;
}

// ---- small drawing helpers -------------------------------------------------

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function leaf(ctx, x, y, angle, length, width, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(length / 2, 0, length / 2, width / 2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function circle(ctx, x, y, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function text(ctx, str, x, y, size, color, align = 'left', weight = '600') {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px "Trebuchet MS", "Segoe UI", sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

// ---- the crops ---------------------------------------------------------------

function drawCrop(ctx, crop, stage, cx, cy, scale, time) {
  // cy is the soil line; the plant grows upward from it.
  const sway = Math.sin(time * 1.4 + cx * 0.05) * 2;
  if (stage === 0) {
    // Just sown: a little mound and two first leaves.
    ctx.fillStyle = '#6d4426';
    ctx.beginPath();
    ctx.ellipse(cx, cy, 12 * scale, 5 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
    leaf(ctx, cx - 3, cy - 4, -0.9, 12 * scale, 5 * scale, crop.sprout);
    leaf(ctx, cx + 3, cy - 4, -2.2, 12 * scale, 5 * scale, crop.sprout);
    return;
  }
  if (stage === 1) {
    // Sprout: a stem with young leaves.
    ctx.strokeStyle = crop.leaf;
    ctx.lineWidth = 3 * scale;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.quadraticCurveTo(cx + sway, cy - 16 * scale, cx + sway, cy - 24 * scale);
    ctx.stroke();
    leaf(ctx, cx + sway, cy - 14 * scale, -0.7, 16 * scale, 7 * scale, crop.sprout);
    leaf(ctx, cx + sway, cy - 18 * scale, -2.4, 16 * scale, 7 * scale, crop.sprout);
    leaf(ctx, cx + sway, cy - 24 * scale, -1.5, 12 * scale, 6 * scale, crop.leaf);
    return;
  }
  // Stages 2 and 3 share a leafy body; stage 3 adds the ripe produce.
  const big = stage === 3 ? 1.25 : 1;
  ctx.strokeStyle = crop.leaf;
  ctx.lineWidth = 4 * scale;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.quadraticCurveTo(cx + sway, cy - 22 * scale, cx + sway * 1.4, cy - 34 * scale * big);
  ctx.stroke();
  for (let i = 0; i < 5; i += 1) {
    const angle = -0.5 - (i * Math.PI) / 5 + 0.35;
    leaf(ctx, cx + sway * 0.6, cy - (10 + i * 5) * scale, angle, 22 * scale * big, 9 * scale, i % 2 ? crop.leaf : crop.sprout);
  }
  if (stage === 2) {
    // Growing: a hint of fruit to come.
    circle(ctx, cx - 8 * scale, cy - 22 * scale, 3.5 * scale, crop.fruit);
    circle(ctx, cx + 9 * scale, cy - 28 * scale, 3 * scale, crop.fruit);
    return;
  }
  // Mature: the recognisable produce, drawn per shape.
  if (crop.fruitShape === 'pumpkin') {
    ctx.fillStyle = crop.fruit;
    ctx.beginPath();
    ctx.ellipse(cx, cy - 10 * scale, 22 * scale, 16 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#d95f0e';
    ctx.lineWidth = 2 * scale;
    for (const off of [-9, 0, 9]) {
      ctx.beginPath();
      ctx.ellipse(cx + off * scale, cy - 10 * scale, 6 * scale, 14 * scale, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.strokeStyle = '#2e7d32';
    ctx.lineWidth = 3 * scale;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 24 * scale);
    ctx.quadraticCurveTo(cx + 4, cy - 32 * scale, cx + 8, cy - 30 * scale);
    ctx.stroke();
  } else if (crop.fruitShape === 'root') {
    // Carrot and radish: leafy tops with the root showing at the soil line.
    leaf(ctx, cx - 4, cy - 34 * scale, -0.9, 20 * scale, 8 * scale, crop.leaf);
    leaf(ctx, cx + 4, cy - 34 * scale, -2.2, 20 * scale, 8 * scale, crop.leaf);
    leaf(ctx, cx, cy - 38 * scale, -1.57, 20 * scale, 8 * scale, crop.sprout);
    ctx.fillStyle = crop.fruit;
    ctx.beginPath();
    ctx.ellipse(cx, cy - 4 * scale, 10 * scale, 12 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath();
    ctx.ellipse(cx - 3 * scale, cy - 8 * scale, 3 * scale, 5 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (crop.fruitShape === 'leaf') {
    // Lettuce: a full rosette of leaves.
    for (let i = 0; i < 7; i += 1) {
      const angle = -0.3 - (i * Math.PI) / 7;
      leaf(ctx, cx, cy - 6 * scale, angle, 26 * scale, 12 * scale, i % 2 ? crop.leaf : crop.fruit);
    }
    circle(ctx, cx, cy - 10 * scale, 9 * scale, '#c9e265');
  } else if (crop.fruitShape === 'berry') {
    for (const [dx, dy] of [[-12, -26], [10, -30], [0, -20], [-4, -34], [14, -18]]) {
      circle(ctx, cx + dx * scale, cy + dy * scale, 5.5 * scale, crop.fruit);
      circle(ctx, cx + dx * scale - 1.5, cy + dy * scale - 1.5, 1.6 * scale, '#ffd166');
    }
  } else {
    // Tomato: a vine heavy with round fruit.
    for (const [dx, dy] of [[-13, -24], [11, -30], [2, -18], [-5, -34], [15, -20]]) {
      circle(ctx, cx + dx * scale, cy + dy * scale, 6.5 * scale, crop.fruit);
      circle(ctx, cx + dx * scale - 2, cy + dy * scale - 2, 2 * scale, '#ff8a80');
    }
  }
}

function drawPest(ctx, cx, cy, time) {
  const wobble = Math.sin(time * 6 + cx) * 2;
  ctx.save();
  ctx.translate(cx + wobble, cy - 30);
  ctx.strokeStyle = '#4a2c14';
  ctx.lineWidth = 1.6;
  for (const side of [-1, 1]) {
    for (let leg = 0; leg < 3; leg += 1) {
      ctx.beginPath();
      ctx.moveTo(side * 4, -2 + leg * 3);
      ctx.lineTo(side * 11, 2 + leg * 3);
      ctx.stroke();
    }
  }
  ctx.fillStyle = '#5d3a1a';
  ctx.beginPath();
  ctx.ellipse(0, 0, 8, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2d1a0c';
  ctx.beginPath();
  ctx.arc(-4, -1, 1.4, 0, Math.PI * 2);
  ctx.arc(4, -1, 1.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // A little warning bubble above the pest.
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(cx + 14, cy - 52, 9, 0, Math.PI * 2);
  ctx.fill();
  text(ctx, '!', cx + 14, cy - 51, 14, '#c0392b', 'center', '800');
}

// ---- the garden --------------------------------------------------------------

function drawBeds(ctx, world, time, hoverIndex) {
  for (let index = 0; index < PLOT_COLS * PLOT_ROWS; index += 1) {
    const plot = world.plots[index];
    const r = plotRect(index);
    // The bed's wooden frame and soil (wet soil is dark and glossy).
    roundRect(ctx, r.x - 3, r.y - 3, r.w + 6, r.h + 6, 8);
    ctx.fillStyle = '#8a6b46';
    ctx.fill();
    roundRect(ctx, r.x, r.y, r.w, r.h, 6);
    const wet = plot.moisture / 100;
    ctx.fillStyle = wet > 0.35 ? '#5d3d24' : '#7a5230';
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.18)';
    ctx.lineWidth = 1;
    for (let furrow = 1; furrow <= 2; furrow += 1) {
      ctx.beginPath();
      ctx.moveTo(r.x + 8, r.y + (r.h / 3) * furrow);
      ctx.lineTo(r.x + r.w - 8, r.y + (r.h / 3) * furrow);
      ctx.stroke();
    }
    if (wet > 0.6) {
      ctx.fillStyle = 'rgba(93,185,232,0.25)';
      roundRect(ctx, r.x + 4, r.y + r.h - 16, r.w - 8, 10, 5);
      ctx.fill();
    }
    const cx = r.x + r.w / 2;
    const cy = r.y + r.h - 26;
    if (plot.withered) {
      ctx.strokeStyle = '#8d7d5a';
      ctx.lineWidth = 3;
      for (const dx of [-14, 0, 14]) {
        ctx.beginPath();
        ctx.moveTo(cx + dx, cy);
        ctx.quadraticCurveTo(cx + dx + 6, cy - 14, cx + dx - 4, cy - 22);
        ctx.stroke();
      }
      text(ctx, 'withered — click to clear', cx, r.y + 16, 11, '#e8dcc8', 'center');
    } else if (plot.cropId) {
      const crop = cropById(plot.cropId);
      drawCrop(ctx, crop, growthStage(plot.progress), cx, cy, 1, time);
      if (isMature(plot.progress)) {
        ctx.fillStyle = 'rgba(255, 214, 64, 0.9)';
        roundRect(ctx, cx - 34, r.y + 6, 68, 18, 9);
        ctx.fill();
        text(ctx, 'READY!', cx, r.y + 16, 11, '#5d3d00', 'center', '800');
      }
      if (plot.pest) drawPest(ctx, cx, cy, time);
    } else {
      text(ctx, 'empty bed', cx, r.y + 18, 11, 'rgba(232,220,200,0.55)', 'center');
    }
    if (index === hoverIndex) {
      roundRect(ctx, r.x - 3, r.y - 3, r.w + 6, r.h + 6, 8);
      ctx.strokeStyle = '#ffd640';
      ctx.lineWidth = 3;
      ctx.stroke();
    }
  }
}

function drawPond(ctx, world) {
  const pond = pondRect();
  ctx.fillStyle = '#7ec8e3';
  roundRect(ctx, pond.x, pond.y, pond.w, pond.h, 24);
  ctx.fill();
  ctx.fillStyle = '#a8dcf0';
  ctx.beginPath();
  ctx.ellipse(pond.x + 40, pond.y + 16, 26, 7, 0, 0, Math.PI * 2);
  ctx.ellipse(pond.x + 105, pond.y + 30, 30, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#3d7ea6';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(pond.x + 40, pond.y + 16, 26, 7, 0, 0, Math.PI * 2);
  ctx.stroke();
  text(ctx, '💧 pond — click to refill', pond.x + pond.w / 2, pond.y + pond.h + 14, 12, '#174a63', 'center');
  const can = world.canWater / CAN_CAPACITY;
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  roundRect(ctx, pond.x + pond.w + 10, pond.y + 8, 90, 12, 6);
  ctx.fill();
  ctx.fillStyle = '#2f8fd0';
  roundRect(ctx, pond.x + pond.w + 10, pond.y + 8, 90 * can, 12, 6);
  ctx.fill();
  text(ctx, `can ${Math.round(world.canWater)}%`, pond.x + pond.w + 10, pond.y + 30, 11, '#174a63');
}

function drawGardener(ctx, world, time) {
  const g = world.gardener;
  const bob = Math.abs(Math.sin(g.walkPhase)) * 3;
  const dir = g.faceX < 0 ? -1 : 1;
  ctx.save();
  ctx.translate(g.x, g.y - bob);
  ctx.scale(1.25, 1.25);
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath();
  ctx.ellipse(0, 16 + bob, 18, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  // Body: a green apron over a cream shirt.
  ctx.fillStyle = '#f5e6c8';
  ctx.beginPath();
  ctx.arc(0, 0, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#4a7c43';
  roundRect(ctx, -11, -4, 22, 20, 7);
  ctx.fill();
  // Head and straw hat.
  circle(ctx, 0, -22, 10, '#f2c89b');
  ctx.fillStyle = '#e8c15a';
  ctx.beginPath();
  ctx.ellipse(0, -28, 16, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#d9a93f';
  ctx.beginPath();
  ctx.arc(0, -29, 8, Math.PI, 0);
  ctx.fill();
  // The watering can, always in hand: grey can, spout forward, tilted when watering.
  const tilt = g.waterTimer > 0 ? -0.5 : -0.15;
  ctx.save();
  ctx.translate(dir * 14, -2);
  ctx.rotate(tilt * dir);
  ctx.fillStyle = '#7f8c9b';
  roundRect(ctx, -9, -8, 18, 14, 4);
  ctx.fill();
  ctx.strokeStyle = '#5d6b7a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(dir * 8, -2);
  ctx.lineTo(dir * 20, 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-9, -6);
  ctx.quadraticCurveTo(-16, -10, -14, -2);
  ctx.stroke();
  ctx.restore();
  // Water drops while the can is tipped.
  if (g.waterTimer > 0) {
    ctx.fillStyle = 'rgba(93,185,232,0.9)';
    for (let i = 0; i < 4; i += 1) {
      const dropY = 8 + ((time * 90 + i * 14) % 34);
      circle(ctx, dir * (24 + i * 2), dropY, 2.5, 'rgba(93,185,232,0.9)');
    }
  }
  // The selected tool, shown as a badge above the gardener.
  const badge = toolBadge(world.tool);
  if (badge) {
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.beginPath();
    ctx.arc(0, -46, 11, 0, Math.PI * 2);
    ctx.fill();
    text(ctx, badge, 0, -45, 13, '#333', 'center');
  }
  ctx.restore();
}

function toolBadge(tool) {
  if (tool === 'can') return '💧';
  if (tool === 'basket') return '🧺';
  if (tool === 'compost') return '🌿';
  if (tool.startsWith('seed:')) {
    const crop = cropById(tool.slice(5));
    return crop ? cropIcon(crop.id) : '🌱';
  }
  return '';
}

function cropIcon(cropId) {
  return { radish: '🌱', lettuce: '🥬', carrot: '🥕', strawberry: '🍓', tomato: '🍅', pumpkin: '🎃' }[cropId] ?? '🌱';
}

// ---- the top bar: title, day, calendar, coins, goal --------------------------

function drawCalendar(ctx, world) {
  const calendar = buildCalendar();
  const cellW = 30;
  const cellH = 24;
  const groupGap = 8;
  const x0 = 470;
  const y0 = 22;
  SEASONS.forEach((season, seasonIndex) => {
    const gx = x0 + seasonIndex * (3 * cellW + groupGap);
    text(ctx, season, gx + (3 * cellW) / 2, y0 - 8, 11, '#5b4a2f', 'center', '700');
    for (let d = 0; d < 3; d += 1) {
      const entry = calendar[seasonIndex * 3 + d];
      const x = gx + d * cellW;
      const isCurrent = entry.day === world.day;
      const isPast = entry.day < world.day;
      roundRect(ctx, x + 1, y0, cellW - 2, cellH, 5);
      ctx.fillStyle = isCurrent ? '#ffd640' : isPast ? '#c9b98f' : '#fff8e6';
      ctx.fill();
      ctx.strokeStyle = '#b39b6d';
      ctx.lineWidth = 1;
      ctx.stroke();
      text(ctx, String(entry.day), x + cellW / 2, y0 + cellH / 2 + 1, 13, isCurrent ? '#5d3d00' : '#6b5a3e', 'center', '700');
      if (isPast) {
        ctx.strokeStyle = '#4a7c43';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x + 9, y0 + 12);
        ctx.lineTo(x + 14, y0 + 17);
        ctx.lineTo(x + 22, y0 + 7);
        ctx.stroke();
      }
    }
  });
  text(ctx, 'season calendar', x0 + (4 * 3 * cellW + 3 * groupGap) / 2, y0 + cellH + 14, 11, '#7a6a4a', 'center');
}

function drawTopBar(ctx, world, muted) {
  ctx.fillStyle = '#fdf6e3';
  ctx.fillRect(0, 0, VIEW_W, 108);
  ctx.fillStyle = '#e8dcc0';
  ctx.fillRect(0, 106, VIEW_W, 2);
  text(ctx, '🌱 Sprout Hollow', 24, 30, 26, '#3d6b2f', 'left', '800');
  text(ctx, `Day ${world.day} of ${TOTAL_DAYS} · ${seasonOfDay(world.day)} ${dayInSeason(world.day)}`, 24, 58, 15, '#6b5a3e');
  // The day's clock: a bar that drains toward dusk.
  ctx.fillStyle = '#e0d3b3';
  roundRect(ctx, 24, 74, 220, 10, 5);
  ctx.fill();
  ctx.fillStyle = world.weather.id === 'rain' ? '#5b9bd5' : '#f2b234';
  roundRect(ctx, 24, 74, 220 * (world.dayTime / DAY_SECONDS), 10, 5);
  ctx.fill();
  text(ctx, world.weather.id === 'rain' ? '🌧 Rain — beds watered!' : world.weather.id === 'cloudy' ? '☁ Cloudy' : '☀ Sunny', 258, 80, 13, '#6b5a3e');
  drawCalendar(ctx, world);
  // Coins and the goal, top right.
  circle(ctx, 1010, 34, 13, '#ffd640');
  ctx.strokeStyle = '#b8860b';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(1010, 34, 13, 0, Math.PI * 2);
  ctx.stroke();
  text(ctx, '¢', 1010, 35, 14, '#7a5a00', 'center', '800');
  text(ctx, `${world.coins} coins`, 1030, 34, 20, '#3d2f16', 'left', '800');
  const goalFrac = Math.min(1, world.coins / GOAL_COINS);
  ctx.fillStyle = '#e0d3b3';
  roundRect(ctx, 1010, 52, 170, 10, 5);
  ctx.fill();
  ctx.fillStyle = '#4a7c43';
  roundRect(ctx, 1010, 52, 170 * goalFrac, 10, 5);
  ctx.fill();
  text(ctx, `Goal: ${GOAL_COINS} coins by Day ${TOTAL_DAYS}`, 1010, 78, 12, '#6b5a3e');
  const mute = muteButtonRect();
  roundRect(ctx, mute.x, mute.y, mute.w, mute.h, 8);
  ctx.fillStyle = '#efe6cf';
  ctx.fill();
  ctx.strokeStyle = '#b39b6d';
  ctx.stroke();
  text(ctx, muted ? '🔇 muted' : '🔊 sound', mute.x + mute.w / 2, mute.y + mute.h / 2 + 1, 12, '#5b4a2f', 'center');
}

// ---- the sidebar: tools, seeds, harvest --------------------------------------

function drawSidebar(ctx, world) {
  ctx.fillStyle = '#f7efdc';
  roundRect(ctx, SIDEBAR_X - 12, SIDEBAR_Y - 6, SIDEBAR_W + 24, 556, 12);
  ctx.fill();
  ctx.strokeStyle = '#d9c9a3';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  text(ctx, 'TOOL BELT — click, or press 1–8', SIDEBAR_X, 136, 13, '#5b4a2f', 'left', '800');
  for (const button of toolButtons()) {
    const active = (button.tool === 'can' && world.tool === 'can')
      || (button.tool === 'basket' && world.tool === 'basket')
      || (button.tool === 'compost' && world.tool === 'compost');
    roundRect(ctx, button.x, button.y, button.w, button.h, 8);
    ctx.fillStyle = active ? '#ffe9a8' : '#fffdf6';
    ctx.fill();
    ctx.strokeStyle = active ? '#d9a400' : '#d9c9a3';
    ctx.lineWidth = active ? 2.5 : 1.5;
    ctx.stroke();
    const icon = button.tool === 'can' ? '💧' : button.tool === 'basket' ? '🧺' : '🌿';
    text(ctx, icon, button.x + button.w / 2, button.y + 20, 20, '#333', 'center');
    text(ctx, button.label, button.x + button.w / 2, button.y + 46, 11, '#5b4a2f', 'center');
  }
  text(ctx, `can ${Math.round(world.canWater)}% full · compost ×${world.compost} (15¢ a bag)`, SIDEBAR_X, 228, 12, '#6b5a3e');
  text(ctx, `keys: 1–6 seeds · 7 can · 8 basket · 9 compost · ● favourite season`, SIDEBAR_X, 246, 11, '#8a7a5a');

  text(ctx, 'SEED BOX — click a packet to sow it (click again to buy)', SIDEBAR_X, 262, 12, '#5b4a2f', 'left', '800');
  const ids = ['radish', 'lettuce', 'carrot', 'strawberry', 'tomato', 'pumpkin'];
  ids.forEach((id, i) => {
    const row = seedRows()[i];
    const crop = cropById(id);
    const owned = world.seeds[id] ?? 0;
    const selected = world.tool === `seed:${id}`;
    roundRect(ctx, row.x, row.y, row.w, row.h, 6);
    ctx.fillStyle = selected ? '#ffe9a8' : owned > 0 ? '#fffdf6' : '#f0e8d6';
    ctx.fill();
    ctx.strokeStyle = selected ? '#d9a400' : '#d9c9a3';
    ctx.lineWidth = selected ? 2 : 1;
    ctx.stroke();
    text(ctx, cropIcon(id), row.x + 14, row.y + row.h / 2 + 1, 16, '#333', 'center');
    text(ctx, crop.name, row.x + 30, row.y + row.h / 2 + 1, 13, '#3d2f16', 'left', '700');
    text(ctx, `${crop.growDays}d`, row.x + 140, row.y + row.h / 2 + 1, 11, '#8a7a5a');
    // One coloured dot per favourite season (green spring, gold summer, rust autumn, blue winter).
    crop.seasons.forEach((season, dotIndex) => {
      circle(ctx, row.x + 168 + dotIndex * 15, row.y + row.h / 2, 5, SEASON_COLORS[SEASONS.indexOf(season)]);
    });
    text(ctx, `×${owned}`, row.x + 300, row.y + row.h / 2 + 1, 13, owned > 0 ? '#2e7d32' : '#b03a2e', 'center', '700');
    text(ctx, `${crop.seedCost}¢`, row.x + 340, row.y + row.h / 2 + 1, 12, '#6b5a3e', 'center');
    text(ctx, owned > 0 ? 'sow' : 'buy', row.x + 386, row.y + row.h / 2 + 1, 11, '#2e7d32', 'center', '700');
  });

  text(ctx, 'HARVEST BASKET — what you have picked', SIDEBAR_X, 524, 12, '#5b4a2f', 'left', '800');
  for (const cell of harvestCells()) {
    const crop = cropById(cell.id);
    const n = world.harvest[cell.id] ?? 0;
    roundRect(ctx, cell.x, cell.y, cell.w, cell.h, 6);
    ctx.fillStyle = n > 0 ? '#fffdf6' : '#f0e8d6';
    ctx.fill();
    ctx.strokeStyle = '#d9c9a3';
    ctx.lineWidth = 1;
    ctx.stroke();
    text(ctx, cropIcon(cell.id), cell.x + 14, cell.y + cell.h / 2 + 1, 15, '#333', 'center');
    text(ctx, crop.name, cell.x + 30, cell.y + cell.h / 2 + 1, 12, '#3d2f16', 'left', '700');
    text(ctx, `×${n}`, cell.x + cell.w - 12, cell.y + cell.h / 2 + 1, 13, n > 0 ? '#2e7d32' : '#9a8a6a', 'right', '700');
  }
  const sell = sellButtonRect();
  const sellValue = harvestValue(world);
  roundRect(ctx, sell.x, sell.y, sell.w, sell.h, 8);
  ctx.fillStyle = sellValue > 0 ? '#4a7c43' : '#b9ac8d';
  ctx.fill();
  text(ctx, sellValue > 0 ? `Sell all harvest — ${sellValue} coins` : 'Sell all harvest — basket is empty', sell.x + sell.w / 2, sell.y + sell.h / 2 + 1, 14, '#fff', 'center', '700');
}

function harvestValue(world) {
  let total = 0;
  for (const id of Object.keys(world.harvest)) {
    total += (world.harvest[id] ?? 0) * cropById(id).sell;
  }
  return total;
}

// ---- the bottom bar ------------------------------------------------------------

function drawBottomBar(ctx, world) {
  ctx.fillStyle = '#fdf6e3';
  ctx.fillRect(0, VIEW_H - 132, VIEW_W, 132);
  ctx.fillStyle = '#e8dcc0';
  ctx.fillRect(0, VIEW_H - 132, VIEW_W, 2);
  const msg = world.messageTimer > 0 ? world.message : 'Tip: water every day, sell often, plant pumpkins in autumn.';
  text(ctx, msg, 24, VIEW_H - 96, 15, '#4a3d24');
  text(ctx, 'Move WASD / arrows · click a bed to use the tool · Space uses the tool on the nearest bed · Enter ends the day · P pause · R refill at the pond', 24, VIEW_H - 66, 12, '#8a7a5a');
  text(ctx, 'Aphids eat crops — click them to squash! Rain waters everything. Favourite-season crops grow half again as fast.', 24, VIEW_H - 42, 12, '#8a7a5a');
  const end = endDayButtonRect();
  roundRect(ctx, end.x, end.y, end.w, end.h, 10);
  ctx.fillStyle = '#d97b2f';
  ctx.fill();
  text(ctx, 'End Day ⏎', end.x + end.w / 2, end.y + end.h / 2 + 1, 16, '#fff', 'center', '800');
}

// ---- particles, rain, screens ---------------------------------------------------

function drawParticles(ctx, world) {
  for (const p of world.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    circle(ctx, p.x, p.y, p.kind === 'drop' ? 3 : 4, p.color);
  }
  ctx.globalAlpha = 1;
}

function drawRain(ctx, time) {
  ctx.strokeStyle = 'rgba(120,170,220,0.5)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 40; i += 1) {
    const x = (i * 97 + 40) % VIEW_W;
    const y = ((i * 53 + time * 420) % (VIEW_H + 40)) - 20;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - 6, y + 16);
    ctx.stroke();
  }
}

function overlay(ctx, title, lines, accent, buttonLabel) {
  ctx.fillStyle = 'rgba(30,40,20,0.62)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = '#fdf6e3';
  roundRect(ctx, 290, 150, 700, 470, 16);
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 3;
  ctx.stroke();
  text(ctx, title, 640, 210, 34, '#3d2f16', 'center', '800');
  lines.forEach((line, i) => {
    text(ctx, line, 640, 268 + i * 30, 16, '#5b4a2f', 'center');
  });
  ctx.fillStyle = accent;
  roundRect(ctx, 520, 540, 240, 52, 10);
  ctx.fill();
  text(ctx, buttonLabel, 640, 567, 17, '#fff', 'center', '800');
}

function drawTitle(ctx, world) {
  ctx.fillStyle = 'rgba(30,40,20,0.45)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = '#fdf6e3';
  roundRect(ctx, 240, 110, 800, 560, 18);
  ctx.fill();
  ctx.strokeStyle = '#4a7c43';
  ctx.lineWidth = 3;
  ctx.stroke();
  text(ctx, '🌱 Sprout Hollow', 640, 170, 44, '#3d6b2f', 'center', '800');
  text(ctx, 'A year in the garden — twelve days, four seasons, one harvest festival.', 640, 214, 17, '#6b5a3e', 'center');
  const lines = [
    'Sow seeds in the beds, water them, and pick them when they are ripe.',
    'Sell the harvest to reach 600 coins before winter ends.',
    'Rain waters everything. Aphids eat crops — squash them fast.',
    'Crops grow half again as fast in their favourite season,',
    'so plant strawberries in spring, tomatoes in summer, pumpkins in autumn.',
    '',
    'WASD / arrows to walk · mouse to plant, water and pick',
    '1–6 seeds · 7 watering can · 8 basket · 9 compost · Enter ends the day',
  ];
  lines.forEach((line, i) => {
    text(ctx, line, 640, 262 + i * 28, 15, line === '' ? '#fff' : '#5b4a2f', 'center', line.startsWith('WASD') ? '700' : '400');
  });
  ctx.fillStyle = '#4a7c43';
  roundRect(ctx, 500, 560, 280, 54, 10);
  ctx.fill();
  text(ctx, 'Start gardening ▶', 640, 588, 18, '#fff', 'center', '800');
}

function drawEndScreen(ctx, world) {
  const won = world.screen === 'won';
  const accent = won ? '#4a7c43' : '#8a6b46';
  const title = won ? '🎉 Harvest Festival!' : 'The year is over…';
  const lines = won
    ? [
        `You reached ${world.coins} coins — the festival table is full!`,
        `Planted ${world.stats.planted} · watered ${world.stats.watered} · harvested ${world.stats.harvested}`,
        `Sold ${world.stats.sold} crops for ${world.stats.earned} coins · squashed ${world.stats.pestsSquashed} aphids`,
        '',
        'Sprout Hollow eats well this winter, thanks to you.',
      ]
    : [
        `You finished the year with ${world.coins} coins — short of the ${GOAL_COINS}-coin goal.`,
        `Planted ${world.stats.planted} · watered ${world.stats.watered} · harvested ${world.stats.harvested}`,
        `Sold ${world.stats.sold} crops for ${world.stats.earned} coins · squashed ${world.stats.pestsSquashed} aphids`,
        '',
        'Tip: fast radishes fund slow pumpkins — and never let a bed go dry.',
      ];
  overlay(ctx, title, lines, accent, 'Play again (R)');
}

// ---- the frame ------------------------------------------------------------------

/** Draw one frame of the world at `time` seconds. */
export function render(ctx, world, input, time, muted) {
  // Sky and grass.
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  sky.addColorStop(0, '#bfe3a8');
  sky.addColorStop(0.45, '#a5d68d');
  sky.addColorStop(1, '#8cc47a');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // A soft sun and a few drifting clouds for depth.
  circle(ctx, 1160, 60, 26, 'rgba(255, 244, 180, 0.9)');
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  for (const [cx, cy, s] of [[200, 130, 1], [620, 90, 0.7], [950, 150, 0.85]]) {
    ctx.beginPath();
    ctx.ellipse(cx + Math.sin(time * 0.1 + cx) * 8, cy, 46 * s, 14 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Garden ground.
  ctx.fillStyle = '#7fb069';
  roundRect(ctx, 36, 118, 780, 530, 14);
  ctx.fill();

  drawTopBar(ctx, world, muted);
  drawBeds(ctx, world, time, hoverPlotIndex(world, input));
  drawPond(ctx, world);
  drawGardener(ctx, world, time);
  drawSidebar(ctx, world);
  drawBottomBar(ctx, world);
  drawParticles(ctx, world);
  if (world.weather.id === 'rain' && world.screen === 'play') drawRain(ctx, time);

  // The mouse cursor's hint: what the selected tool would do on the hovered bed.
  if (world.screen === 'play') drawCursorHint(ctx, world, input);

  if (world.screen === 'title') drawTitle(ctx, world);
  else if (world.screen === 'paused') {
    overlay(ctx, 'Paused', ['The garden waits. The crops do not grow while you rest.', '', 'Press P or Esc to keep gardening.'], '#4a7c43', 'Resume (P)');
  } else if (world.screen === 'won' || world.screen === 'lost') drawEndScreen(ctx, world);
}

function hoverPlotIndex(world, input) {
  if (!input || world.screen !== 'play') return -1;
  return plotIndexAt(input.mouseX, input.mouseY);
}

function drawCursorHint(ctx, world, input) {
  const index = hoverPlotIndex(world, input);
  if (index === -1) return;
  const plot = world.plots[index];
  const r = plotRect(index);
  let hint = '';
  if (plot.pest) hint = 'squash the aphid!';
  else if (plot.withered) hint = 'click to clear';
  else if (world.tool === 'can') hint = plot.cropId ? 'water this crop' : 'water the soil';
  else if (world.tool === 'basket') hint = plot.cropId && isMature(plot.progress) ? 'harvest!' : 'not ripe yet';
  else if (world.tool === 'compost') hint = plot.cropId ? 'feed compost' : 'nothing growing';
  else if (world.tool.startsWith('seed:')) hint = plot.cropId ? 'already sown' : `sow ${cropById(world.tool.slice(5)).name}`;
  if (!hint) return;
  ctx.fillStyle = 'rgba(30,40,20,0.85)';
  const w = ctx.measureText(hint).width + 18;
  roundRect(ctx, input.mouseX + 14, input.mouseY - 14, w, 24, 6);
  ctx.fill();
  text(ctx, hint, input.mouseX + 23, input.mouseY - 1, 12, '#fff');
}
