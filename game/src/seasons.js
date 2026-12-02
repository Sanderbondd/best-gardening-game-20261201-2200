// The year's calendar and its weather: 12 days, 3 in each season, one weather roll
// at every dawn. Rain is a gift — it waters every bed for free.
import { DAYS_PER_SEASON, SEASONS, WEATHERS } from './config.js';
import { pickWeighted } from './random.js';

/** The whole year as a list of { day, season, dayInSeason } rows for the calendar. */
export function buildCalendar() {
  const rows = [];
  for (let day = 1; day <= SEASONS.length * DAYS_PER_SEASON; day += 1) {
    const seasonIndex = Math.floor((day - 1) / DAYS_PER_SEASON);
    rows.push({
      day,
      season: SEASONS[seasonIndex],
      dayInSeason: ((day - 1) % DAYS_PER_SEASON) + 1,
      seasonIndex,
    });
  }
  return rows;
}

/** Roll today's weather from the seeded rng. */
export function rollWeather(rng) {
  return pickWeighted(rng, WEATHERS);
}

/** The forecast for the next day, so the player can plan around rain. */
export function peekWeather(rngState) {
  return pickWeighted(rngState, WEATHERS);
}
