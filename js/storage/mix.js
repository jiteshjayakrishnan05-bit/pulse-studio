// What a preset or session remembers about the mixer, and how to apply it again.
export function snapshot(state) {
  const deck = (id) => ({ gainDb: state.decks[id].gainDb, eq: { ...state.decks[id].eq } });
  return { decks: { A: deck("A"), B: deck("B") }, crossfader: state.crossfader, masterDb: state.masterDb };
}

/** Store actions that recreate a snapshot; dispatched together they are one undo step. */
export function mixActions(mix) {
  const decks = ["A", "B"].flatMap((deck) => [
    { type: "SET_GAIN", deck, gainDb: mix.decks[deck].gainDb },
    ...["low", "mid", "high"].map((band) => ({ type: "SET_EQ", deck, band, gainDb: mix.decks[deck].eq[band] })),
  ]);
  return [...decks, { type: "SET_CROSSFADER", value: mix.crossfader }, { type: "SET_MASTER", gainDb: mix.masterDb }];
}
