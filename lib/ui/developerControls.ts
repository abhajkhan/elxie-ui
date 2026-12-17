import { trailStops } from "../../data/adventures";

export function supportsDeveloperControls(path: string) {
  return ["/", "/adventure", "/programs", "/journal", "/settings", "/playground"].includes(path)
    || /^\/playground\/[1-4](?:\.\d+)?$/.test(path);
}

// One entry per open stop in catalogue order. Opening a stop never awards stars.
export function simulateTrail(stars: readonly number[], action: "next" | "reset" | number) {
  if (action === "reset") return [];
  if (action === "next") return stars.length < trailStops.length ? [...stars, 0] : stars;
  if (!trailStops[stars.length - 1]?.id) return stars;
  if (!Number.isInteger(action) || action < 0 || action > 3) return stars;
  return [...stars.slice(0, -1), action];
}
