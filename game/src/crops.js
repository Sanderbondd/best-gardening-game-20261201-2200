// Crops: what a seed is, how it grows, and what it is worth.
// A crop's life is a progress number from 0 (just sown) to 1 (ready to pick).
import { CROPS, DAYS_PER_SEASON, SEASONS } from './config.js';

/** The crop definition for `cropId`, or null. */
export function cropById(cropId) {
  return CROPS.find((crop) => crop.id === cropId) ?? null;
}

/** The season name for a 1-based day number. */
export function seasonOfDay(day) {
  const index = Math.floor((day - 1) / DAYS_PER_SEASON) % SEASONS.length;
  return SEASONS[index];
}

/** The day number inside its season (1..3) for a 1-based day number. */
export function dayInSeason(day) {
  return ((day - 1) % DAYS_PER_SEASON) + 1;
}

/** True when this crop loves this season and grows half again as fast. */
export function isFavouriteSeason(crop, season) {
  return crop.seasons.includes(season);
}

/** Growth per watered day: 1/growDays, times 1.5 in a favourite season. */
export function growthPerDay(crop, season) {
  const base = 1 / crop.growDays;
  return isFavouriteSeason(crop, season) ? base * 1.5 : base;
}

/**
 * The visible growth stage of a crop at `progress`: 0 seed, 1 sprout, 2 growing,
 * 3 mature (ready to harvest). A crop is mature exactly when progress reaches 1.
 */
export function growthStage(progress) {
  if (progress >= 1) return 3;
  if (progress >= 0.66) return 2;
  if (progress >= 0.3) return 1;
  return 0;
}

/** True when the crop is ready to pick. */
export function isMature(progress) {
  return progress >= 1;
}
