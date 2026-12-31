// Local copy, still encrypted: the page opens without a network.
// item: sealed records by name. state: 's' the sync position, 'q:<id>' each request waiting. One entry per
// request: two tabs share this copy, and a list written whole by one would erase what the other had added.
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

const QUEUED = 'q:';
const stored = ({ id, v, sent, at }) => ({ id, v, sent, at });
export const storeRequest = entry =>
  transaction('readwrite', (_items, state) => state.put(stored(entry), QUEUED + entry.id));
// Only if it is still there: another tab may have learned that the tablet has done it
export const storeSent = entry =>
  transaction('readwrite', (_items, state) => {
    state.get(QUEUED + entry.id).onsuccess = e =>
      e.target.result && state.put(stored(entry), QUEUED + entry.id);
  });
export const dropRequests = ids =>
  transaction('readwrite', (_items, state) => ids.forEach(id => state.delete(QUEUED + id)));
// Up to 0.46 the queue was one list, under 'q'
export const splitOldQueue = () =>
  transaction('readwrite', (_items, state) => {
    state.get('q').onsuccess = e => {
      for (const entry of e.target.result || []) state.put(stored(entry), QUEUED + entry.id);
      state.delete('q');
    };
  });

export const readLocalCopy = () =>
  transaction('readonly', (items, state, done) => {
    const copy = { items: new Map(), position: null, queue: [] };
    done(copy);
    items.openCursor().onsuccess = e => {
      const cursor = e.target.result;
      if (cursor) {
        copy.items.set(cursor.key, cursor.value);
        cursor.continue();
      }
    };
    state.get('s').onsuccess = e => (copy.position = e.target.result);
    state.openCursor(IDBKeyRange.bound(QUEUED, QUEUED + '\uffff')).onsuccess = e => {
      const cursor = e.target.result;
      if (!cursor) return copy.queue.sort((a, b) => a.at - b.at);
      copy.queue.push(cursor.value);
      cursor.continue();
    };
  });
