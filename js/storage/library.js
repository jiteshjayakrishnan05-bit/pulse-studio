import * as db from "./db.js";
import { snapshot, mixActions } from "./mix.js";

const AUTOSAVE = "autosave";

/** Presets, sessions, autosave and the audio files they point to. */
export function createLibrary({ store, loadTrack, onHistory, announce, showError }) {
  const tracks = { A: null, B: null };
  const worker = new Worker(new URL("../workers/decode.worker.js", import.meta.url), { type: "module" });
  let ready = false;
  let timer;

  worker.onmessage = ({ data }) => {
    if (data.type === "SAVE_FAILED") {
      showError(data.deck, data.name === "QuotaExceededError"
        ? "Storage is full, so this track was not saved. Delete old sessions and load it again."
        : "This track could not be saved on this device.");
    }
    showUsage();
  };

  async function showUsage() {
    const { usage = 0, quota = 0 } = await navigator.storage.estimate();
    document.querySelector(".storage").textContent = `Storage: ${(usage / 1048576).toFixed(1)} MB of ${(quota / 1073741824).toFixed(1)} GB`;
  }

  const current = (id, name) => ({ id, name, updatedAt: Date.now(), mix: snapshot(store.state), tracks: { ...tracks } });

  function changed() {
    if (!ready) return; // never overwrite the autosave before it has been restored
    clearTimeout(timer);
    timer = setTimeout(() => db.put("sessions", current(AUTOSAVE, AUTOSAVE)).catch(console.warn), 1000);
  }
  for (const path of ["decks", "crossfader", "masterDb"]) store.subscribe(path, changed);

  function applyMix(name, mix) {
    store.dispatch({ type: "APPLY_PLAN", summary: name, actions: mixActions(mix) });
    onHistory();
  }

  async function restoreTracks(saved) {
    const folder = await navigator.storage.getDirectory();
    await Promise.all(["A", "B"].map(async (deck) => {
      const track = saved[deck];
      if (!track) return;
      try {
        const file = await (await folder.getFileHandle(track.hash)).getFile();
        await loadTrack(deck, new File([file], track.name));
      } catch {
        showError(deck, `The saved file for ${track.name} is missing. Load it again.`);
      }
    }));
  }

  /** Removes audio files that no session refers to any more. */
  async function prune() {
    const used = new Set([...await db.all("sessions"), { tracks }].flatMap((s) => Object.values(s.tracks).map((t) => t?.hash)));
    const folder = await navigator.storage.getDirectory();
    for await (const name of folder.keys()) if (!used.has(name)) await folder.removeEntry(name);
    showUsage();
  }

  return {
    trackLoaded(deck, track, file) {
      tracks[deck] = track;
      navigator.storage.persist?.();
      worker.postMessage({ type: "SAVE", deck, hash: track.hash, file });
      changed();
    },
    async list(kind) {
      const items = (await db.all(kind)).filter((item) => item.id !== AUTOSAVE);
      return items.sort((a, b) => b.updatedAt - a.updatedAt);
    },
    async save(kind, name) {
      const item = current(crypto.randomUUID(), name);
      if (kind === "presets") delete item.tracks;
      await db.put(kind, item);
      announce(`Saved ${name}`);
    },
    async load(kind, item) {
      applyMix(item.name, item.mix);
      if (kind === "sessions") await restoreTracks(item.tracks);
      announce(`Loaded ${item.name}`);
    },
    async delete(kind, id) {
      await db.remove(kind, id);
      if (kind === "sessions") await prune();
    },
    async start() {
      try {
        const theme = await db.get("settings", "theme");
        if (theme) document.documentElement.dataset.theme = theme.value;
        const saved = await db.get("sessions", AUTOSAVE);
        if (saved) {
          applyMix("Restore", saved.mix);
          store.clearHistory();
          onHistory();
          await restoreTracks(saved.tracks);
        }
        ready = true;
        await showUsage();
      } catch (error) {
        console.warn("Saving is unavailable:", error);
        document.querySelector(".storage").textContent = "Saving is unavailable in this browser";
      }
    },
    saveTheme: (value) => db.put("settings", { key: "theme", value }).catch(console.warn),
  };
}
