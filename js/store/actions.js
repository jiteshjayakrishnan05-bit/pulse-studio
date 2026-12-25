// Every allowed state change. A handler only describes the change; the store applies it.
// EQ range is from the PRD (±12 dB). Gain and master ranges are our choice.
export const LIMITS = Object.freeze({ eqDb: [-12, 12], gainDb: [-12, 12], masterDb: [-60, 0], crossfader: [0, 100] });
const DECKS = ["A", "B"];
const BANDS = ["low", "mid", "high"];

export function createInitialState() {
  const deck = () => ({ track: null, playing: false, positionSec: 0, cueSec: 0, rate: 1, gainDb: 0, eq: { low: 0, mid: 0, high: 0 } });
  return { decks: { A: deck(), B: deck() }, crossfader: 50, masterDb: 0, ui: { theme: "system", activeDeck: "A" } };
}

function clamp(value, [min, max]) {
  if (!Number.isFinite(value)) throw new TypeError(`Not a finite number: ${value}`);
  return Math.min(max, Math.max(min, value));
}
function oneOf(value, allowed) {
  if (!allowed.includes(value)) throw new TypeError(`Unknown value: ${value}`);
  return value;
}

const handlers = {
  SET_EQ: ({ deck, band, gainDb }) => ({
    label: `Deck ${deck} ${band} EQ`,
    changes: [{ path: `decks.${oneOf(deck, DECKS)}.eq.${oneOf(band, BANDS)}`, value: clamp(gainDb, LIMITS.eqDb) }],
  }),
  SET_GAIN: ({ deck, gainDb }) => ({
    label: `Deck ${deck} gain`,
    changes: [{ path: `decks.${oneOf(deck, DECKS)}.gainDb`, value: clamp(gainDb, LIMITS.gainDb) }],
  }),
  SET_CROSSFADER: ({ value }) => ({ label: "Crossfader", changes: [{ path: "crossfader", value: clamp(value, LIMITS.crossfader) }] }),
  SET_MASTER: ({ gainDb }) => ({ label: "Master volume", changes: [{ path: "masterDb", value: clamp(gainDb, LIMITS.masterDb) }] }),
  // Several changes in one action, so an applied mix plan is a single undo step.
  APPLY_PLAN: ({ summary, actions }) => ({ label: summary ?? "Mix plan", changes: actions.flatMap((a) => describe(a).changes) }),
};

/** @param {{type: string}} action */
export function describe(action) {
  if (!Object.hasOwn(handlers, action.type)) throw new TypeError(`Unknown action: ${action.type}`);
  return handlers[action.type](action);
}
