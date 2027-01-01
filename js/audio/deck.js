import { clamp } from "../components/slider-math.js";

const FADE = 0.01; // seconds: avoids clicks when a source starts or stops

/** One deck: a persistent EQ and crossfade chain, fed by a new single-use source on every play. */
export class Deck {
  #source = null;
  #fade = null;
  #offset = 0;
  #startedAt = 0;
  buffer = null;
  cuePoint = 0;
  onended = null;

  constructor(context, output) {
    this.context = context;
    const filter = (type, frequency) => {
      const node = context.createBiquadFilter();
      node.type = type;
      node.frequency.value = frequency;
      return node;
    };
    this.eq = { low: filter("lowshelf", 250), mid: filter("peaking", 1000), high: filter("highshelf", 4000) };
    this.eq.mid.Q.value = 0.7;
    this.input = context.createGain();
    this.xfade = context.createGain();
    this.input.connect(this.eq.low);
    this.eq.low.connect(this.eq.mid);
    this.eq.mid.connect(this.eq.high);
    this.eq.high.connect(this.xfade);
    this.xfade.connect(output);
  }

  get playing() { return this.#source !== null; }
  get duration() { return this.buffer?.duration ?? 0; }
  get position() {
    const elapsed = this.playing ? this.context.currentTime - this.#startedAt : 0;
    return Math.min(this.#offset + elapsed, this.duration);
  }

  load(buffer) {
    this.#stop();
    this.buffer = buffer;
    this.#offset = 0;
    this.cuePoint = 0;
  }

  play() {
    if (!this.buffer || this.playing) return;
    if (this.#offset >= this.duration) this.#offset = 0;
    const now = this.context.currentTime;
    const source = this.context.createBufferSource();
    const fade = this.context.createGain();
    source.buffer = this.buffer;
    source.connect(fade);
    fade.connect(this.input);
    fade.gain.setValueAtTime(0, now);
    fade.gain.linearRampToValueAtTime(1, now + FADE);
    source.onended = () => {
      if (this.#source !== source) return;
      this.#source = null;
      this.#offset = 0;
      this.onended?.();
    };
    source.start(0, this.#offset);
    this.#source = source;
    this.#fade = fade;
    this.#startedAt = now;
  }

  pause() {
    this.#offset = this.position;
    this.#stop();
  }

  seek(seconds) {
    const wasPlaying = this.playing;
    this.#stop();
    this.#offset = clamp(seconds, 0, this.duration);
    if (wasPlaying && this.#offset < this.duration) this.play(); // seeking to the end stops there
  }

  /** Playing: jump back to the cue point and stop. Paused: set the cue point here. */
  cue() {
    if (!this.playing) { this.cuePoint = this.#offset; return; }
    this.#stop();
    this.#offset = this.cuePoint;
  }

  #stop() {
    if (!this.#source) return;
    const now = this.context.currentTime;
    this.#fade.gain.setValueAtTime(1, now);
    this.#fade.gain.linearRampToValueAtTime(0, now + FADE);
    this.#source.onended = null;
    this.#source.stop(now + FADE);
    this.#source = null;
  }
}
