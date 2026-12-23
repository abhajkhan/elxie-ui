import test from "node:test";
import assert from "node:assert/strict";
import { joystickSample, MAX_TRAVEL_RATIO } from "./joystickMath";
const bounds = { left: 20, top: 10, width: 200, height: 200 };
const centerX = 120, centerY = 110;
test("center is neutral", () => {
  const s = joystickSample(bounds, centerX, centerY)!;
  assert.equal(s.direction.dx, 0);
  assert.ok(s.direction.dy === 0);
  assert.equal(s.offsetX, 0);
  assert.equal(s.offsetY, 0);
});
test("directions preserve the existing positive-up convention", () => {
  assert.equal(joystickSample(bounds, centerX, centerY - 100)!.direction.dy, 1);
  assert.equal(joystickSample(bounds, centerX, centerY + 100)!.direction.dy, -1);
  assert.equal(joystickSample(bounds, centerX - 100, centerY)!.direction.dx, -1);
  assert.equal(joystickSample(bounds, centerX + 100, centerY)!.direction.dx, 1);
});
test("diagonal travel is radially clamped", () => {
  const s = joystickSample(bounds, centerX + 100, centerY - 100)!;
  assert.ok(Math.abs(Math.hypot(s.direction.dx, s.direction.dy) - 1) < 1e-10);
  assert.ok(Math.abs(Math.hypot(s.offsetX, s.offsetY) - 100 * MAX_TRAVEL_RATIO) < 1e-10);
});
test("zero-size or invalid geometry cannot emit NaN movement", () => {
  assert.equal(joystickSample({ ...bounds, width: 0 }, centerX, centerY), null);
  assert.equal(joystickSample(bounds, NaN, centerY), null);
});
