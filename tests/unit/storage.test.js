import { test } from "node:test";
import assert from "node:assert/strict";
import { createStore } from "../../js/store/store.js";
import { snapshot, mixActions } from "../../js/storage/mix.js";

test("a saved mix can be applied again as one undo step", () => {
  const store = createStore();
  store.dispatch({ type: "SET_EQ", deck: "B", band: "high", gainDb: -6 });
  store.dispatch({ type: "SET_CROSSFADER", value: 80 });
  const saved = snapshot(store.state);
  const other = createStore();
  other.dispatch({ type: "APPLY_PLAN", summary: "Preset", actions: mixActions(saved) });
  assert.deepEqual(snapshot(other.state), saved);
  assert.equal(other.undo(), "Preset");
  assert.equal(other.state.crossfader, 50);
});
test("history can be cleared after a restore", () => {
  const store = createStore();
  store.dispatch({ type: "SET_CROSSFADER", value: 1 });
  store.clearHistory();
  assert.equal(store.canUndo(), false);
});
