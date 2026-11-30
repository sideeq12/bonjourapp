import { test } from "node:test";
import assert from "node:assert/strict";
import { c } from "../src/ui/tokens.ts";
function luminance(hex: string) {
  const rgb = hex
    .slice(1)
    .match(/../g)!
    .map((x) => parseInt(x, 16) / 255)
    .map((x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
  return rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722;
}
test("functional text palette maintains at least 4.5:1 contrast", () => {
  for (const [fg, bg] of [
    [c.ink, c.bg],
    [c.muted, c.surface],
    [c.inactive, c.surface],
    [c.green, c.selected],
    [c.onLime, c.lime],
    [c.heroText, c.hero],
    [c.surface, c.hero],
    [c.eyebrow, c.hero],
    [c.badgeText, c.badge],
    [c.ink, c.positive],
    [c.ink, c.wrong],
    [c.ink, c.answerSelected],
  ]) {
    const values = [luminance(fg), luminance(bg)].sort((a, b) => b - a);
    assert((values[0] + 0.05) / (values[1] + 0.05) >= 4.5, `${fg} on ${bg}`);
  }
});
