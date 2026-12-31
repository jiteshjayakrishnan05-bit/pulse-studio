import { Deck } from "./deck.js";

/** Equal-power crossfade: x from 0 (all A) to 1 (all B). */
export const equalPower = (x) => ({ A: Math.cos(x * 0.5 * Math.PI), B: Math.cos((1 - x) * 0.5 * Math.PI) });

export function createEngine() {
  let context = null;
  let master = null;
  let decks = null;

  /** Created on the first file load, so nothing runs before the user does something. */
  function ensure() {
    if (context) return decks;
    context = new AudioContext({ latencyHint: "interactive" });
    master = context.createGain();
    const limiter = context.createDynamicsCompressor();
    limiter.threshold.value = -1;
    limiter.knee.value = 0;
    limiter.ratio.value = 20;
    master.connect(limiter);
    limiter.connect(context.destination);
    decks = { A: new Deck(context, master), B: new Deck(context, master) };
    return decks;
  }

  return {
    deck: (id) => decks?.[id] ?? null,
    /** Decoding and loading are separate, so a slow older file cannot overwrite a newer one. */
    decode(data) {
      ensure();
      return context.decodeAudioData(data);
    },
    load(id, buffer, state) {
      decks[id].load(buffer);
      this.applyMix(state);
      return decks[id];
    },
    resume: () => context?.resume(),
    /** Copies the store's mix settings onto the audio nodes, always with a short ramp. */
    applyMix(state) {
      if (!context) return;
      const set = (param, value) => param.setTargetAtTime(value, context.currentTime, 0.01);
      const gains = equalPower(state.crossfader / 100);
      for (const id of ["A", "B"]) {
        for (const band of ["low", "mid", "high"]) set(decks[id].eq[band].gain, state.decks[id].eq[band]);
        set(decks[id].xfade.gain, gains[id]);
      }
      set(master.gain, 10 ** (state.masterDb / 20));
    },
  };
}
