// Runs on the audio thread: reports the loudest sample about 20 times a second.
class Meter extends AudioWorkletProcessor {
  peak = 0;
  frames = 0;

  process(inputs) {
    for (const channel of inputs[0]) {
      for (const sample of channel) this.peak = Math.max(this.peak, Math.abs(sample));
    }
    this.frames += 128;
    if (this.frames >= sampleRate / 20) {
      this.port.postMessage(this.peak);
      this.peak = 0;
      this.frames = 0;
    }
    return true;
  }
}
registerProcessor("meter", Meter);
