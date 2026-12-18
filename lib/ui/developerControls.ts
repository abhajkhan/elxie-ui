import { trailStops } from "../../data/adventures";

export function supportsDeveloperControls(path: string) {
  return ["/", "/adventure", "/programs", "/journal", "/settings", "/playground", "/rc-mode"].includes(path)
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

export type MockRide = {
  heading: number;
  distance: number;
  frontLeft: boolean;
  frontRight: boolean;
  pit: boolean;
  /** Pretend joystick position for ELXIE's stage, as from the joystick: dy > 0 is forward. */
  dx: number;
  dy: number;
};

// [duration ms, dx, dy]: forward, right, forward, left, reverse, rest.
const MOCK_DRIVE = [[3000, 0, .9], [2000, .8, .25], [2000, 0, .9], [2000, -.8, .25], [1500, 0, -.8], [1500, 0, 0]] as const;
const MOCK_LOOP = MOCK_DRIVE.reduce((total, [ms]) => total + ms, 0);

/** Development-only pretend robot readings, `ms` after the mock started. Never sent to or stored for a robot. */
export function mockRideAt(ms: number): MockRide {
  const t = Math.max(0, ms);
  let into = t % MOCK_LOOP;
  const [, dx, dy] = MOCK_DRIVE.find(([duration]) => (into -= duration) < 0) ?? MOCK_DRIVE[0];
  const distance = Math.round(45 + 35 * Math.sin(t / 1600));
  const near = distance < 22;
  const leftSide = Math.floor(t / (2 * Math.PI * 1600)) % 2 === 0;
  return {
    heading: Math.round(t * .03) % 360,
    distance,
    frontLeft: near && leftSide,
    frontRight: near && !leftSide,
    pit: t % 20000 >= 16000 && t % 20000 < 17500,
    dx,
    dy,
  };
}
