// Saved phrases, flip cards and the matching game.
// phrase = {id, jp, kana, rom, en, rough, at, t, box, due, ok, miss, del}. box is how well it is known: 0 new … 5 well known.
const Phrases = (() => {
  const $ = i => document.getElementById(i), esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const DAY = 864e5, GAPS = [0, 1, 3, 7, 14, 30], all = new Map; let changed = () => { }, tab = 'list', front = 'jp', run = null;
  try { front = localStorage.getItem('kaku.front') || 'jp'; } catch { }
  const idOf = s => { let a = 0xdeadbeef, b = 0x41c6ce57; for (const ch of s) { const c = ch.codePointAt(0); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); } a = Math.imul(a ^ a >>> 16, 2246822507) ^ Math.imul(b ^ b >>> 13, 3266489909); b = Math.imul(b ^ b >>> 16, 2246822507) ^ Math.imul(a ^ a >>> 13, 3266489909); return 'f' + (b >>> 0).toString(16).padStart(8, '0') + (a >>> 0).toString(16).padStart(8, '0'); };
  const live = () => [...all.values()].filter(p => !p.del), due = () => live().filter(p => p.due <= Date.now());
  const has = jp => { const p = all.get(idOf(jp)); return !!p && !p.del; };
  const put = async p => { p.t = Math.max(Date.now(), (p.t || 0) + 1); all.set(p.id, p); return PhraseStore.save({ ...p }); };
  async function add(r) { const id = idOf(r.jp), now = Date.now(), old = all.get(id); const ok = await put({ box: 0, ok: 0, miss: 0, at: now, ...(old && !old.del ? old : {}), ...r, id, due: now, del: false }); changed(); return ok; }
  // A phrase saved before its translation arrived gets the real one as soon as there is one.
  function fill() { let n = 0; for (const p of live()) if (p.rough) { const en = Translate.get(p.jp); if (en) { put({ ...p, en, rough: false }); n++; } } if (n && $('dCards').open && tab === 'list') draw(); }
  const missing = () => live().filter(p => p.rough).map(p => p.jp);
  async function start(cb) { changed = cb; for (const p of await PhraseStore.local()) all.set(p.id, p); changed(); PhraseStore.connect(() => new Map([...all].map(([k, p]) => [k, { ...p }])), l => { for (const p of l) all.set(p.id, p); changed(); if ($('dCards').open && tab === 'list') draw(); }); }

  // Right on a due card: longer until it returns. Wrong: back to the start.
  function grade(p, good) { const q = { ...p, ok: p.ok + (good ? 1 : 0), miss: p.miss + (good ? 0 : 1) }; if (!good) { q.box = 0; q.due = Date.now(); } else if (p.due <= Date.now()) { q.box = Math.min(5, p.box + 1); q.due = Date.now() + GAPS[q.box] * DAY; } put(q); }
  const mix = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const deck = n => { const d = mix(due()); return [...d, ...mix(live().filter(p => !d.includes(p)))].slice(0, n); };

  const when = p => p.due <= Date.now() ? 'Ready to practise' : `Next in ${Math.max(1, Math.ceil((p.due - Date.now()) / DAY))} day${Math.ceil((p.due - Date.now()) / DAY) > 1 ? 's' : ''}`;
  const V = {
    list() {
      const l = live().sort((a, b) => b.at - a.at);
      return l.length ? `<p class="note">${l.length} saved, ${due().length} ready to practise</p><ul>${l.map(p => `<li data-id="${p.id}"><div class="pj" lang="ja">${esc(p.jp)}</div><div class="pr">${esc(p.rom)}</div><div class="pe">${esc(p.en)}${p.rough ? ' <span>(rough, translation to come)</span>' : ''}</div><div class="pf"><span>${when(p)}</span><button data-edit>Edit meaning</button><button data-del>Delete</button></div></li>`).join('')}</ul>`
        : '<div class="mid"><p class="big">No phrases yet</p><p>Write something, then tap Save phrase under its translation.</p></div>';
    },
    cards() {
      if (!live().length) return V.list();
      if (!run || run.kind !== 'cards') { const d = due(), q = d.length ? mix(d).slice(0, 20) : deck(20); run = { kind: 'cards', q: q.map(p => p.id), n: q.length, done: 0, first: 0, seen: new Set, back: false }; }
      if (!run.q.length) return `<div class="mid"><p class="big">${run.first} of ${run.n} right first time</p><p>${due().length ? `${due().length} still ready to practise.` : 'Nothing else is due. The ones you know come back later.'}</p><button class="go" data-again>Go again</button></div>`;
      const p = all.get(run.q[0]), jp = `<div class="fj" lang="ja" style="font-size:clamp(26px,${Math.max(5, 62 / Math.max(6, [...p.jp].length)).toFixed(1)}vw,60px)">${esc(p.jp)}</div>`, en = `<div class="fe">${esc(p.en)}</div>`, rd = `<div class="fr"><span lang="ja">${p.kana !== p.jp ? esc(p.kana) + '<br>' : ''}</span>${esc(p.rom)}</div>`;
      return `<div class="bar"><span>${run.done + 1 > run.n ? run.n : run.done + 1} of ${run.n}</span><div class="seg2"><button data-front="jp" aria-pressed="${front === 'jp'}">Japanese first</button><button data-front="en" aria-pressed="${front === 'en'}">English first</button></div></div>
<button class="card${run.back ? ' back' : ''}" data-flip aria-label="${run.back ? 'Card, answer shown' : 'Card, tap to see the answer'}">${front === 'jp' ? jp + (run.back ? rd + en : '') : en + (run.back ? jp + rd : '')}${run.back ? '' : '<small>Tap to see the answer</small>'}</button>
<div class="two">${run.back ? '<button data-grade="0">Again</button><button class="go" data-grade="1">Got it</button>' : '<button class="go wide2" data-flip>Show answer</button>'}</div>`;
    },
    match() {
      if (live().length < 2) return `<div class="mid"><p class="big">Save ${live().length ? 'one more phrase' : 'two phrases'} to play</p><p>Matching needs at least two.</p></div>`;
      if (!run || run.kind !== 'match') { const seen = new Set, q = deck(99).filter(p => !seen.has(p.en) && seen.add(p.en)).slice(0, 5); run = { kind: 'match', l: q.map(p => p.id), r: mix(q).map(p => p.id), hit: new Set, bad: new Set, pick: null, tries: 0, wrong: null }; run.l = mix(run.l); }
      const g = run, end = g.hit.size === g.l.length, tile = (id, side) => { const p = all.get(id), on = g.pick?.side === side && g.pick.id === id, no = g.wrong?.[side] === id; return `<button data-tile="${side}" data-id="${id}" ${side === 'l' ? 'lang="ja"' : ''} class="${g.hit.has(id) ? 'hit' : no ? 'no' : ''}" aria-pressed="${on}" ${g.hit.has(id) ? 'disabled' : ''}>${esc(side === 'l' ? p.jp : p.en)}</button>`; };
      return `<div class="bar"><span>${end ? (g.tries ? `All matched, ${g.tries} wrong ${g.tries > 1 ? 'tries' : 'try'}` : 'All matched, no mistakes') : 'Tap a phrase, then its meaning'}</span>${end ? '<button class="go" data-again>Next set</button>' : `<span>${g.hit.size} of ${g.l.length}</span>`}</div><div class="board">${g.l.map((id, i) => tile(id, 'l') + tile(g.r[i], 'r')).join('')}</div>`;
    }
  };
  function draw() { for (const b of $('cTabs').children) b.ariaPressed = b.dataset.t === tab; $('cBody').innerHTML = V[tab](); }
  function open(t) { tab = t || (live().length ? due().length ? 'cards' : 'list' : 'list'); run = null; draw(); if (!$('dCards').open) $('dCards').showModal(); }

  function init() {
    $('cTabs').onclick = e => { const t = e.target.dataset.t; if (t) { tab = t; run = null; draw(); $('cBody').scrollTop = 0; } };
    $('dCards').addEventListener('close', () => { run = null; changed(); });
    $('cBody').addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return; const d = b.dataset, li = b.closest('li'), p = li && all.get(li.dataset.id);
      if ('again' in d) { run = null; draw(); }
      else if (d.front) { front = d.front; run.back = false; try { localStorage.setItem('kaku.front', front); } catch { } draw(); }
      else if ('flip' in d) { run.back = !run.back; draw(); $('cBody').querySelector('.two .go')?.focus({ preventScroll: true }); }
      else if (d.grade) { const id = run.q.shift(), good = d.grade === '1'; if (!run.seen.has(id)) { run.seen.add(id); if (good) run.first++; } grade(all.get(id), good); if (good) run.done++; else run.q.splice(Math.min(3, run.q.length), 0, id); run.back = false; draw(); }
      else if (d.tile) {
        const g = run; clearTimeout(g.w); g.wrong = null;
        if (!g.pick || g.pick.side === d.tile) g.pick = g.pick?.id === d.id && g.pick.side === d.tile ? null : { side: d.tile, id: d.id };
        else {
          const a = g.pick.id, l = d.tile === 'l' ? d.id : a, r = d.tile === 'r' ? d.id : a; g.pick = null;
          if (l === r) { g.hit.add(l); grade(all.get(l), !g.bad.has(l)); }
          else { g.tries++; g.bad.add(l); g.wrong = { l, r }; g.w = setTimeout(() => { if (run === g) { g.wrong = null; draw(); } }, 900); }
        } draw();
      }
      else if ('del' in d) { if (b.textContent === 'Delete') { b.textContent = 'Really delete?'; return; } put({ ...p, del: true }); changed(); draw(); }
      else if ('edit' in d) { li.querySelector('.pe').innerHTML = `<form><input id="edEn" aria-label="Meaning" value="${esc(p.en)}" autocomplete="off"><button>Save</button></form>`; li.querySelector('input').focus(); }
    });
    $('cBody').addEventListener('submit', e => { e.preventDefault(); const p = all.get(e.target.closest('li').dataset.id), v = e.target.querySelector('input').value.trim(); if (v) put({ ...p, en: v, rough: false }); draw(); });
  }
  init();
  return { start, add, has, open, fill, missing, count: () => live().length, due: () => due().length };
})();
