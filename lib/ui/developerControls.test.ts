import assert from "node:assert/strict";
import test from "node:test";
import { chapters, missionCount, trailStops } from "../../data/adventures";
import { simulateTrail, supportsDeveloperControls } from "./developerControls";

test("developer controls cover companion pages and exclude driving, gameplay and standalone routes", () => {
  for (const path of ["/", "/adventure", "/journal", "/programs", "/settings", "/playground", "/playground/1", "/playground/2.6"])
    assert.equal(supportsDeveloperControls(path), true, path);
  for (const path of ["/sign-in", "/welcome", "/settings/firmware", "/playground/blocks", "/rc-mode", "/playground/echo-memory/challenges/1"])
    assert.equal(supportsDeveloperControls(path), false, path);
});

test("Wake up and each milestone unlock separately without earning stars", () => {
  assert.equal(trailStops.length, missionCount + 5);
  assert.equal(trailStops[0].name, "Wake up");
  let stars: readonly number[] = [];
  assert.equal(simulateTrail(stars, 3), stars);
  stars = simulateTrail(stars, "next");
  assert.equal(simulateTrail(stars, 3), stars);
  for (const chapter of chapters) {
    for (const mission of chapter.missions) {
      assert.equal(trailStops[stars.length].id, mission.id);
      stars = simulateTrail(stars, "next");
      assert.equal(stars.at(-1), 0);
      for (const invalid of [-1, 4, 1.5]) assert.equal(simulateTrail(stars, invalid), stars);
      stars = simulateTrail(stars, 3);
    }
    assert.equal(trailStops[stars.length].name, chapter.milestone);
    stars = simulateTrail(stars, "next");
    assert.equal(simulateTrail(stars, 3), stars);
    assert.equal(stars.at(-1), 0);
  }
  assert.equal(stars.reduce((sum, n) => sum + n, 0), missionCount * 3);
  assert.equal(simulateTrail(stars, "next"), stars);
  assert.deepEqual(simulateTrail(stars, "reset"), []);
});
