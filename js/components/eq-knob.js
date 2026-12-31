import { SliderBase, styleSheet } from "./slider-base.js";
import { decibelText } from "./slider-math.js";

const sheet = styleSheet(`
  :host { display: grid; justify-items: center; gap: 4px; text-align: center; font-size: .875rem; }
  .track { position: relative; inline-size: 48px; block-size: 48px; border: 2px solid var(--color-text-subdued);
    border-radius: 50%; touch-action: none; cursor: ns-resize; }
  .track:focus-visible, button:focus-visible { outline: 3px solid var(--color-accent); outline-offset: 2px; }
  .thumb { position: absolute; inset-inline-start: 20px; inset-block-start: 4px; inline-size: 4px; block-size: 18px;
    background: var(--color-accent); transform-origin: 2px 18px; }
  button { inline-size: 32px; block-size: 32px; font: inherit; color: inherit; background: var(--color-bg-base);
    border: 1px solid var(--color-text-subdued); border-radius: 4px; }
`);

class EqKnob extends SliderBase {
  constructor() {
    super();
    this.shadowRoot.adoptedStyleSheets = [sheet];
    const name = document.createElement("span");
    name.setAttribute("aria-hidden", "true");
    this.caption = name;
    // Plus and minus give a way to change the value without dragging (WCAG 2.5.7).
    const buttons = document.createElement("div");
    for (const [text, delta, verb] of [["−", -1, "Decrease"], ["+", 1, "Increase"]]) {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = text;
      button.dataset.verb = verb;
      button.addEventListener("click", () => this.input(this.value + delta));
      buttons.append(button);
    }
    this.shadowRoot.append(name, this.track, this.output, buttons);
  }
  connectedCallback() {
    super.connectedCallback();
    this.caption.textContent = this.getAttribute("caption");
    for (const button of this.shadowRoot.querySelectorAll("button")) {
      button.setAttribute("aria-label", `${button.dataset.verb} ${this.getAttribute("label")}`);
    }
  }
  format(value) { return decibelText(value); }
  paint(ratio) { this.thumb.style.rotate = `${ratio * 270 - 135}deg`; }
  drag(event) { this.input(this.dragStart.value + (this.dragStart.y - event.clientY) / 6); }
}
customElements.define("eq-knob", EqKnob);
