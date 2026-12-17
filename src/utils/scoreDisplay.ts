/** Skor kalkulasi sudah berada pada skala 0–100; helper ini hanya membatasi tampilan. */
export const SCORE_DISPLAY_MAX = 100;
export const SCORE_DISPLAY_FACTOR = 20;

export const toDisplayScore = (
  score: number | null | undefined
): number | null => {
  if (score === null || score === undefined || !Number.isFinite(score)) return null;
  return Math.min(SCORE_DISPLAY_MAX, Math.max(0, score));
};

export const formatDisplayScore = (
  score: number | null | undefined,
  digits = 0
): string => {
  const display = toDisplayScore(score);
  return display === null ? '—' : display.toFixed(digits);
};

export const formatScaleScore = (score: number): string =>
  String(Math.round(score * SCORE_DISPLAY_FACTOR));
