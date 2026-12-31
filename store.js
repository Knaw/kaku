// Saves pages on this device (IndexedDB) and, inside Claude, to the artifact's private per-person database.
const Store = (() => {
  let idb = null, remote = null; const mem = new Map;
  const open = new Promise(r => { try { const q = indexedDB.open('kaku', 1); q.onupgradeneeded = () => q.result.createObjectStore('pages', { keyPath: 'id' }); q.onsuccess = () => r(q.result); q.onerror = q.onblocked = () => r(null); setTimeout(() => r(null), 4000); } catch { r(null); } });
  const tx = (mode, f) => new Promise((r, x) => { const q = f(idb.transaction('pages', mode).objectStore('pages')); q.onsuccess = () => r(q.result); q.onerror = () => x(q.error); });
  async function local() { idb = await open; try { return idb ? await tx('readonly', s => s.getAll()) : []; } catch { return []; } }
  async function saveLocal(p) { mem.set(p.id, p); try { if (idb) await tx('readwrite', s => s.put(p)); } catch { } }
  const busy = new Map;               // one write at a time per page
  function saveRemote(p) {
    if (!remote) return;
    const b = busy.get(p.id); if (b) { b.next = p; return; }
    const me = { next: null }; busy.set(p.id, me);
    remote.doc(p.id).set(p).catch(() => { }).finally(() => { busy.delete(p.id); if (me.next) saveRemote(me.next); });
  }
  // onPages(list) is called when the account's copy has pages this device lacks or has older
  async function connect(have, onPages) {
    if (!window.claude?.use) return;
    try {
      const [db, user] = await Promise.all([claude.use('db'), claude.use('user')]); if (!db || !user) return;
      const id = await user.id(); if (!id) return;
      const col = db.collection('data/users/' + id), snap = await col.get();
      if (snap.metadata?.fromCache && !snap.docs.length) return;
      remote = col;
      const got = snap.docs.map(d => ({ ...d.data(), id: d.id })), by = new Map(got.map(p => [p.id, p])), mine = have();
      const newer = got.filter(p => !(mine.get(p.id)?.t >= p.t));
      for (const p of newer) saveLocal(p);
      if (newer.length) onPages(newer);
      for (const p of mine.values()) if (!p.sample && !(by.get(p.id)?.t >= p.t)) saveRemote(p);
    } catch { }
  }
  return { local, connect, save(p) { saveLocal(p); saveRemote(p); } };
})();
