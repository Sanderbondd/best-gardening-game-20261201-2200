// Sprout Hollow — tunables. One place holds every number the game balances on:
// the canvas size, the day length, the crops, the seasons, the prices and the goal.
export const VIEW_W = 1280;
export const VIEW_H = 800;

// The garden beds: 6 columns by 3 rows of plots.
export const PLOT_COLS = 6;
export const PLOT_ROWS = 3;
export const PLOT_W = 112;
export const PLOT_H = 118;
export const PLOT_GAP_X = 14;
export const PLOT_GAP_Y = 16;
export const GARDEN_X = 56;
export const GARDEN_Y = 132;

// A day lasts 75 seconds of real time; Enter (or the button) ends it early.
export const DAY_SECONDS = 75;
// The year is 12 days: 3 days in each season. Reach the goal before winter ends.
export const DAYS_PER_SEASON = 3;
export const SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'];
export const SEASON_COLORS = ['#7ec850', '#f2b234', '#d97b2f', '#7fb2d9'];
export const GOAL_COINS = 600;
export const START_COINS = 40;

// Water: a full can holds 100; one watering costs 12 and adds 60 moisture.
export const CAN_CAPACITY = 100;
export const WATER_COST = 12;
export const WATER_AMOUNT = 60;
export const MOISTURE_MAX = 100;
// Soil dries a little every second of the day; a crop only grows while its soil is wet.
export const DRY_RATE = 1.6;

// Pests: each planted plot has this chance per day to gain an aphid (higher in summer).
export const PEST_BASE_CHANCE = 0.16;
export const PEST_SUMMER_BONUS = 0.14;
// A pest left alone for this many days kills its crop.
export const PEST_KILL_DAYS = 2;

// Compost: one bag costs this much and jumps a crop one whole growth stage.
export const COMPOST_COST = 15;

// Crops: growDays is how many watered days seed-to-mature takes; favourite seasons
// grow half again as fast. sell is what one harvested crop pays.
export const CROPS = [
  {
    id: 'radish', name: 'Radish', seedCost: 3, sell: 8, growDays: 1,
    seasons: ['Spring', 'Summer', 'Autumn', 'Winter'],
    sprout: '#7ed957', leaf: '#3f9e3a', fruit: '#e84a5f', fruitShape: 'root',
    blurb: 'Fast and fearless. Ready tomorrow.',
  },
  {
    id: 'lettuce', name: 'Lettuce', seedCost: 4, sell: 10, growDays: 1,
    seasons: ['Spring', 'Autumn'],
    sprout: '#8fd96a', leaf: '#57b24a', fruit: '#a8d94e', fruitShape: 'leaf',
    blurb: 'Crisp spring leaves, quick to cut.',
  },
  {
    id: 'carrot', name: 'Carrot', seedCost: 6, sell: 16, growDays: 2,
    seasons: ['Spring', 'Summer', 'Autumn', 'Winter'],
    sprout: '#7ed957', leaf: '#2f8f3a', fruit: '#ff8c2f', fruitShape: 'root',
    blurb: 'Sweet roots, patient and reliable.',
  },
  {
    id: 'strawberry', name: 'Strawberry', seedCost: 10, sell: 26, growDays: 2,
    seasons: ['Spring', 'Summer'],
    sprout: '#8fd96a', leaf: '#3d9950', fruit: '#ff3b5c', fruitShape: 'berry',
    blurb: 'Sun-warmed berries, worth the wait.',
  },
  {
    id: 'tomato', name: 'Tomato', seedCost: 12, sell: 34, growDays: 3,
    seasons: ['Summer'],
    sprout: '#8fd96a', leaf: '#2e7d32', fruit: '#e53935', fruitShape: 'round',
    blurb: 'Summer sun, bottled in red.',
  },
  {
    id: 'pumpkin', name: 'Pumpkin', seedCost: 18, sell: 55, growDays: 4,
    seasons: ['Autumn'],
    sprout: '#8fd96a', leaf: '#2e7d32', fruit: '#ff7a1a', fruitShape: 'pumpkin',
    blurb: 'The autumn showpiece. Big risk, big pay.',
  },
];

// Weather rolled each dawn: rain waters every bed for free.
export const WEATHERS = [
  { id: 'sunny', name: 'Sunny', weight: 55, rain: false },
  { id: 'cloudy', name: 'Cloudy', weight: 28, rain: false },
  { id: 'rain', name: 'Rain', weight: 17, rain: true },
];

// The gardener's walking speed, in pixels per second.
export const WALK_SPEED = 260;
