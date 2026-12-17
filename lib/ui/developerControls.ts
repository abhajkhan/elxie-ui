export function supportsDeveloperControls(path: string) {
  return ["/", "/adventure", "/programs", "/journal", "/settings", "/playground"].includes(path)
    || /^\/playground\/[1-4](?:\.\d+)?$/.test(path);
}

// One entry per open mission in catalogue order. Opening a stop never awards stars.
export function simulateTrail(stars: readonly number[], action: "next" | "reset" | number, count: number) {
  if (action === "reset") return [0];
  if (action === "next") return stars.length < count ? [...stars, 0] : stars;
  if (!Number.isInteger(action) || action < 0 || action > 3) return stars;
  return [...stars.slice(0, -1), action];
}
