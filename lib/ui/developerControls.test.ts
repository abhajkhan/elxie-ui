import assert from "node:assert/strict";
import test from "node:test";
import { supportsDeveloperControls } from "./developerControls";

test("developer controls cover companion pages and exclude driving, gameplay and standalone routes", () => {
  for (const path of ["/", "/adventure", "/journal", "/programs", "/settings", "/playground", "/playground/1", "/playground/2.6"])
    assert.equal(supportsDeveloperControls(path), true, path);
  for (const path of ["/sign-in", "/welcome", "/settings/firmware", "/playground/blocks", "/rc-mode", "/playground/echo-memory/challenges/1"])
    assert.equal(supportsDeveloperControls(path), false, path);
});
