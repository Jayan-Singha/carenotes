// Local storage on the phone (IndexedDB). Notes and their recordings stay on the
// device until a sync step is added. Nothing is sent anywhere.

const DB_NAME = 'carenotes';
const DB_VERSION = 1;
let dbPromise;

function open() {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains('notes')) {
          const store = db.createObjectStore('notes', { keyPath: 'id' });
          store.createIndex('date', 'date');
        }
        if (!db.objectStoreNames.contains('settings')) db.createObjectStore('settings');
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  return dbPromise;
}

async function run(storeName, mode, fn) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, mode);
    const result = fn(tx.objectStore(storeName));
    tx.oncomplete = () => resolve(result?.result ?? result);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

export const db = {
  allNotes: () => run('notes', 'readonly', (s) => s.getAll()),
  getNote: (id) => run('notes', 'readonly', (s) => s.get(id)),
  putNote: (note) => run('notes', 'readwrite', (s) => s.put(note)),
  deleteNote: (id) => run('notes', 'readwrite', (s) => s.delete(id)),
  clearNotes: () => run('notes', 'readwrite', (s) => s.clear()),
  getSetting: (key) => run('settings', 'readonly', (s) => s.get(key)),
  setSetting: (key, value) => run('settings', 'readwrite', (s) => s.put(value, key)),
};

/** Asks the browser not to clear app storage when the phone is low on space. */
export async function askPersistentStorage() {
  try {
    if (navigator.storage?.persist && !(await navigator.storage.persisted())) {
      return await navigator.storage.persist();
    }
    return true;
  } catch {
    return false;
  }
}
