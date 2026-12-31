// Pure slider logic, shared by the knob and the fader so it can be tested in Node.
export const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

/** @returns {number|null} the new value for a key press, or null if the key is not ours. */
export function valueForKey(key, shift, { value, min, max, reset }) {
  const step = shift ? 10 : 1;
  const next = {
    ArrowUp: value + step, ArrowRight: value + step,
    ArrowDown: value - step, ArrowLeft: value - step,
    Home: min, End: max, Enter: reset,
  }[key];
  return next === undefined ? null : clamp(next, min, max);
}

export function decibelText(value) {
  const unit = Math.abs(value) === 1 ? "decibel" : "decibels";
  return value === 0 ? "0 decibels" : `${value > 0 ? "plus" : "minus"} ${Math.abs(value)} ${unit}`;
}

/** 0 is all Deck A, 100 is all Deck B. */
export function crossfaderText(value) {
  if (value === 50) return "Centre";
  return value > 50 ? `${(value - 50) * 2} percent toward Deck B` : `${(50 - value) * 2} percent toward Deck A`;
}
