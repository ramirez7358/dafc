// Tiny IndexedDB key-value store for derived, non-authoritative caches (event history, block timestamps).
// Every consumer re-validates against the chain before trusting a cached value. No-ops outside the browser.
const DB = 'dafc-cache';
const STORE = 'kv';
let opened: Promise<IDBDatabase | undefined> | undefined;

function db() {
  opened ??= new Promise(resolve => {
    if (typeof indexedDB === 'undefined') return resolve(undefined);
    try {
      const request = indexedDB.open(DB, 1);
      request.onupgradeneeded = () => request.result.createObjectStore(STORE);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(undefined);
      request.onblocked = () => resolve(undefined);
    } catch { resolve(undefined); }
  });
  return opened;
}

async function run<T>(mode: IDBTransactionMode, op: (store: IDBObjectStore) => IDBRequest): Promise<T | undefined> {
  const database = await db();
  if (!database) return undefined;
  return new Promise(resolve => {
    try {
      const request = op(database.transaction(STORE, mode).objectStore(STORE));
      request.onsuccess = () => resolve(request.result as T);
      request.onerror = () => resolve(undefined);
    } catch { resolve(undefined); }
  });
}

export const cacheGet = <T>(key: string) => run<T>('readonly', s => s.get(key));
export const cacheSet = (key: string, value: unknown) => run('readwrite', s => s.put(value, key)).then(() => undefined);
export const cacheDelete = (key: string) => run('readwrite', s => s.delete(key)).then(() => undefined);
