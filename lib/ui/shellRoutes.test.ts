import test from "node:test";
import assert from "node:assert/strict";
import { getShellMode } from "./shellRoutes";
test("root navigation", () => {
  for (const p of ["/", "/adventure", "/playground", "/settings", "/profile"]) assert.equal(getShellMode(p), "root");
});
test("nested routes have their own header", () => {
  for (const p of ["/rc-mode", "/adventure/1", "/adventure/2.6"]) assert.equal(getShellMode(p), "nested");
});
test("auth, firmware, Blockly and preview own their layout", () => {
  for (const p of ["/welcome", "/sign-in", "/sign-up/verify", "/settings/firmware", "/playground/blocks/", "/design-system"]) assert.equal(getShellMode(p), "standalone");
});
