import { logBarEdges } from "../audio/peaks.js";

const BARS = 64;

/** 64 log-spaced bars. With reduced motion it repaints twice a second instead of every frame. */
class SpectrumView extends HTMLElement {
  #data = null;
  #edges = null;
  #last = 0;
  #calm = matchMedia("(prefers-reduced-motion: reduce)");

  draw(analyser) {
    const now = performance.now();
    if (analyser && this.#calm.matches && now - this.#last < 500) return;
    this.#last = now;
    const canvas = this.querySelector("canvas");
    const { clientWidth: width, clientHeight: height } = canvas;
    if (canvas.width !== width || canvas.height !== height) Object.assign(canvas, { width, height });
    const context = canvas.getContext("2d");
    context.clearRect(0, 0, width, height);
    if (!analyser) return;
    // Allocated once, not every frame.
    this.#data ??= new Uint8Array(analyser.frequencyBinCount);
    this.#edges ??= logBarEdges(analyser.frequencyBinCount, BARS);
    analyser.getByteFrequencyData(this.#data);
    context.fillStyle = getComputedStyle(this).color;
    for (let bar = 0; bar < BARS; bar++) {
      let level = 0;
      for (let i = this.#edges[bar]; i < this.#edges[bar + 1] && i < this.#data.length; i++) level = Math.max(level, this.#data[i]);
      const h = (level / 255) * height;
      context.fillRect((bar * width) / BARS, height - h, width / BARS - 2, h);
    }
  }
}
customElements.define("spectrum-view", SpectrumView);
