import assert from "node:assert/strict";
import test from "node:test";
import { chapters, findPreview, journalProgress, missionCount, trailStops } from "./adventures";

test("the four chapter previews cover the prototype's 22 missions", () => {
  assert.equal(missionCount, 22);
  assert.deepEqual(chapters.map(c => c.missions.length), [4, 6, 5, 7]);
  for (const chapter of chapters) {
    assert.equal(findPreview(String(chapter.number))?.chapter, chapter);
    assert.equal(chapter.missions.at(-1)?.challenge, true);
    chapter.missions.forEach((mission, index) => {
      assert.equal(mission.id, `${chapter.number}.${index + 1}`);
      assert.equal(findPreview(mission.id)?.mission, mission);
      assert.ok(mission.materials.length && mission.hints.length && mission.job && mission.bonus);
    });
  }
});

test("legacy game IDs and invalid stops do not resolve to mission previews", () => {
  for (const id of ["colour-quest", "driving-pro", "echo-memory", "inverted-drive", "reflex-dash", "1.", "1.5", "5", "3.1.1"]) {
    assert.equal(findPreview(id), null);
  }
});

test("Home follows the current chapter from its first mission through its milestone", () => {
  assert.equal(trailStops[0].chapter, chapters[0]);
  let position = 1;
  for (const chapter of chapters) {
    for (const mission of chapter.missions) {
      const stop = trailStops[position++];
      assert.equal(stop.id, mission.id);
      assert.equal(stop.chapter, chapter);
    }
    const milestone = trailStops[position++];
    assert.equal(milestone.name, chapter.milestone);
    assert.equal(milestone.chapter, chapter);
  }
  assert.equal(position, trailStops.length);
});

test("Journal distinguishes unavailable progress, locked stops and unscored missions", () => {
  assert.equal(journalProgress(undefined), undefined);
  assert.equal(journalProgress([])?.scores.has("1.1"), false);
  const opened = journalProgress([0, 0]);
  assert.equal(opened?.scores.get("1.1"), 0);
  assert.equal(opened?.stamps, 0);
  assert.equal(opened?.stars, 0);
});

test("Journal counts one stamp per scored mission and skips milestones across chapters", () => {
  const progress = journalProgress([0, 1, 2, 0, 3, 0, 2]);
  assert.equal(progress?.scores.get("2.1"), 2);
  assert.equal(progress?.scores.size, 5);
  assert.equal(progress?.stars, 8);
  assert.equal(progress?.stamps, 4);
  assert.equal(progress?.stampsByChapter.get(1), 3);
  assert.equal(progress?.stampsByChapter.get(2), 1);
  const full = journalProgress(trailStops.map(stop => stop.id ? 3 : 0));
  assert.ok(full);
  assert.equal(full.stamps, missionCount);
  assert.equal(full.stars, missionCount * 3);
  assert.deepEqual(Array.from(full.stampsByChapter.values()), [4, 6, 5, 7]);
});
