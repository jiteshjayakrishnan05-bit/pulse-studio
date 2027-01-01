// Computes waveform peaks off the main thread. Decoding itself happens in the engine for now.
import { computePeaks } from "../audio/peaks.js";

self.onmessage = ({ data }) => {
  if (data.type === "SAVE") {
    queue = queue.then(() => save(data)).catch(console.error);
    return;
  }
  const { id, channels, sampleRate } = data;
  const peaks = computePeaks(channels, sampleRate);
  self.postMessage({ type: "PEAKS", id, peaks }, [peaks.buffer]);
};

// Audio files are written to the private file system here, one at a time, named by content hash.
let queue = Promise.resolve();

async function save({ deck, hash, file }) {
  const folder = await navigator.storage.getDirectory();
  try {
    const handle = await folder.getFileHandle(hash, { create: true });
    if ((await handle.getFile()).size !== file.size) {
      const access = await handle.createSyncAccessHandle();
      try {
        access.truncate(0);
        access.write(new Uint8Array(await file.arrayBuffer()), { at: 0 });
        access.flush();
      } finally {
        access.close();
      }
    }
    self.postMessage({ type: "SAVED", deck });
  } catch (error) {
    await folder.removeEntry(hash).catch(() => {}); // do not leave a partial file behind
    self.postMessage({ type: "SAVE_FAILED", deck, name: error.name });
  }
}
