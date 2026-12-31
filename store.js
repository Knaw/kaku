// Saves things on this device (IndexedDB) and, inside Claude, to the artifact's private per-person database.
// Every item is {id, t, …}; t is when it last changed, and the newest copy wins.
function makeStore(name, table, path) {
  let idb = null, remote = null;
  const open = new Promise(r => { try { const q = indexedDB.open(name, 1); q.onupgradeneeded = () => q.result.createObjectStore(table, { keyPath: 'id' }); q.onsuccess = () => r(q.result); q.onerror = q.onblocked = () => r(null); setTimeout(() => r(null), 4000); } catch { r(null); } });
  const tx = (mode, f) => new Promise((r, x) => { const q = f(idb.transaction(table, mode).objectStore(table)); q.onsuccess = () => r(q.result); q.onerror = () => x(q.error); });
  async function local() { idb = await open; try { return idb ? await tx('readonly', s => s.getAll()) : []; } catch { return []; } }
  async function saveLocal(p) { idb = await open; try { if (idb) await tx('readwrite', s => s.put(p)); return !!idb; } catch { return false; } }
  const busy = new Map;               // one write at a time per item
  function saveRemote(p) {
    if (!remote) return;
    const b = busy.get(p.id); if (b) { b.next = p; return; }
    const me = { next: null }; busy.set(p.id, me);
    remote.doc(p.id).set(p).catch(() => { }).finally(() => { busy.delete(p.id); if (me.next) saveRemote(me.next); });
  }
  // onNew(list) is called when the account's copy has items this device lacks or has older
  async function connect(have, onNew) {
    if (!window.claude?.use) return;
    try {
      const [db, user] = await Promise.all([claude.use('db'), claude.use('user')]); if (!db || !user) return;
      const id = await user.id(); if (!id) return;
      const col = db.collection('data/users/' + id + path), snap = await col.get();
      if (snap.metadata?.fromCache && !snap.docs.length) return;
      remote = col;
      const got = snap.docs.map(d => ({ ...d.data(), id: d.id })), by = new Map(got.map(p => [p.id, p])), mine = have();
      const newer = got.filter(p => !(mine.get(p.id)?.t >= p.t));
      for (const p of newer) saveLocal(p);
      if (newer.length) onNew(newer);
      for (const p of mine.values()) if (!p.sample && !(by.get(p.id)?.t >= p.t)) saveRemote(p);
    } catch { }
  }
  return { local, connect, save(p) { saveRemote(p); return saveLocal(p); } };
}
const Store = makeStore('kaku', 'pages', ''), PhraseStore = makeStore('kaku-phrases', 'phrases', '/lists/phrases');
