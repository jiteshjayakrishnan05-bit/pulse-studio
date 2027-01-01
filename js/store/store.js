import { createInitialState, describe } from "./actions.js";
import { createHistory } from "./history.js";

/**
 * The only place state changes. Reads go through a read-only Proxy; writes go through dispatch().
 */
export function createStore(initial = createInitialState(), { historyLimit = 100 } = {}) {
  const raw = structuredClone(initial);
  const history = createHistory(historyLimit);
  const listeners = new Map(); // path -> Set<fn>
  const proxies = new WeakMap();
  const pending = new Set();
  let transaction = null; // Map<path, {from, to}> while a gesture is open
  let transactionLabel = "";

  const refuse = () => { throw new Error("State is read-only. Use dispatch()."); };
  const readOnly = (value) => {
    if (value === null || typeof value !== "object") return value;
    if (!proxies.has(value)) {
      proxies.set(value, new Proxy(value, {
        get: (target, key) => readOnly(Reflect.get(target, key)),
        set: refuse,
        defineProperty: refuse,
        deleteProperty: refuse,
      }));
    }
    return proxies.get(value);
  };
  const read = (path) => path.split(".").reduce((node, key) => node[key], raw);

  function flush() {
    const changed = [...pending];
    pending.clear();
    for (const [path, set] of listeners) {
      const hit = changed.some((c) => c === path || c.startsWith(`${path}.`) || path.startsWith(`${c}.`));
      if (hit) for (const fn of set) fn(readOnly(read(path)), path);
    }
  }

  /** Writes one value and returns the previous one; queues one batched notification. */
  function write(path, value) {
    const keys = path.split(".");
    const last = keys.pop();
    const parent = keys.reduce((node, key) => node[key], raw);
    const previous = parent[last];
    if (Object.is(previous, value)) return previous;
    parent[last] = value;
    if (pending.size === 0) queueMicrotask(flush);
    pending.add(path);
    return previous;
  }

  function record(label, changes) {
    if (changes.size === 0) return;
    const list = [...changes].filter(([, c]) => !Object.is(c.from, c.to));
    if (list.length === 0) return;
    history.push({
      label,
      patches: list.map(([path, c]) => ({ path, value: c.to })),
      inverse: list.map(([path, c]) => ({ path, value: c.from })),
    });
  }

  function commit() {
    if (!transaction) return;
    const changes = transaction;
    transaction = null;
    record(transactionLabel, changes);
  }

  function replay(entry, key) {
    if (!entry) return null;
    for (const { path, value } of entry[key]) write(path, value);
    return entry.label;
  }

  return {
    state: readOnly(raw),
    dispatch(action) {
      const { label, changes } = describe(action); // validates everything before any write
      const target = transaction ?? new Map();
      for (const { path, value } of changes) {
        const previous = write(path, value);
        target.set(path, { from: target.has(path) ? target.get(path).from : previous, to: value });
      }
      if (transaction) transactionLabel ||= label;
      else record(label, target);
    },
    /** Open a transaction for a continuous gesture (slider drag). */
    begin() {
      commit();
      transaction = new Map();
      transactionLabel = "";
    },
    commit,
    undo() { commit(); return replay(history.undo(), "inverse"); },
    redo() { commit(); return replay(history.redo(), "patches"); },
    clearHistory: history.clear,
    canUndo: history.canUndo,
    canRedo: history.canRedo,
    subscribe(path, fn) {
      if (!listeners.has(path)) listeners.set(path, new Set());
      listeners.get(path).add(fn);
      return () => listeners.get(path).delete(fn);
    },
  };
}
