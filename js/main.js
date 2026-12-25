// Entry point. Later deliveries bootstrap the store, the audio engine and the components from here.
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

// Lets automated browser tests wait until the page's scripts have run, instead of guessing with timeouts.
root.dataset.appReady = "true";
