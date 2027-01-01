import { Deck } from "./deck.js";

/** Equal-power crossfade: x from 0 (all A) to 1 (all B). */
export const equalPower = (x) => ({ A: Math.cos(x * 0.5 * Math.PI), B: Math.cos((1 - x) * 0.5 * Math.PI) });

export function createEngine({ onPeak } = {}) {
  let context = null;
  let analyser = null;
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
    analyser = context.createAnalyser();
    analyser.fftSize = 2048;
    analyser.connect(master);
    master.connect(limiter);
    limiter.connect(context.destination);
    context.audioWorklet.addModule(new URL("../workers/meter.worklet.js", import.meta.url)).then(() => {
      const meter = new AudioWorkletNode(context, "meter", { numberOfOutputs: 0 });
      meter.port.onmessage = ({ data }) => onPeak?.(data);
      limiter.connect(meter);
    }).catch((error) => console.warn("Peak meter unavailable:", error));
    decks = { A: new Deck(context, analyser), B: new Deck(context, analyser) };
    return decks;
  }

  return {
    deck: (id) => decks?.[id] ?? null,
    analyser: () => analyser,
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
        set(decks[id].input.gain, 10 ** (state.decks[id].gainDb / 20));
      }
      set(master.gain, 10 ** (state.masterDb / 20));
    },
  };
}
