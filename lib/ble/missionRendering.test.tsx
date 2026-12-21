import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import MissionAchievements from "../../components/MissionAchievements";

test("mission UI renders each explicit mark and sums best stars without inferring marks", () => {
  const html = renderToStaticMarkup(createElement(MissionAchievements, { profile: {
    profileId: "101", revision: "4", unlockedAdventures: [1, 3], missions: [
      { missionId: "1.1", revision: "3", bestStars: 3, objectives: { completion: false, anotherApproach: true, bonus: false } },
      { missionId: "1.2", revision: "4", bestStars: 0, objectives: { completion: true, anotherApproach: false, bonus: true } },
    ],
  } }));
  assert.match(html, /Best stars total: 3/);
  assert.match(html, /Unlocked adventures: 1, 3/);
  const articles = html.split("<article>").slice(1);
  assert.equal(articles.length, 2);
  assert.match(articles[0], /Completion: Not earned/);
  assert.match(articles[0], /Another approach: ✓/);
  assert.match(articles[0], /Bonus: Not earned/);
  assert.match(articles[1], /Completion: ✓/);
  assert.match(articles[1], /Another approach: Not earned/);
  assert.match(articles[1], /Bonus: ✓/);
});
