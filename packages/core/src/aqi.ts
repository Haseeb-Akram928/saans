/**
 * US EPA Air Quality Index, using the PM breakpoints revised in February 2024.
 * https://www.epa.gov/system/files/documents/2024-02/pm-naaqs-air-quality-index-fact-sheet.pdf
 */

export type Pollutant = 'pm25' | 'pm10';

export const POLLUTANTS: readonly Pollutant[] = ['pm25', 'pm10'];

interface Breakpoint {
  cLow: number;
  cHigh: number;
  iLow: number;
  iHigh: number;
}

/** Concentrations in µg/m³ (24-hour / NowCast averages). */
const BREAKPOINTS: Record<Pollutant, readonly Breakpoint[]> = {
  pm25: [
    { cLow: 0.0, cHigh: 9.0, iLow: 0, iHigh: 50 },
    { cLow: 9.1, cHigh: 35.4, iLow: 51, iHigh: 100 },
    { cLow: 35.5, cHigh: 55.4, iLow: 101, iHigh: 150 },
    { cLow: 55.5, cHigh: 125.4, iLow: 151, iHigh: 200 },
    { cLow: 125.5, cHigh: 225.4, iLow: 201, iHigh: 300 },
    { cLow: 225.5, cHigh: 325.4, iLow: 301, iHigh: 500 },
  ],
  pm10: [
    { cLow: 0, cHigh: 54, iLow: 0, iHigh: 50 },
    { cLow: 55, cHigh: 154, iLow: 51, iHigh: 100 },
    { cLow: 155, cHigh: 254, iLow: 101, iHigh: 150 },
    { cLow: 255, cHigh: 354, iLow: 151, iHigh: 200 },
    { cLow: 355, cHigh: 424, iLow: 201, iHigh: 300 },
    { cLow: 425, cHigh: 604, iLow: 301, iHigh: 500 },
  ],
};

/** EPA truncates PM2.5 to one decimal and PM10 to an integer before looking up a band. */
const DECIMALS: Record<Pollutant, number> = { pm25: 1, pm10: 0 };

export const AQI_MAX = 500;

export function truncate(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  // The epsilon guards against values like 35.4 being stored as 35.39999999.
  return Math.floor(value * factor + 1e-9) / factor;
}

export interface AqiResult {
  aqi: number;
  /** True when the concentration is above the top of the AQI scale (reported as 500). */
  exceedsScale: boolean;
}

export function concentrationToAqi(pollutant: Pollutant, concentration: number): AqiResult {
  if (!Number.isFinite(concentration) || concentration < 0) {
    throw new RangeError(`Invalid ${pollutant} concentration: ${concentration}`);
  }

  const c = truncate(concentration, DECIMALS[pollutant]);
  const bands = BREAKPOINTS[pollutant];
  const top = bands[bands.length - 1]!;

  if (c > top.cHigh) {
    return { aqi: AQI_MAX, exceedsScale: true };
  }

  const band = bands.find((b) => c <= b.cHigh)!;
  const aqi = ((band.iHigh - band.iLow) / (band.cHigh - band.cLow)) * (c - band.cLow) + band.iLow;
  return { aqi: Math.round(aqi), exceedsScale: false };
}

export interface OverallAqi extends AqiResult {
  dominantPollutant: Pollutant;
}

/**
 * The overall AQI is the highest of the individual pollutant AQIs.
 * Returns null when no pollutant has a usable value.
 */
export function overallAqi(
  concentrations: Partial<Record<Pollutant, number | null | undefined>>,
): OverallAqi | null {
  let best: OverallAqi | null = null;

  for (const pollutant of POLLUTANTS) {
    const value = concentrations[pollutant];
    if (value == null || !Number.isFinite(value) || value < 0) continue;

    const result = concentrationToAqi(pollutant, value);
    if (best === null || result.aqi > best.aqi) {
      best = { ...result, dominantPollutant: pollutant };
    }
  }

  return best;
}
