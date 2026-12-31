import { SliderBase, styleSheet } from "./slider-base.js";
import { crossfaderText } from "./slider-math.js";

const sheet = styleSheet(`
  :host { display: grid; gap: 4px; justify-items: center; }
  .track { position: relative; inline-size: min(100%, 420px); block-size: 32px; touch-action: none; cursor: pointer;
    border: 1px solid var(--color-text-subdued); border-radius: 999px; }
  .track:focus-visible { outline: 3px solid var(--color-accent); outline-offset: 2px; }
  .thumb { position: absolute; inset-block: 3px; inline-size: 24px; border-radius: 999px; background: var(--color-accent);
    translate: -50% 0; }
`);

class XFader extends SliderBase {
  constructor() {
    super();
    this.shadowRoot.adoptedStyleSheets = [sheet];
    this.shadowRoot.append(this.track, this.output);
  }
  format(value) { return crossfaderText(value); }
  paint(ratio) { this.thumb.style.insetInlineStart = `calc(12px + ${ratio} * (100% - 24px))`; }
  drag(event) {
    const { left, width } = this.track.getBoundingClientRect();
    this.input(((event.clientX - left - 12) / (width - 24)) * 100);
  }
}
customElements.define("x-fader", XFader);
