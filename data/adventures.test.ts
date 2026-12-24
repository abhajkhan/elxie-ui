import assert from "node:assert/strict";
import test from "node:test";
import { adventureProgress, chapters, findPreview, journalProgress, missionCount, missionProfileForExplorer, trailStops } from "./adventures";
import type { Mission, MissionProfile } from "../lib/ble/missionSync";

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
      if (chapter.number <= 2) assert.ok(mission.another, `${mission.id} needs its second-star goal`);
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

function missionRecord(missionId: string, bestStars: number): Mission {
  return { missionId, bestStars, revision: "1", objectives: { completion: bestStars > 0, anotherApproach: false, bonus: false } };
}

test("Wake up is open before any sync and never earns stars or a stamp", () => {
  const initial = adventureProgress();
  assert.equal(initial.stops[0], 0);
  assert.equal(initial.journal, undefined);
  const synced = adventureProgress({ profileId: "101", revision: "1", unlockedAdventures: [1], missions: [] });
  assert.deepEqual(synced.stops.slice(0, 6), [0, 0, undefined, undefined, undefined, undefined]);
  assert.equal(synced.journal?.stamps, 0);
});

test("the final star of each adventure opens its milestone and only the next mission", () => {
  const earned: Mission[] = [];
  for (const chapter of chapters) {
    const last = chapter.missions.at(-1)!;
    earned.push(...chapter.missions.slice(0, -1).map(mission => missionRecord(mission.id, 1)));
    const milestone = trailStops.findIndex(stop => stop.chapter === chapter && stop.name === chapter.milestone);
    const profile: MissionProfile = { profileId: "101", revision: "1", unlockedAdventures: [1, 2, 3, 4],
      missions: [...earned, missionRecord(last.id, 0)] };
    assert.equal(adventureProgress(profile).stops[milestone - 1], 0);
    assert.equal(adventureProgress(profile).stops[milestone], undefined);
    assert.equal(adventureProgress(profile).stops[milestone + 1], undefined);
    earned.push(missionRecord(last.id, 1));
    const completed = adventureProgress({ ...profile, missions: earned });
    assert.equal(completed.stops[milestone], 0);
    if (chapter.number < chapters.length) assert.equal(completed.stops[milestone + 1], 0);
    assert.equal(completed.stops[milestone + 2], undefined);
    assert.equal(completed.journal?.stars, earned.length);
    assert.equal(completed.journal?.stamps, earned.length);
  }
});

test("the map and Journal preserve one child's stars beyond gaps without opening those missions", () => {
  const first = { profileId: "101", revision: "1", unlockedAdventures: [1, 3], missions: [missionRecord("3.2", 2)] };
  const second = { profileId: "202", revision: "1", unlockedAdventures: [1], missions: [missionRecord("1.3", 1)] };
  const view = { robotId: "robot-a", generation: "1", throughRevision: "1", profiles: [first, second] };
  assert.equal(missionProfileForExplorer(view, "robot-b", "101"), undefined);
  assert.equal(missionProfileForExplorer(view, "robot-a", undefined), undefined);
  assert.equal(missionProfileForExplorer(view, "robot-a", "202"), second);
  const progress = adventureProgress(missionProfileForExplorer(view, "robot-a", "101"), [0, 3]);
  assert.equal(progress.simulated, false);
  assert.equal(progress.journal?.scores.get("1.3"), undefined);
  assert.equal(progress.journal?.scores.get("2.1"), undefined);
  assert.equal(progress.journal?.scores.get("3.1"), undefined);
  assert.equal(progress.journal?.scores.get("3.2"), 2);
  assert.equal(progress.journal?.unlocked.has("3.2"), false);
  assert.equal(progress.journal?.stampsByChapter.get(3), 1);
});

test("a partially played Adventure 1 cannot unlock any Adventure 2 mission", () => {
  const profile = { profileId: "101", revision: "1", unlockedAdventures: [1, 2],
    missions: [missionRecord("1.1", 1), missionRecord("1.4", 2)] };
  const partial = adventureProgress(profile);
  const firstAdventureTwo = trailStops.findIndex(stop => stop.id === "2.1");
  assert.equal(partial.current, trailStops.findIndex(stop => stop.id === "1.2"));
  assert.equal(partial.stops[firstAdventureTwo - 1], undefined);
  assert.equal(partial.stops[firstAdventureTwo], undefined);
  assert.equal(partial.journal?.scores.get("1.4"), 2);

  profile.missions.push(missionRecord("1.2", 1), missionRecord("1.3", 1), missionRecord("2.1", 2));
  const after = adventureProgress(profile);
  assert.equal(after.stops[firstAdventureTwo], 2);
  assert.equal(after.stops[firstAdventureTwo + 1], 0);
  assert.equal(after.stops[firstAdventureTwo + 2], undefined);
});

test("developer simulation can preview the automatic milestone without creating robot progress", () => {
  const progress = adventureProgress(undefined, [0, 0, 0, 0, 2]);
  assert.equal(progress.simulated, true);
  assert.equal(progress.stops[5], 0);
  assert.equal(progress.journal?.stars, 2);
  assert.equal(progress.journal?.stamps, 1);
});
