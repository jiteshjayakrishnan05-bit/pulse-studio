// Entry point: creates the store and connects the components to it.
import { createStore } from "./store/store.js";
import "./components/eq-knob.js";
import "./components/x-fader.js";
import "./components/deck-panel.js";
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
for (const knob of document.querySelectorAll("eq-knob")) {
  const { deck, band } = knob.dataset;
  bind(knob, `decks.${deck}.eq.${band}`, (gainDb) => ({ type: "SET_EQ", deck, band, gainDb }));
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
const engine = createEngine();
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
    playing ||= deck.playing;
  }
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
    if (ticket !== loads[id]) return; // a newer file was chosen meanwhile
    const buffer = await engine.decode(data);
    if (ticket !== loads[id]) return;
    const deck = engine.load(id, buffer, store.state);
    deck.onended = refresh;
    panel.setTrack(file.name, deck.duration);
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

// Lets automated browser tests wait until the page's scripts have run, instead of guessing with timeouts.
root.dataset.appReady = "true";
