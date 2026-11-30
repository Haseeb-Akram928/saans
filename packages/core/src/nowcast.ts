/**
 * EPA NowCast for particulate matter.
 *
 * Turns the last 12 hourly concentrations into a single value that reacts quickly
 * when air quality is changing fast and behaves like a 12-hour average when it is stable.
 * https://usepa.servicenowservices.com/airnow?id=kb_article_view&sysparm_article=KB0011856
 */

export const NOWCAST_HOURS = 12;
const MIN_WEIGHT = 0.5;

type Hourly = number | null | undefined;

function isValid(value: Hourly): value is number {
  return value != null && Number.isFinite(value) && value >= 0;
}

/**
 * @param hourly Hourly concentrations, most recent hour first. Index i is "i hours ago".
 *               Missing hours must stay in place as null so the weights line up.
 * @returns The NowCast concentration, or null when 2 of the 3 most recent hours are missing.
 */
export function nowcast(hourly: readonly Hourly[]): number | null {
  const window = hourly.slice(0, NOWCAST_HOURS);

  const recentValid = window.slice(0, 3).filter(isValid).length;
  if (recentValid < 2) return null;

  const valid = window.filter(isValid);
  const cMax = Math.max(...valid);
  const cMin = Math.min(...valid);

  let weight = cMax === 0 ? 1 : cMin / cMax;
  if (weight < MIN_WEIGHT) weight = MIN_WEIGHT;

  let numerator = 0;
  let denominator = 0;
  window.forEach((value, hoursAgo) => {
    if (!isValid(value)) return;
    const w = weight ** hoursAgo;
    numerator += w * value;
    denominator += w;
  });

  return numerator / denominator;
}
