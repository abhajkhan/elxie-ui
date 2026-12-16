import assert from "node:assert/strict";
import test from "node:test";
import { chapters, findPreview, missionCount } from "./adventures";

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
