/**
 * Bulwark risk score model (reproducible, documented).
 *
 * Inputs are FRED series (all values are percentages, i.e. 2.5 = 2.5%):
 *   - BAA10Y: Moody's Baa corporate bond yield minus the 10-year Treasury yield
 *     (a credit-spread proxy: higher => more risk).
 *   - DGS3MO: 3-month Treasury bill secondary market rate
 *     (a short-rate proxy: higher => tighter funding => more risk).
 *
 * Score = 0.7 * spreadScore + 0.3 * yieldScore, rounded and clamped to [0,100].
 */

export function clamp(x: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, x));
}

/** Credit-spread sub-score: 0 at BAA10Y <= 1.0, 100 at BAA10Y >= 5.0. */
export function spreadScore(baa10y: number): number {
  return clamp(((baa10y - 1.0) / 4.0) * 100, 0, 100);
}

/** Short-rate sub-score: 0 at DGS3MO <= 0.5, 100 at DGS3MO >= 5.5. */
export function yieldScore(dgs3mo: number): number {
  return clamp(((dgs3mo - 0.5) / 5.0) * 100, 0, 100);
}

/** Weighted composite score, rounded to an integer in [0,100]. */
export function computeScore(baa10y: number, dgs3mo: number): number {
  return clamp(Math.round(0.7 * spreadScore(baa10y) + 0.3 * yieldScore(dgs3mo)), 0, 100);
}

const FRED_BASE = "https://api.stlouisfed.org/fred/series/observations";

/** Fetch the latest observation value for a FRED series. Returns a number (percent). */
export async function fetchFredSeries(seriesId: string, apiKey: string): Promise<number> {
  const url =
    `${FRED_BASE}?series_id=${seriesId}&api_key=${apiKey}` +
    `&file_type=json&sort_order=desc&limit=1`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`FRED ${seriesId}: HTTP ${res.status}`);
  const data = (await res.json()) as { observations?: Array<{ value?: string }> };
  const obs = data.observations?.[0];
  if (!obs) throw new Error(`FRED ${seriesId}: no observations returned`);
  const value = Number(obs.value);
  if (Number.isNaN(value)) throw new Error(`FRED ${seriesId}: non-numeric value "${obs.value}"`);
  return value;
}

export interface Series {
  BAA10Y: number | null;
  DGS3MO: number | null;
}

export interface ScoreResult {
  score: number;
  series: Series;
  source: "fred" | "demo";
  note: string;
}

/** Clearly-labeled demo seed used when FRED_API_KEY is absent (no live data). */
export const DEMO_SERIES: Series = { BAA10Y: 2.0, DGS3MO: 3.0 };

export function demoScore(): ScoreResult {
  return {
    score: computeScore(DEMO_SERIES.BAA10Y as number, DEMO_SERIES.DGS3MO as number),
    series: { ...DEMO_SERIES },
    source: "demo",
    note: "demo seed (FRED_API_KEY not set)",
  };
}

/** Live score from FRED (requires FRED_API_KEY). */
export async function fredScore(apiKey: string): Promise<ScoreResult> {
  const [baa10y, dgs3mo] = await Promise.all([
    fetchFredSeries("BAA10Y", apiKey),
    fetchFredSeries("DGS3MO", apiKey),
  ]);
  return {
    score: computeScore(baa10y, dgs3mo),
    series: { BAA10Y: baa10y, DGS3MO: dgs3mo },
    source: "fred",
    note: "live FRED series (BAA10Y, DGS3MO)",
  };
}

/** Forced demo score (from `agent score N`), no live series. */
export function forcedScore(n: number): ScoreResult {
  return {
    score: clamp(Math.round(n), 0, 100),
    series: { BAA10Y: null, DGS3MO: null },
    source: "demo",
    note: `forced demo score ${n}`,
  };
}
