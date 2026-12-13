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

// iOS Safari sometimes refuses to store Blob objects in IndexedDB
// ("Error preparing Blob/File data"), so images are stored as plain bytes.
async function pack(v) {
  if (v instanceof Blob) return { __bytes: await v.arrayBuffer(), type: v.type };
  if (Array.isArray(v)) return Promise.all(v.map(pack));
  if (v && typeof v === 'object' && v.constructor === Object) {
    const out = {};
    for (const [k, x] of Object.entries(v)) out[k] = await pack(x);
    return out;
  }
  return v;
}
function unpack(v) {
  if (v && typeof v === 'object' && v.__bytes instanceof ArrayBuffer) return new Blob([v.__bytes], { type: v.type });
  if (Array.isArray(v)) return v.map(unpack);
  if (v && typeof v === 'object' && v.constructor === Object) {
    const out = {};
    for (const [k, x] of Object.entries(v)) out[k] = unpack(x);
    return out;
  }
  return v;
}

export const allItems = async () => {
  const list = ((await run('items', 'readonly', (s) => s.getAll())) || []).map(unpack);
  return list.sort((a, b) => b.createdAt - a.createdAt);
};
export const putItem = async (item) => { const v = await pack(item); return run('items', 'readwrite', (s) => s.put(v)); };
export const putSource = async (src) => { const v = await pack(src); return run('sources', 'readwrite', (s) => s.put(v)); };
export const getSource = async (id) => unpack(await run('sources', 'readonly', (s) => s.get(id)));
export async function removeItem(id) {
  await run('items', 'readwrite', (s) => s.delete(id));
  await run('sources', 'readwrite', (s) => s.delete(id));
}
