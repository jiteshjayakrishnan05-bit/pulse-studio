// Computes waveform peaks off the main thread. Decoding itself happens in the engine for now.
import { computePeaks } from "../audio/peaks.js";

self.onmessage = ({ data: { id, channels, sampleRate } }) => {
  const peaks = computePeaks(channels, sampleRate);
  self.postMessage({ type: "PEAKS", id, peaks }, [peaks.buffer]);
};
