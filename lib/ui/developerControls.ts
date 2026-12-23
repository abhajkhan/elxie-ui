import { trailStops } from "../../data/adventures";

export function supportsDeveloperControls(path: string) {
  return ["/", "/adventure", "/programs", "/journal", "/settings", "/playground", "/rc-mode"].includes(path)
    || /^\/adventure\/[1-4](?:\.\d+(?:\/rules)?)?$/.test(path);
}

export type TrailAction = "next" | "back" | "reset" | number | { chapter: number };

/** Number of trail stops open once every mission of `chapter` and its milestone are open; 0 if unknown. */
export function chapterTrailEnd(chapter: number) {
  return trailStops.findIndex(stop => !stop.id && stop.chapter.number === chapter && stop.name === stop.chapter.milestone) + 1;
}

// One entry per open stop in catalogue order. Opening a stop never awards stars.
export function simulateTrail(stars: readonly number[], action: TrailAction) {
  if (action === "reset") return [];
  if (action === "next") return stars.length < trailStops.length ? [...stars, 0] : stars;
  // Undo: close the most recently opened stop, forgetting its test stars.
  if (action === "back") return stars.length ? stars.slice(0, -1) : stars;
  // Open every stop up to the end of a chapter; earlier stops keep their stars.
  if (typeof action === "object") {
    const end = chapterTrailEnd(action.chapter);
    return end > stars.length ? [...stars, ...Array<number>(end - stars.length).fill(0)] : stars;
  }
  if (!trailStops[stars.length - 1]?.id) return stars;
  if (!Number.isInteger(action) || action < 0 || action > 3) return stars;
  return [...stars.slice(0, -1), action];
}

export type MockRide = {
  heading: number;
  distance: number;
  frontLeft: boolean;
  frontRight: boolean;
  suddenMotion: boolean;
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
  const loopTime = t % MOCK_LOOP;
  let into = loopTime;
  const [, dx, dy] = MOCK_DRIVE.find(([duration]) => (into -= duration) < 0) ?? MOCK_DRIVE[0];
  const distance = Math.round(45 + 35 * Math.sin(t / 1600));
  const near = distance < 22;
  const leftSide = Math.floor(t / (2 * Math.PI * 1600)) % 2 === 0;
  return {
    heading: Math.round(t * .03) % 360,
    distance,
    frontLeft: near && leftSide,
    frontRight: near && !leftSide,
    suddenMotion: loopTime >= 3000 && loopTime < 6000,
    dx,
    dy,
  };
}
