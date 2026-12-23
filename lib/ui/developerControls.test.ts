import assert from "node:assert/strict";
import test from "node:test";
import { chapters, missionCount, trailStops } from "../../data/adventures";
import { chapterTrailEnd, mockRideAt, simulateTrail, supportsDeveloperControls } from "./developerControls";

test("developer controls cover companion pages, Adventure previews and Free Ride", () => {
  for (const path of ["/", "/adventure", "/journal", "/programs", "/settings", "/playground", "/adventure/1", "/adventure/2.6", "/adventure/3.3/rules", "/rc-mode"])
    assert.equal(supportsDeveloperControls(path), true, path);
  for (const path of ["/sign-in", "/welcome", "/settings/firmware", "/playground/blocks", "/playground/2.6", "/playground/echo-memory/challenges/1"])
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

test("mock sudden motion starts on the first turn, clears and repeats each lap", () => {
  for (const start of [0, 12000]) {
    assert.equal(mockRideAt(start + 2999).suddenMotion, false);
    assert.equal(mockRideAt(start + 3000).suddenMotion, true);
    assert.equal(mockRideAt(start + 5999).suddenMotion, true);
    assert.equal(mockRideAt(start + 6000).suddenMotion, false);
  }
});

test("mock Free ride readings stay in range and cover every state", () => {
  const seen = { forward: false, reverse: false, turn: false, idle: false, left: false, right: false };
  for (let ms = 0; ms < 60000; ms += 50) {
    const r = mockRideAt(ms);
    assert.ok(r.heading >= 0 && r.heading < 360 && Number.isInteger(r.heading));
    assert.ok(r.distance >= 10 && r.distance <= 80);
    assert.ok(!(r.frontLeft && r.frontRight));
    assert.ok(Math.abs(r.dx) <= 1 && Math.abs(r.dy) <= 1);
    if (r.dy > .5) seen.forward = true;
    if (r.dy < -.5) seen.reverse = true;
    if (Math.abs(r.dx) > .5) seen.turn = true;
    if (r.dx === 0 && r.dy === 0) seen.idle = true;
    if (r.frontLeft) seen.left = true;
    if (r.frontRight) seen.right = true;
  }
  assert.deepEqual(Object.values(seen), Object.values(seen).map(() => true), JSON.stringify(seen));
  assert.deepEqual(mockRideAt(-5), mockRideAt(0));
});

test("a chapter unlock opens every stop through its milestone without stars, and back undoes one stop", () => {
  assert.equal(chapterTrailEnd(99), 0);
  assert.deepEqual(simulateTrail([], "back"), []);
  let stars: readonly number[] = simulateTrail(simulateTrail([], "next"), "next");
  stars = simulateTrail(stars, 2);
  for (const chapter of chapters) {
    const end = chapterTrailEnd(chapter.number);
    assert.equal(trailStops[end - 1].name, chapter.milestone);
    assert.equal(trailStops[end - 1].chapter.number, chapter.number);
    const opened = simulateTrail(stars, { chapter: chapter.number });
    assert.equal(opened.length, end);
    assert.deepEqual(opened.slice(0, stars.length), stars);
    assert.ok(opened.slice(stars.length).every(score => score === 0));
    assert.equal(simulateTrail(opened, { chapter: chapter.number }), opened);
    stars = opened;
  }
  assert.equal(stars.length, trailStops.length);
  assert.equal(simulateTrail(stars, { chapter: 1 }), stars);
  const undone = simulateTrail(stars, "back");
  assert.deepEqual(undone, stars.slice(0, -1));
  assert.deepEqual(simulateTrail(undone, "next"), stars);
});
