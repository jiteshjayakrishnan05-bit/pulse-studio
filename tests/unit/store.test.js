import { test } from "node:test";
import assert from "node:assert/strict";
import { createStore } from "../../js/store/store.js";
import { createHistory } from "../../js/store/history.js";

const eq = (gainDb, band = "low", deck = "A") => ({ type: "SET_EQ", deck, band, gainDb });
const tick = () => new Promise((resolve) => setImmediate(resolve));

test("dispatch changes state", () => { const s = createStore(); s.dispatch(eq(3)); assert.equal(s.state.decks.A.eq.low, 3); });
test("direct writes and deletes throw", () => {
  const s = createStore();
  assert.throws(() => { s.state.crossfader = 1; });
  assert.throws(() => { s.state.decks.A.eq.low = 1; });
  assert.throws(() => { delete s.state.ui.theme; });
});
test("values are clamped to their ranges", () => { const s = createStore(); s.dispatch(eq(99)); assert.equal(s.state.decks.A.eq.low, 12); });
test("bad input is rejected", () => {
  const s = createStore();
  assert.throws(() => s.dispatch(eq(NaN)), TypeError);
  assert.throws(() => s.dispatch(eq(1, "sub")), TypeError);
  assert.throws(() => s.dispatch({ type: "NOPE" }), TypeError);
  assert.equal(s.canUndo(), false);
});
test("undo and redo", () => {
  const s = createStore(); s.dispatch(eq(3));
  assert.equal(s.undo(), "Deck A low EQ"); assert.equal(s.state.decks.A.eq.low, 0);
  s.redo(); assert.equal(s.state.decks.A.eq.low, 3);
});
test("undo and redo on an empty history do nothing", () => { const s = createStore(); assert.equal(s.undo(), null); assert.equal(s.redo(), null); });
test("a new change clears redo", () => { const s = createStore(); s.dispatch(eq(3)); s.undo(); s.dispatch(eq(5)); assert.equal(s.canRedo(), false); });
test("an unchanged value adds no history", () => { const s = createStore(); s.dispatch(eq(0)); assert.equal(s.canUndo(), false); });
test("a drag is one undo step", () => {
  const s = createStore(); s.begin();
  for (const value of [55, 70, 90]) s.dispatch({ type: "SET_CROSSFADER", value });
  s.commit(); s.undo();
  assert.equal(s.state.crossfader, 50); assert.equal(s.canUndo(), false);
});
test("a drag that returns to its start adds nothing", () => { const s = createStore(); s.begin(); s.dispatch(eq(4)); s.dispatch(eq(0)); s.commit(); assert.equal(s.canUndo(), false); });
test("undo during a drag commits it first", () => { const s = createStore(); s.begin(); s.dispatch(eq(4)); s.undo(); assert.equal(s.state.decks.A.eq.low, 0); });
test("a plan is one undo step", () => {
  const s = createStore();
  s.dispatch({ type: "APPLY_PLAN", summary: "Warm", actions: [eq(3), eq(-6, "high")] });
  assert.equal(s.undo(), "Warm"); assert.deepEqual({ ...s.state.decks.A.eq }, { low: 0, mid: 0, high: 0 });
});
test("an invalid plan changes nothing", () => {
  const s = createStore();
  assert.throws(() => s.dispatch({ type: "APPLY_PLAN", actions: [eq(3), { type: "NOPE" }] }));
  assert.equal(s.state.decks.A.eq.low, 0);
});
test("notifications are batched and follow paths", async () => {
  const s = createStore(); let decks = 0; let low = 0; let fader = 0;
  s.subscribe("decks", () => decks++); s.subscribe("decks.A.eq.low", () => low++); s.subscribe("crossfader", () => fader++);
  s.dispatch(eq(1)); s.dispatch(eq(2)); s.dispatch(eq(3, "high"));
  await tick();
  assert.deepEqual([decks, low, fader], [1, 1, 0]);
});
test("unsubscribe stops notifications", async () => {
  const s = createStore(); let calls = 0;
  s.subscribe("crossfader", () => calls++)();
  s.dispatch({ type: "SET_CROSSFADER", value: 1 }); await tick(); assert.equal(calls, 0);
});
test("history keeps only the newest entries", () => {
  const h = createHistory(2); for (const label of ["1", "2", "3"]) h.push({ label, patches: [], inverse: [] });
  assert.equal(h.undo().label, "3"); assert.equal(h.undo().label, "2"); assert.equal(h.undo(), undefined);
});
