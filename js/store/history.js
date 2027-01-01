/** @typedef {{path: string, value: unknown}} Patch */
/** @typedef {{label: string, patches: Patch[], inverse: Patch[]}} Entry */

/**
 * Undo/redo stacks of patches (command pattern). No state snapshots are stored.
 * @param {number} limit oldest entries are dropped beyond this
 */
export function createHistory(limit) {
  /** @type {Entry[]} */ const past = [];
  /** @type {Entry[]} */ let future = [];
  return {
    /** @param {Entry} entry */
    push(entry) {
      past.push(entry);
      if (past.length > limit) past.shift();
      future = [];
    },
    undo() {
      const entry = past.pop();
      if (entry) future.push(entry);
      return entry;
    },
    redo() {
      const entry = future.pop();
      if (entry) past.push(entry);
      return entry;
    },
    clear() { past.length = 0; future = []; },
    canUndo: () => past.length > 0,
    canRedo: () => future.length > 0,
  };
}
