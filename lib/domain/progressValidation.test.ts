import test from "node:test";
import assert from "node:assert/strict";
import { isProgressResult } from "./progressValidation";
test("valid normalized scores and optional star overrides", () => {
  for (const score of [0, .5, 1]) for (const stars of [undefined, 0, 1, 2, 3]) assert.equal(isProgressResult(1, score, stars, 6), true);
});
test("invalid level, score or stars rejected", () => {
  for (const level of [0, 1.5, 7, NaN, "1", null]) assert.equal(isProgressResult(level, .5, 2, 6), false);
  for (const score of [-1, 1.01, NaN, Infinity, "0.5", null]) assert.equal(isProgressResult(1, score, 2, 6), false);
  for (const stars of [-1, 4, 1.5, "3", null]) assert.equal(isProgressResult(1, .5, stars, 6), false);
});
