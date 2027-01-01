import { test } from "node:test";
import assert from "node:assert/strict";
import { computePeaks, logBarEdges } from "../../js/audio/peaks.js";

test("one min/max pair per 10 ms, across channels", () => {
  const left = new Float32Array(20).fill(0.5);
  const right = new Float32Array(20).fill(-0.25);
  assert.deepEqual([...computePeaks([left, right], 1000)], [-0.25, 0.5, -0.25, 0.5]);
});
test("a short last block still gets a pair", () => assert.equal(computePeaks([new Float32Array(15)], 1000).length, 4));
test("64 bars always move forward and reach the top bin", () => {
  const edges = logBarEdges(1024, 64);
  assert.equal(edges.length, 65);
  assert.ok(edges.every((edge, i) => i === 0 || edge > edges[i - 1]));
  assert.equal(edges.at(-1), 1024);
});
