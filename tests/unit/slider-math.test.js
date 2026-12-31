import { test } from "node:test";
import assert from "node:assert/strict";
import { valueForKey, decibelText, crossfaderText } from "../../js/components/slider-math.js";

const at = (value) => ({ value, min: -12, max: 12, reset: 0 });

test("arrows move by 1, Shift by 10, within the limits", () => {
  assert.equal(valueForKey("ArrowRight", false, at(0)), 1);
  assert.equal(valueForKey("ArrowDown", true, at(0)), -10);
  assert.equal(valueForKey("ArrowUp", true, at(5)), 12);
});
test("Home, End and Enter", () => {
  assert.deepEqual(["Home", "End", "Enter"].map((k) => valueForKey(k, false, at(5))), [-12, 12, 0]);
});
test("other keys are ignored", () => assert.equal(valueForKey("Tab", false, at(0)), null));
test("readable decibel text", () => {
  assert.deepEqual([3, -1, 0].map(decibelText), ["plus 3 decibels", "minus 1 decibel", "0 decibels"]);
});
test("readable crossfader text", () => {
  assert.deepEqual([50, 70, 0].map(crossfaderText), ["Centre", "40 percent toward Deck B", "100 percent toward Deck A"]);
});
