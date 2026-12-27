// Cópia dos dados neste aparelho (IndexedDB), para abrir rápido e sem internet.
let p = null;
const db = () => p ??= new Promise((ok, no) => { const r = indexedDB.open('mlp', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const run = async (mode, fn) => { const s = (await db()).transaction('kv', mode).objectStore('kv'), q = fn(s); return new Promise((ok, no) => { s.transaction.oncomplete = () => ok(q?.result); s.transaction.onerror = s.transaction.onabort = () => no(s.transaction.error); }); };
const range = pre => IDBKeyRange.bound(pre, pre + '\uffff');
export const get = k => run('readonly', s => s.get(k));
export const put = pairs => run('readwrite', s => { for (const [k, v] of pairs) s.put(v, k); });
export const del = k => run('readwrite', s => s.delete(k));
export const clear = pre => run('readwrite', s => s.delete(range(pre)));
export async function all(pre) { const keys = await run('readonly', s => s.getAllKeys(range(pre))), vals = await run('readonly', s => s.getAll(range(pre))); return keys.map((k, i) => [k.slice(pre.length), vals[i]]); }
