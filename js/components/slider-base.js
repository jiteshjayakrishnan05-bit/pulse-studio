import { clamp, valueForKey } from "./slider-math.js";

/**
 * Base for our two sliders. It only renders and reports input: it knows nothing about the store.
 * Events: "gesture-start", "value-input" (detail: number), "gesture-end".
 */
export class SliderBase extends HTMLElement {
  static formAssociated = true;
  #internals = this.attachInternals();
  #value = 0;
  #abort = null;

  constructor() {
    super();
    this.attachShadow({ mode: "open", delegatesFocus: true });
    this.track = document.createElement("div");
    this.track.className = "track";
    this.track.tabIndex = 0;
    this.track.setAttribute("role", "slider");
    this.thumb = document.createElement("span");
    this.thumb.className = "thumb";
    this.output = document.createElement("output");
    this.output.setAttribute("aria-hidden", "true");
    this.track.append(this.thumb);
  }

  get min() { return Number(this.getAttribute("min") ?? 0); }
  get max() { return Number(this.getAttribute("max") ?? 100); }
  get reset() { return Number(this.getAttribute("reset") ?? 0); }
  get value() { return this.#value; }
  set value(next) {
    this.#value = clamp(Math.round(next), this.min, this.max);
    this.#render();
  }

  connectedCallback() {
    this.#abort = new AbortController();
    const { signal } = this.#abort;
    this.track.setAttribute("aria-label", this.getAttribute("label"));
    this.track.setAttribute("aria-valuemin", this.min);
    this.track.setAttribute("aria-valuemax", this.max);
    this.value = Number(this.getAttribute("value") ?? this.reset);

    this.track.addEventListener("keydown", (event) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const next = valueForKey(event.key, event.shiftKey, this);
      if (next === null) return;
      event.preventDefault();
      this.input(next);
    }, { signal });
    this.track.addEventListener("dblclick", () => this.input(this.reset), { signal });

    let dragging = false;
    this.track.addEventListener("pointerdown", (event) => {
      if (event.button !== 0) return;
      dragging = true;
      this.track.setPointerCapture(event.pointerId);
      this.dragStart = { y: event.clientY, value: this.value };
      this.#emit("gesture-start");
      this.drag(event);
    }, { signal });
    this.track.addEventListener("pointermove", (event) => { if (dragging) this.drag(event); }, { signal });
    this.track.addEventListener("lostpointercapture", () => { dragging = false; this.#emit("gesture-end"); }, { signal });
  }

  disconnectedCallback() { this.#abort?.abort(); }

  /** A user change: update, then tell whoever is listening. */
  input(next) {
    const before = this.value;
    this.value = next;
    if (this.value !== before) this.#emit("value-input", this.value);
  }

  #emit(type, detail) { this.dispatchEvent(new CustomEvent(type, { detail })); }

  #render() {
    const text = this.format(this.value);
    this.track.setAttribute("aria-valuenow", this.value);
    this.track.setAttribute("aria-valuetext", text);
    this.output.textContent = text;
    this.#internals.setFormValue(String(this.value));
    this.paint((this.value - this.min) / (this.max - this.min));
  }
}

export function styleSheet(css) {
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(css);
  return sheet;
}
