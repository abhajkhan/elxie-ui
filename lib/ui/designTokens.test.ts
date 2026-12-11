import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../../app/elxie-design.css", import.meta.url), "utf8");
function token(name: string) {
  const value = css.match(new RegExp("--elxie-" + name + ":\\s*(#[0-9a-fA-F]{6})\\s*;"))?.[1];
  assert.ok(value, "Missing color token: " + name);
  return value;
}
function luminance(hex: string) {
  const rgb = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4);
  return .2126 * rgb[0] + .7152 * rgb[1] + .0722 * rgb[2];
}
function contrast(a: string, b: string) {
  const x = luminance(token(a)), y = luminance(token(b));
  return (Math.max(x, y) + .05) / (Math.min(x, y) + .05);
}
test("semantic text and button pairs meet WCAG AA normal-text contrast", () => {
  const pairs = [
    ["ink", "canvas"], ["ink", "surface"], ["ink", "soft"], ["ink", "teal-soft"],
    ["ink", "blue-soft"], ["ink", "coral-soft"], ["ink", "amber-soft"],
    ["muted", "canvas"], ["muted", "surface"], ["muted", "soft"],
    ["muted", "teal-soft"], ["muted", "blue-soft"], ["muted", "coral-soft"], ["muted", "amber-soft"],
    ["surface", "ink"], ["surface", "action"], ["surface", "danger"],
    ["success", "success-soft"], ["warning", "amber-soft"], ["danger", "danger-soft"],
    ["blue-ink", "blue-soft"],
  ];
  for (const [a, b] of pairs) assert.ok(contrast(a, b) >= 4.5, a + "/" + b + " contrast " + contrast(a, b));
});
test("focus and control outlines contrast against canvas and surface", () => {
  for (const a of ["outline", "blue-ink"]) {
    for (const b of ["canvas", "surface"]) assert.ok(contrast(a, b) >= 3, a + "/" + b);
  }
});
test("design system declares 48px target and scoped reduced motion", () => {
  assert.match(css, /--elxie-touch:\s*3rem;/);
  assert.match(css, /min-height:\s*var\(--elxie-touch\)/);
  assert.match(css, /@media\s*\(prefers-reduced-motion:\s*reduce\)/);
});
