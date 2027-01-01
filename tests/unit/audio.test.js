import { test } from "node:test";
import assert from "node:assert/strict";
import { Deck } from "../../js/audio/deck.js";
import { equalPower } from "../../js/audio/engine.js";
import { rejectReason, formatTime, MAX_BYTES } from "../../js/audio/file-rules.js";

// A minimal stand-in for AudioContext: enough to test the timing logic, not the sound.
function fakeContext() {
  const param = () => ({ value: 0, setValueAtTime() {}, linearRampToValueAtTime() {} });
  const node = () => ({ connect() {}, gain: param(), frequency: param(), Q: param() });
  const context = { currentTime: 0, sources: [], createGain: node, createBiquadFilter: node };
  context.createBufferSource = () => {
    const source = { connect() {}, start(_, offset) { this.offset = offset; }, stop() { this.stopped = true; } };
    context.sources.push(source);
    return source;
  };
  return context;
}
function loaded() {
  const context = fakeContext();
  const deck = new Deck(context, {});
  deck.load({ duration: 60 });
  return { context, deck };
}

test("position follows the audio clock and pause keeps it", () => {
  const { context, deck } = loaded();
  deck.play(); context.currentTime = 5;
  assert.equal(deck.position, 5);
  deck.pause(); context.currentTime = 9;
  assert.equal(deck.position, 5);
});
test("every play uses a new source from the right offset", () => {
  const { context, deck } = loaded();
  deck.play(); deck.seek(30);
  assert.equal(context.sources.length, 2);
  assert.equal(context.sources[1].offset, 30);
  assert.equal(context.sources[0].stopped, true);
});
test("seek is limited to the track", () => { const { deck } = loaded(); deck.seek(999); assert.equal(deck.position, 60); });
test("cue sets the point when paused and returns to it when playing", () => {
  const { context, deck } = loaded();
  deck.seek(10); deck.cue(); deck.play(); context.currentTime = 4; deck.cue();
  assert.equal(deck.playing, false);
  assert.equal(deck.position, 10);
});
test("a finished track rewinds", () => {
  const { context, deck } = loaded();
  deck.play(); context.sources[0].onended();
  assert.equal(deck.playing, false);
  assert.equal(deck.position, 0);
});
test("equal power has no dip at the centre", () => {
  for (const x of [0, 0.25, 0.5, 1]) {
    const { A, B } = equalPower(x);
    assert.ok(Math.abs(A * A + B * B - 1) < 1e-9);
  }
});
test("files are rejected before decoding", () => {
  assert.equal(rejectReason({ name: "a.MP3", size: 10 }), null);
  assert.match(rejectReason({ name: "a.txt", size: 10 }), /couldn’t read/);
  assert.match(rejectReason({ name: "a.wav", size: 0 }), /couldn’t read/);
  assert.match(rejectReason({ name: "a.wav", size: MAX_BYTES + 1 }), /200 MB/);
});
test("time is shown as minutes and seconds", () => assert.equal(formatTime(65.9), "1:05"));
test("seeking to the end while playing stops there", () => {
  const { deck } = loaded();
  deck.play(); deck.seek(60);
  assert.equal(deck.playing, false);
  assert.equal(deck.position, 60);
});
