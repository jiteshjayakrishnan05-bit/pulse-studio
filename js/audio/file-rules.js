export const MAX_BYTES = 200 * 1024 * 1024;
export const MAX_SECONDS = 20 * 60;
export const UNREADABLE = "We couldn’t read this file. Try WAV, MP3, FLAC, OGG or M4A.";

/** @returns {string|null} why the file is rejected before decoding, or null if it may be read. */
export function rejectReason({ name, size }) {
  if (size > MAX_BYTES) return "This file is over 200 MB. Choose a smaller file.";
  if (size === 0 || !/\.(wav|mp3|flac|ogg|m4a)$/i.test(name)) return UNREADABLE;
  return null;
}

export function formatTime(seconds) {
  const whole = Math.floor(seconds);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
}
