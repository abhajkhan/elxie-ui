/** Validate the public result shape; gameplay-specific star overrides remain supported. */
export function isProgressResult(level: unknown, score: unknown, stars: unknown, totalLevels: number): boolean {
  return typeof level === "number" && Number.isInteger(level) && level >= 1 && level <= totalLevels
    && typeof score === "number" && Number.isFinite(score) && score >= 0 && score <= 1
    && (stars === undefined || (typeof stars === "number" && Number.isInteger(stars) && stars >= 0 && stars <= 3));
}
