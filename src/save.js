// Простое хранилище ключ-значение поверх IndexedDB.
let dbp;
const open = () => dbp ||= new Promise((ok, no) => { const r = indexedDB.open('iskrozemye', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const run = async (mode, f) => { const db = await open(); return new Promise((ok, no) => { const t = db.transaction('kv', mode), q = f(t.objectStore('kv')); t.oncomplete = () => ok(q?.result); t.onerror = t.onabort = () => no(t.error); }); };
export const kvGet = k => run('readonly', s => s.get(k));
export const kvSetMany = es => run('readwrite', s => { for (const [k, v] of es) s.put(v, k); });
export const listWorlds = async () => (await run('readonly', s => s.getAll(IDBKeyRange.bound('meta:', 'meta:\uffff')))).sort((a, b) => b.played - a.played);
export const loadEdits = async id => { const r = IDBKeyRange.bound(`ed:${id}:`, `ed:${id}:\uffff`); const [k, v] = await Promise.all([run('readonly', s => s.getAllKeys(r)), run('readonly', s => s.getAll(r))]); return new Map(k.map((x, i) => [x.split(':')[2], new Map(v[i])])); };
export const deleteWorld = id => run('readwrite', s => { s.delete('meta:' + id); s.delete('data:' + id); s.delete(IDBKeyRange.bound(`ed:${id}:`, `ed:${id}:\uffff`)); });
export const settings = { dist: 7, sens: 1, fov: 75, vol: .7, music: .45, shadows: true, bright: 1.06, ...JSON.parse(localStorage.getItem('isk-settings') || '{}') };
export const saveSettings = () => localStorage.setItem('isk-settings', JSON.stringify(settings));
