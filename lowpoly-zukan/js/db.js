// db.js — the collection lives in IndexedDB on this device only.
// "items" holds what the collection screen needs (model, textures, thumbnails);
// "sources" holds the original photos and silhouettes, read only when adjusting.

const NAME = 'lowpoly-zukan';
const VERSION = 1;
let dbp = null;

function open() {
  dbp ??= new Promise((resolve, reject) => {
    const rq = indexedDB.open(NAME, VERSION);
    rq.onupgradeneeded = () => {
      const db = rq.result;
      if (!db.objectStoreNames.contains('items')) db.createObjectStore('items', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('sources')) db.createObjectStore('sources', { keyPath: 'id' });
    };
    rq.onsuccess = () => resolve(rq.result);
    rq.onerror = () => reject(rq.error);
  });
  return dbp;
}

async function run(store, mode, fn) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, mode);
    const rq = fn(tx.objectStore(store));
    tx.oncomplete = () => resolve(rq ? rq.result : undefined);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error || new Error('保存できませんでした'));
  });
}

export const allItems = async () => {
  const list = (await run('items', 'readonly', (s) => s.getAll())) || [];
  return list.sort((a, b) => b.createdAt - a.createdAt);
};
export const putItem = (item) => run('items', 'readwrite', (s) => s.put(item));
export const putSource = (src) => run('sources', 'readwrite', (s) => s.put(src));
export const getSource = (id) => run('sources', 'readonly', (s) => s.get(id));
export async function removeItem(id) {
  await run('items', 'readwrite', (s) => s.delete(id));
  await run('sources', 'readwrite', (s) => s.delete(id));
}
