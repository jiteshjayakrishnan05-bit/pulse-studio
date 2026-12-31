import { formatTime } from "../audio/file-rules.js";

/** Transport for one deck. Renders and reports input; it never touches the audio engine. */
class DeckPanel extends HTMLElement {
  #abort = null;

  connectedCallback() {
    this.#abort = new AbortController();
    const { signal } = this.#abort;
    const emit = (type, detail) => this.dispatchEvent(new CustomEvent(type, { detail, bubbles: true }));
    const part = (name) => this.querySelector(`[data-part="${name}"]`);
    this.parts = Object.fromEntries(["file", "track", "play", "cue", "seek", "time", "error"].map((n) => [n, part(n)]));
    const { file, play, cue, seek } = this.parts;

    file.addEventListener("change", () => {
      if (file.files[0]) emit("deck:load", file.files[0]);
      file.value = "";
    }, { signal });
    this.addEventListener("dragover", (event) => event.preventDefault(), { signal });
    this.addEventListener("drop", (event) => {
      event.preventDefault();
      if (event.dataTransfer.files[0]) emit("deck:load", event.dataTransfer.files[0]);
    }, { signal });
    play.addEventListener("click", () => emit("deck:play"), { signal });
    cue.addEventListener("click", () => emit("deck:cue"), { signal });
    seek.addEventListener("pointerdown", () => { this.scrubbing = true; }, { signal });
    for (const type of ["pointerup", "pointercancel", "blur"]) seek.addEventListener(type, () => { this.scrubbing = false; }, { signal });
    seek.addEventListener("change", () => { this.scrubbing = false; emit("deck:seek", Number(seek.value)); }, { signal });
  }

  disconnectedCallback() { this.#abort?.abort(); }

  setTrack(name, duration) {
    const { track, play, cue, seek } = this.parts;
    track.textContent = name;
    seek.max = String(duration);
    for (const control of [play, cue, seek]) control.disabled = false;
  }

  showError(message) { this.parts.error.textContent = message; }

  update({ playing, position, duration }) {
    const { play, seek, time } = this.parts;
    play.textContent = playing ? "Pause" : "Play";
    if (!this.scrubbing) seek.value = String(position);
    const text = `${formatTime(position)} / ${formatTime(duration)}`;
    if (time.textContent !== text) {
      time.textContent = text;
      seek.setAttribute("aria-valuetext", text.replace(" / ", " of "));
    }
  }
}
customElements.define("deck-panel", DeckPanel);
