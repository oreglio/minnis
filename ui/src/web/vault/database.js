// Local copy, still encrypted: the page opens without a network.
// item: sealed records by name. state: 's' the sync position, 'q' the requests waiting.
export const database = new Promise((resolve, reject) => {
  const opening = indexedDB.open('folio', 1);
  opening.onupgradeneeded = () => {
    opening.result.createObjectStore('item');
    opening.result.createObjectStore('state');
  };
  opening.onsuccess = () => resolve(opening.result);
  opening.onerror = () => reject(opening.error);
}).catch(() => null);

export const transaction = async (mode, work) => {
  const db = await database;
  if (!db) return;
  return new Promise((resolve, reject) => {
    const running = db.transaction(['item', 'state'], mode);
    let result;
    work(running.objectStore('item'), running.objectStore('state'), value => (result = value));
    running.oncomplete = () => resolve(result);
    running.onerror = running.onabort = () => reject(running.error);
  });
};

export const readLocalCopy = () =>
  transaction('readonly', (items, state, done) => {
    const copy = { items: new Map(), position: null };
    done(copy);
    items.openCursor().onsuccess = e => {
      const cursor = e.target.result;
      if (cursor) {
        copy.items.set(cursor.key, cursor.value);
        cursor.continue();
      }
    };
    state.get('s').onsuccess = e => (copy.position = e.target.result);
    state.get('q').onsuccess = e => (copy.queue = e.target.result || []);
  });
