// A small promise wrapper around IndexedDB (no libraries allowed).
let opening;

function open() {
  opening ??= new Promise((resolve, reject) => {
    const request = indexedDB.open("pulse-studio", 1);
    request.onupgradeneeded = () => {
      const db = request.result; // schema version 1
      const presets = db.createObjectStore("presets", { keyPath: "id" });
      presets.createIndex("name", "name");
      presets.createIndex("updatedAt", "updatedAt");
      db.createObjectStore("sessions", { keyPath: "id" });
      db.createObjectStore("settings", { keyPath: "key" });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  return opening;
}

/** Runs one request and resolves when its transaction has committed. */
async function run(storeName, mode, work) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(storeName, mode);
    const request = work(transaction.objectStore(storeName));
    transaction.oncomplete = () => resolve(request.result);
    transaction.onabort = () => reject(transaction.error);
  });
}

export const put = (store, value) => run(store, "readwrite", (s) => s.put(value));
export const get = (store, key) => run(store, "readonly", (s) => s.get(key));
export const all = (store) => run(store, "readonly", (s) => s.getAll());
export const remove = (store, key) => run(store, "readwrite", (s) => s.delete(key));
