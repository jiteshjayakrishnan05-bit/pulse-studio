// Pure maths for the waveform and spectrum, shared with the worker and tested in Node.
export const PEAKS_PER_SECOND = 100;

/** @returns {Float32Array} [min, max] pairs, PEAKS_PER_SECOND of them per second, across all channels. */
export function computePeaks(channels, sampleRate) {
  const size = Math.max(1, Math.round(sampleRate / PEAKS_PER_SECOND));
  const peaks = new Float32Array(Math.ceil(channels[0].length / size) * 2);
  for (const data of channels) {
    for (let i = 0; i < data.length; i++) {
      const at = Math.floor(i / size) * 2;
      if (data[i] < peaks[at]) peaks[at] = data[i];
      if (data[i] > peaks[at + 1]) peaks[at + 1] = data[i];
    }
  }
  return peaks;
}

/** Bin boundaries for log-spaced bars, so bass is not squashed into a few pixels. */
export function logBarEdges(bins, bars) {
  const edges = [1];
  for (let i = 1; i <= bars; i++) edges.push(Math.max(edges[i - 1] + 1, Math.round(bins ** (i / bars))));
  return edges;
}
