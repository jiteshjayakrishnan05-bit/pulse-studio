// Entry point: creates the store and connects the components to it.
import { createStore } from "./store/store.js";
import "./components/eq-knob.js";
import "./components/x-fader.js";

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
  if (event.key !== "?" || event.target.closest("input, textarea")) return;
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
  if (event.target.closest("input, textarea") || document.querySelector("dialog[open]")) return;
  event.preventDefault();
  step(event.shiftKey ? "redo" : "undo");
});
syncHistory();

// Lets automated browser tests wait until the page's scripts have run, instead of guessing with timeouts.
root.dataset.appReady = "true";
