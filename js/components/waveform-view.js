import { PEAKS_PER_SECOND } from "../audio/peaks.js";
import { formatTime } from "../audio/file-rules.js";

const WINDOW_SECONDS = 10;

/** Scrolling waveform with the playhead fixed in the centre. Emits "wave:seek" (seconds). */
class WaveformView extends HTMLElement {
  peaks = null;
  #deck = { position: 0, duration: 0 };
  #abort = null;

  connectedCallback() {
    this.#abort = new AbortController();
    const { signal } = this.#abort;
    const seek = (seconds) => this.dispatchEvent(new CustomEvent("wave:seek", { detail: seconds }));
    this.addEventListener("click", (event) => {
      const { left, width } = this.getBoundingClientRect();
      seek(this.#deck.position + ((event.clientX - left) / width - 0.5) * WINDOW_SECONDS);
    }, { signal });
    this.addEventListener("keydown", (event) => {
      const step = { ArrowLeft: -5, ArrowDown: -5, ArrowRight: 5, ArrowUp: 5 }[event.key];
      const to = step ? this.#deck.position + step : { Home: 0, End: this.#deck.duration }[event.key];
      if (to === undefined) return;
      event.preventDefault();
      seek(to);
    }, { signal });
  }

  disconnectedCallback() { this.#abort?.abort(); }

  update({ position, duration }) {
    this.#deck = { position, duration };
    this.setAttribute("aria-valuemax", Math.floor(duration));
    this.setAttribute("aria-valuenow", Math.floor(position));
    this.setAttribute("aria-valuetext", `${formatTime(position)} of ${formatTime(duration)}`);
    this.#draw();
  }

  #draw() {
    const canvas = this.querySelector("canvas");
    const width = Math.round(canvas.clientWidth * devicePixelRatio);
    const height = Math.round(canvas.clientHeight * devicePixelRatio);
    if (canvas.width !== width || canvas.height !== height) Object.assign(canvas, { width, height });
    const context = canvas.getContext("2d");
    context.clearRect(0, 0, width, height);
    const style = getComputedStyle(this);
    if (this.peaks) {
      context.fillStyle = style.color;
      const first = (this.#deck.position - WINDOW_SECONDS / 2) * PEAKS_PER_SECOND;
      for (let x = 0; x < width; x++) {
        const index = Math.floor(first + (x / width) * WINDOW_SECONDS * PEAKS_PER_SECOND) * 2;
        if (index < 0 || index >= this.peaks.length) continue;
        const top = ((1 - this.peaks[index + 1]) * height) / 2;
        context.fillRect(x, top, 1, Math.max(1, ((this.peaks[index + 1] - this.peaks[index]) * height) / 2));
      }
    }
    context.fillStyle = style.borderTopColor;
    context.fillRect(Math.floor(width / 2), 0, Math.max(1, devicePixelRatio), height);
  }
}
customElements.define("waveform-view", WaveformView);
