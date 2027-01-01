// Entry point: creates the store and connects the components to it.
import { createStore } from "./store/store.js";
import "./components/eq-knob.js";
import "./components/x-fader.js";
import "./components/deck-panel.js";
import "./components/waveform-view.js";
import "./components/spectrum-view.js";
import "./components/saved-list.js";
import { createLibrary } from "./storage/library.js";
import { createEngine } from "./audio/engine.js";
import { MAX_SECONDS, UNREADABLE, rejectReason } from "./audio/file-rules.js";

const root = document.documentElement;
const toggle = document.querySelector("#theme-toggle");
const prefersDark = matchMedia("(prefers-color-scheme: dark)");
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

/** @returns {boolean} true when the page is currently dark (manual choice first, then the system). */
const isDark = () => (root.dataset.theme ? root.dataset.theme === "dark" : prefersDark.matches);
const syncToggle = () => toggle.setAttribute("aria-pressed", String(isDark()));

toggle.addEventListener("click", () => {
  const apply = () => {
    root.dataset.theme = isDark() ? "light" : "dark";
    syncToggle();
  };
  if (document.startViewTransition && !reducedMotion.matches) document.startViewTransition(apply);
  else apply();
});
prefersDark.addEventListener("change", syncToggle);
syncToggle();

/** Opens a native dialog and returns focus to whatever had it before, once it closes. */
function openDialog(dialog) {
  if (document.querySelector("dialog[open]")) return;
  const opener = document.activeElement;
  dialog.addEventListener("close", () => opener?.focus(), { once: true });
  dialog.showModal();
}

for (const button of document.querySelectorAll("[data-opens]")) {
  button.addEventListener("click", () => openDialog(document.getElementById(button.dataset.opens)));
}

document.addEventListener("keydown", (event) => {
  if (event.key !== "?" || event.target.closest("input[type=text], textarea")) return;
  event.preventDefault();
  openDialog(document.querySelector("#dlg-shortcuts"));
});

const store = createStore();
const announcer = document.querySelector("#announcer");
const undoButton = document.querySelector("#undo");
const redoButton = document.querySelector("#redo");
let announceTimer;

/** At most one announcement per 300 ms of activity. */
function announce(text) {
  clearTimeout(announceTimer);
  announceTimer = setTimeout(() => { announcer.textContent = text; }, 300);
}
// aria-disabled, not disabled, so a focused button does not lose focus.
function syncHistory() {
  undoButton.setAttribute("aria-disabled", String(!store.canUndo()));
  redoButton.setAttribute("aria-disabled", String(!store.canRedo()));
}

function bind(element, path, toAction) {
  element.value = path.split(".").reduce((node, key) => node[key], store.state);
  store.subscribe(path, (value) => { element.value = value; });
  element.addEventListener("gesture-start", () => store.begin());
  element.addEventListener("gesture-end", () => { store.commit(); syncHistory(); });
  element.addEventListener("value-input", ({ detail }) => {
    store.dispatch(toAction(detail));
    announce(`${element.getAttribute("label")}, ${element.format(detail)}`);
    syncHistory();
  });
}
bind(document.querySelector("#master"), "masterDb", (gainDb) => ({ type: "SET_MASTER", gainDb }));
for (const knob of document.querySelectorAll("eq-knob[data-deck]")) {
  const { deck, band } = knob.dataset;
  if (band === "gain") bind(knob, `decks.${deck}.gainDb`, (gainDb) => ({ type: "SET_GAIN", deck, gainDb }));
  else bind(knob, `decks.${deck}.eq.${band}`, (gainDb) => ({ type: "SET_EQ", deck, band, gainDb }));
}
bind(document.querySelector("x-fader"), "crossfader", (value) => ({ type: "SET_CROSSFADER", value }));

function step(direction) {
  const label = store[direction]();
  if (label) announce(`${direction === "undo" ? "Undid" : "Redid"} ${label}`);
  syncHistory();
}
undoButton.addEventListener("click", () => step("undo"));
redoButton.addEventListener("click", () => step("redo"));
document.addEventListener("keydown", (event) => {
  if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== "z") return;
  if (event.target.closest("input[type=text], textarea") || document.querySelector("dialog[open]")) return;
  event.preventDefault();
  step(event.shiftKey ? "redo" : "undo");
});
syncHistory();

// Audio: the engine follows the store; deck panels only send requests.
const peakMeter = document.querySelector("#peak");
const peakText = document.querySelector("#peak-text");
const engine = createEngine({
  onPeak(peak) {
    const db = peak > 0 ? Math.max(-60, 20 * Math.log10(peak)) : -60;
    peakMeter.value = db;
    const text = db <= -60 ? "silent" : peak >= 0.99 ? "clipping" : `${Math.round(db)} dB`;
    if (peakText.textContent !== text) peakText.textContent = text;
  },
});
const spectrum = document.querySelector("spectrum-view");
const waves = Object.fromEntries([...document.querySelectorAll("waveform-view")].map((w) => [w.dataset.deck, w]));
const peaksWorker = new Worker(new URL("./workers/decode.worker.js", import.meta.url), { type: "module" });
peaksWorker.onmessage = ({ data: { id, peaks } }) => {
  if (id.ticket !== loads[id.deck]) return; // belongs to a file that was replaced
  waves[id.deck].peaks = peaks;
  refresh();
};
toggle.addEventListener("click", () => setTimeout(refresh, 300)); // canvases need repainting after a theme change
const panels = Object.fromEntries([...document.querySelectorAll("deck-panel")].map((p) => [p.getAttribute("deck"), p]));
const loads = { A: 0, B: 0 };
let activeDeck = "A";
let frame = 0;
for (const path of ["decks", "crossfader", "masterDb"]) store.subscribe(path, () => engine.applyMix(store.state));

/** Redraws both decks, and keeps doing so each frame only while something plays. */
function refresh() {
  cancelAnimationFrame(frame);
  let playing = false;
  for (const [id, panel] of Object.entries(panels)) {
    const deck = engine.deck(id);
    if (!deck?.buffer) continue;
    panel.update(deck);
    waves[id].update(deck);
    playing ||= deck.playing;
  }
  spectrum.draw(playing ? engine.analyser() : null);
  if (playing) frame = requestAnimationFrame(refresh);
}

/** Reads only the file header, so an over-long file is rejected before decoding. */
function readDuration(file) {
  return new Promise((resolve, reject) => {
    const probe = new Audio();
    const url = URL.createObjectURL(file);
    const done = (settle, value) => { URL.revokeObjectURL(url); settle(value); };
    probe.onloadedmetadata = () => done(resolve, probe.duration);
    probe.onerror = () => done(reject, new Error(UNREADABLE));
    probe.preload = "metadata";
    probe.src = url;
  });
}

async function loadTrack(id, file) {
  const panel = panels[id];
  const ticket = ++loads[id];
  panel.showError("");
  const reason = rejectReason(file);
  if (reason) return panel.showError(reason);
  try {
    if ((await readDuration(file)) > MAX_SECONDS) return panel.showError("This track is over 20 minutes. Choose a shorter one.");
    const data = await file.arrayBuffer();
    const digest = await crypto.subtle.digest("SHA-256", data); // before decoding, which empties the buffer
    const hash = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
    if (ticket !== loads[id]) return; // a newer file was chosen meanwhile
    const buffer = await engine.decode(data);
    if (ticket !== loads[id]) return;
    const deck = engine.load(id, buffer, store.state);
    deck.onended = refresh;
    waves[id].peaks = null;
    const channels = Array.from({ length: buffer.numberOfChannels }, (_, i) => buffer.getChannelData(i).slice());
    peaksWorker.postMessage({ id: { deck: id, ticket }, channels, sampleRate: buffer.sampleRate }, channels.map((c) => c.buffer));
    panel.setTrack(file.name, deck.duration);
    library.trackLoaded(id, { hash, name: file.name }, file);
    refresh();
    announce(`${file.name} loaded on Deck ${id}`);
  } catch {
    if (ticket === loads[id]) panel.showError(UNREADABLE);
  }
}

async function transport(id, action, value) {
  const deck = engine.deck(id);
  if (!deck?.buffer) return;
  if (action === "play") {
    await engine.resume();
    if (deck.playing) deck.pause();
    else deck.play();
  } else deck[action](value);
  refresh();
}

for (const [id, panel] of Object.entries(panels)) {
  panel.addEventListener("deck:load", (event) => loadTrack(id, event.detail));
  panel.addEventListener("deck:play", () => transport(id, "play"));
  panel.addEventListener("deck:cue", () => transport(id, "cue"));
  panel.addEventListener("deck:seek", (event) => transport(id, "seek", event.detail));
  waves[id].addEventListener("wave:seek", (event) => transport(id, "seek", event.detail));
  panel.closest(".deck").addEventListener("focusin", () => { activeDeck = id; });
}
document.addEventListener("keydown", (event) => {
  if (event.ctrlKey || event.metaKey || event.altKey || event.repeat) return;
  if (event.target.closest("input[type=text], textarea") || document.querySelector("dialog[open]")) return;
  const key = event.key.toLowerCase();
  if (key === "q" || key === "w") transport(key === "q" ? "A" : "B", "cue");
  else if (key === " " && !event.target.closest("button, a, input[type=file]")) {
    event.preventDefault();
    transport(activeDeck, "play");
  }
});

// Saving: presets, sessions, autosave and audio files.
const library = createLibrary({
  store,
  loadTrack,
  announce,
  onHistory: syncHistory,
  showError: (id, message) => panels[id].showError(message),
});
const confirmDelete = document.querySelector("#dlg-delete");
for (const list of document.querySelectorAll("saved-list")) {
  const { kind } = list.dataset;
  const redraw = async () => list.show(await library.list(kind));
  list.addEventListener("saved:save", async (event) => { await library.save(kind, event.detail); await redraw(); });
  list.addEventListener("saved:load", async (event) => { list.closest("dialog").close(); await library.load(kind, event.detail); });
  list.addEventListener("saved:delete", (event) => {
    confirmDelete.returnValue = ""; // Esc must not repeat an earlier "delete"
    confirmDelete.addEventListener("close", async () => {
      if (confirmDelete.returnValue === "delete") await library.delete(kind, event.detail.id);
      await redraw();
      list.querySelector("input").focus();
    }, { once: true });
    confirmDelete.showModal();
  });
  document.querySelector(`[data-opens="dlg-${kind === "presets" ? "presets" : "history"}"]`).addEventListener("click", redraw);
}
toggle.addEventListener("click", () => setTimeout(() => library.saveTheme(root.dataset.theme), 300));
library.start().then(syncToggle);

// Lets automated browser tests wait until the page's scripts have run, instead of guessing with timeouts.
root.dataset.appReady = "true";
