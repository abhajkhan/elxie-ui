import assert from "node:assert/strict";
import test from "node:test";
import { missionCount } from "../../data/adventures";
import { simulateTrail, supportsDeveloperControls } from "./developerControls";

test("developer controls cover companion pages and exclude driving, gameplay and standalone routes", () => {
  for (const path of ["/", "/adventure", "/journal", "/programs", "/settings", "/playground", "/playground/1", "/playground/2.6"])
    assert.equal(supportsDeveloperControls(path), true, path);
  for (const path of ["/sign-in", "/welcome", "/settings/firmware", "/playground/blocks", "/rc-mode", "/playground/echo-memory/challenges/1"])
    assert.equal(supportsDeveloperControls(path), false, path);
});

test("trail simulation opens one mission at a time and preserves only explicitly selected stars", () => {
  let stars: readonly number[] = [0];
  for (let i = 1; i < missionCount; i++) {
    stars = simulateTrail(stars, i % 4, missionCount);
    stars = simulateTrail(stars, "next", missionCount);
    assert.equal(stars.length, i + 1);
    assert.equal(stars.at(-2), i % 4);
    assert.equal(stars.at(-1), 0);
  }
  for (const action of ["next", -1, 4, 1.5] as const)
    assert.equal(simulateTrail(stars, action, missionCount), stars);
  assert.deepEqual(simulateTrail(stars, "reset", missionCount), [0]);
});
