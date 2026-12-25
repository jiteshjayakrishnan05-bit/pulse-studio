# Pulse Studio RFC (starter: rewrite in your own words before sending)

## 1. Problem and goals
Creators want to mix two tracks in the browser without uploading private audio. Goals: two-deck mixing, plain-language mix prompts with preview, full offline use, keyboard and screen-reader access, no runtime dependencies.

## 2. Architecture
UI (Web Components) <-> Store (Proxy + history) <-> Services (audio, AI, storage) -> Workers and AudioWorklet; a service worker provides offline support.

Modules: js/store (state, actions, undo), js/audio (engine, deck, BPM), js/ai (prompt service, fallback parser, schema), js/storage (IndexedDB, OPFS), js/components, js/workers.

Messages: `{type:"DECODE", id, file}` -> `{type:"DECODED", id, peaks, duration, bpm}` or `{type:"ERROR", id, name}`. Audio data is transferred, not copied.

## 3. State shape (proposal)
```js
{
  decks: {
    A: { track: null /* {hash, name, duration, bpm} */, playing: false, positionSec: 0, cueSec: 0,
         rate: 1, gainDb: 0, eq: { low: 0, mid: 0, high: 0 } /* dB, -12 to 12 */ },
    B: { /* same as A */ }
  },
  crossfader: 50, // 0 = Deck A, 100 = Deck B
  masterDb: 0,
  ui: { theme: "system", activeDeck: "A" }
}
```

## 4. Key risks
1. On-device model unavailable: finish the fallback parser first.
2. Worker decoding may not be available: confirm that main-thread decode with worker analysis is acceptable.
3. Visualiser misses 60 fps: no per-frame allocations, reduce bar count under load.
4. Clicks when changing parameters: always ramp.
5. Memory growth from decoded audio: release buffers, test 10 load/unload cycles.

## 5. Browser support findings
TODO (mine): check each row of PRD section 5.5 on MDN and caniuse. Record chrome://on-device-internals status.

## 6. Open questions for mentor
- May an AI assistant draft code that I review and can explain, or only explain and review?
- The Day 1 output lists a lint config, but no linter is in the allowed tools. Which one, if any?
- Is the decode fallback in risk 2 acceptable?
