{
function pref0(k, d) { try { return JSON.parse(localStorage.getItem('kaku.' + k)) ?? d; } catch { return d; } }
const $ = i => document.getElementById(i), paper = $('paper'), sheet = $('sheet'), cv = $('cv'), cx = cv.getContext('2d');
let romOn = pref0('romaji', true), GAP = romOn ? 60 : 44;
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const pref = { get(k, d) { try { return JSON.parse(localStorage.getItem('kaku.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('kaku.' + k, JSON.stringify(v)); } catch { } } };

/* ---------- pages ---------- */
// page = {id, t, cols, cells:{'row,col':{v, s:[stroke], lock}}, force:{'row,col':'k'|'h'|'t'}, text}. force is the script the writer fixed for a square. A stroke is [[x,y],…] in square units.
let pages = new Map, page = null, past = [], future = [], vno = 1;
const enc = n => { n = Math.round(Math.max(0, Math.min(1, (n + 1) / 3)) * 7743); return ch(n / 88 | 0) + ch(n % 88); }, ch = v => String.fromCharCode(35 + v + (v > 56 ? 1 : 0));
const dec = (s, i) => { const f = c => c - 35 - (c > 91 ? 1 : 0); return (f(s.charCodeAt(i)) * 88 + f(s.charCodeAt(i + 1))) / 7743 * 3 - 1; };
const pack = p => ({ id: p.id, t: p.t, cols: p.cols, text: p.text || '', del: !!p.del, tr: p.tr || {}, force: p.force || {}, ink: Object.fromEntries(Object.entries(p.cells).map(([k, c]) => [k, (c.lock || '') + '|' + c.s.map(s => s.map(q => enc(q[0]) + enc(q[1])).join('')).join(' ')])) });
const unpack = o => ({ id: o.id, t: o.t, cols: o.cols, text: o.text, del: o.del, tr: { ...o.tr }, force: { ...o.force }, cells: Object.fromEntries(Object.entries(o.ink || {}).map(([k, v]) => { const i = v.indexOf('|'); return [k, { v: vno++, lock: v.slice(0, i), s: v.slice(i + 1).split(' ').filter(Boolean).map(t => { const p = []; for (let j = 0; j + 3 < t.length; j += 4) p.push([dec(t, j), dec(t, j + 2)]); return p; }) }]; })) });
const autoCols = () => Math.max(4, Math.min(16, Math.round((paper.clientWidth - 32) / 112 * pref.get('size', 1)) || 8));
const blank = () => ({ id: 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), t: Date.now(), cols: autoCols(), cells: {}, force: {}, tr: {}, text: '' });
const used = p => Object.keys(p.cells).length + Object.keys(p.force).length > 0;
let saveT = 0;
function save(now) { clearTimeout(saveT); const p = page; if (p.sample) return; const go = () => { p.t = Date.now(); pages.set(p.id, p); Store.save(pack(p)); }; if (now) go(); else saveT = setTimeout(go, 700); }
function show(p) { if (page && saveT) { clearTimeout(saveT); saveT = 0; if (!page.sample && used(page)) save(true); } closePop(); page = p; past = []; future = []; focus = 0; pick = null; result = null; for (const k in p.tr) Translate.put(k, p.tr[k]); pref.set('page', p.sample ? '' : p.id); $('hint').hidden = !p.sample; $('ttl').textContent = p.sample ? 'Example' : title(p); paper.scrollTop = 0; layout(); read(); }
const title = p => p.text ? p.text.split('\n')[0].slice(0, 24) : 'New page';
const snap = () => ({ cells: page.cells, force: page.force }), restore = s => { page.cells = s.cells; page.force = s.force; };
function own() { if (page.sample) { const n = { ...page, ...blank(), cols: page.cols, cells: page.cells, force: page.force }; delete n.sample; page = n; $('hint').hidden = true; } } // changing the example makes it your page
function change(cells, force = page.force) { own(); past.push(snap()); if (past.length > 200) past.shift(); future = []; page.cells = cells; page.force = force; after(); }
function after() { closePop(); save(); layout(); read(); }

/* ---------- drawing ---------- */
let cell = 90, X0 = 16, dpr = 1, rows = 1, live = null, col = {};
const rowH = () => cell + GAP, keyRC = k => k.split(',').map(Number);
function layout() {
  const w = paper.clientWidth, h = paper.clientHeight; if (!w || !h || !page) return;
  cell = Math.floor((w - 32) / page.cols); X0 = Math.round((w - cell * page.cols) / 2);
  let last = -1; for (const k in { ...page.cells, ...page.force }) last = Math.max(last, keyRC(k)[0]);
  rows = Math.max(Math.floor((h - 12) / rowH()), last + 3);
  sheet.style.height = Math.max(h, rows * rowH() + 24) + 'px';
  dpr = Math.min(3, devicePixelRatio || 1);
  if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); cv.style.width = w + 'px'; cv.style.height = h + 'px'; }
  for (const n of ['Ink', 'Rule', 'Guide', 'Red', 'Soft', 'Paper']) col[n] = getComputedStyle($('c' + n)).color;
  $('undo').disabled = !past.length; $('redo').disabled = !future.length;
  draw();
}
function ink(s, ox, oy, k) {
  cx.beginPath();
  if (s.length < 3) { cx.moveTo(ox + s[0][0] * k, oy + s[0][1] * k); const e = s[s.length - 1]; cx.lineTo(ox + e[0] * k + .1, oy + e[1] * k); }
  else { cx.moveTo(ox + s[0][0] * k, oy + s[0][1] * k); for (let i = 1; i < s.length - 1; i++) { const a = s[i], b = i === s.length - 2 ? s[i + 1] : [(a[0] + s[i + 1][0]) / 2, (a[1] + s[i + 1][1]) / 2]; cx.quadraticCurveTo(ox + a[0] * k, oy + a[1] * k, ox + b[0] * k, oy + b[1] * k); } }
  cx.stroke();
}
function pen() { cx.strokeStyle = col.Ink; cx.lineWidth = Math.max(2.4, cell * .034); cx.lineCap = cx.lineJoin = 'round'; cx.setLineDash([]); }
function draw() {
  const w = paper.clientWidth, h = paper.clientHeight, top = paper.scrollTop, H = rowH();
  cx.setTransform(dpr, 0, 0, dpr, 0, 0); cx.clearRect(0, 0, w, h);
  const a = Math.max(0, Math.floor((top - 12) / H)), b = Math.min(rows - 1, Math.floor((top + h) / H));
  for (let r = a; r <= b; r++) {
    const y = 8 + r * H - top;
    cx.lineWidth = 1; cx.setLineDash([3, 4]); cx.strokeStyle = col.Guide; cx.beginPath();
    for (let c = 0; c < page.cols; c++) { const x = X0 + c * cell + cell / 2; cx.moveTo(x, y); cx.lineTo(x, y + cell); }
    cx.moveTo(X0, y + cell / 2); cx.lineTo(X0 + page.cols * cell, y + cell / 2); cx.stroke();
    cx.setLineDash([]); cx.strokeStyle = col.Rule; cx.beginPath(); cx.rect(X0 + .5, y + .5, page.cols * cell - 1, cell);
    for (let c = 1; c < page.cols; c++) { cx.moveTo(X0 + c * cell + .5, y); cx.lineTo(X0 + c * cell + .5, y + cell); } cx.stroke();
  }
  for (let r = a; r <= b; r++) for (let c = 0; c < page.cols; c++) { tag(r, c, top); if (page.cells[r + ',' + c]) altTag(r + ',' + c, r, c, top); }
  if (popK || pick) { const [r, c] = keyRC(popK || pick); cx.strokeStyle = col.Red; cx.lineWidth = 3; cx.strokeRect(X0 + c * cell + 1.5, 8 + r * H - top + 1.5, cell - 3, cell - 2); }
  pen();
  for (const k in page.cells) { const [r, c] = keyRC(k); if (r < a - 1 || r > b + 1) continue; for (const s of page.cells[k].s) ink(s, X0 + c * cell, 8 + r * H - top, cell); }
  if (live) ink(live.map(p => [p[0], p[1] - top]), 0, 0, 1);
}

/* ---------- the script switch in each square ---------- */
// Outlined: the reader decides, and shows what it read. Filled red: fixed to 漢 kanji, あ hiragana or ア katakana.
const KIND = { k: ['漢', 'Kanji'], h: ['あ', 'Hiragana'], t: ['ア', 'Katakana'] }, NEXT = { '': 'k', k: 'h', h: 't', t: '' };
const kindOf = c => /[一-鿿々]/.test(c) ? 'k' : /[ぁ-ゖ]/.test(c) ? 'h' : /[ァ-ヺー]/.test(c) ? 't' : '';
const tagSize = () => Math.max(17, Math.min(26, cell * .22));
let seenKind = {};
const tagsFit = () => cell >= 48; // on tiny squares the switch would cover the writing; the panel still has it
function tag(r, c, top) {
  if (!tagsFit()) return;
  const k = r + ',' + c, f = page.force[k], s = tagSize(), x = X0 + (c + 1) * cell - s - 4, y = 8 + r * rowH() + cell - s - 4 - top, g = f ? KIND[f][0] : KIND[seenKind[k]]?.[0] || 'A';
  cx.setLineDash([]); cx.lineWidth = 1; cx.beginPath(); cx.roundRect(x + .5, y + .5, s - 1, s - 1, s * .28);
  if (f) { cx.fillStyle = col.Red; cx.fill(); } else { cx.strokeStyle = col.Rule; cx.stroke(); }
  cx.fillStyle = f ? col.Paper : col.Soft; cx.font = `${f ? 700 : 400} ${Math.round(s * .62)}px "Hiragino Sans","Noto Sans CJK JP","Noto Sans JP",sans-serif`; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText(g, x + s / 2, y + s * .53);
}
// Second button, in squares with writing: opens the look-alikes. Solid red once a character has been picked by hand.
function altTag(k, r, c, top) {
  if (!tagsFit()) return;
  const s = tagSize(), x = X0 + c * cell + 4, y = 8 + r * rowH() + cell - s - 4 - top, on = !!page.cells[k].lock;
  cx.setLineDash([]); cx.lineWidth = 1; cx.beginPath(); cx.roundRect(x + .5, y + .5, s - 1, s - 1, s * .28);
  if (on) { cx.fillStyle = col.Red; cx.fill(); } else { cx.strokeStyle = col.Rule; cx.stroke(); }
  cx.strokeStyle = on ? col.Paper : col.Soft; cx.lineWidth = Math.max(1.6, s * .085); cx.lineCap = cx.lineJoin = 'round'; cx.beginPath(); cx.moveTo(x + s * .3, y + s * .42); cx.lineTo(x + s * .5, y + s * .62); cx.lineTo(x + s * .7, y + s * .42); cx.stroke();
}
function altAt([x, y]) { if (!tagsFit()) return null; const c = Math.floor((x - X0) / cell), r = Math.floor((y - 8) / rowH()), k = r + ',' + c; if (!page.cells[k]) return null; const dx = x - X0 - c * cell, dy = 8 + r * rowH() + cell - y, s = Math.min(tagSize() + 12, cell / 2 - 2); return dx <= s && dy <= s && dy >= -6 ? k : null; }
let popK = null;
function closePop() { if (!popK) return; popK = null; $('pop').hidden = true; draw(); }
function openPop(k) {
  if (popK === k) return closePop();
  const p = result?.find(p => p.keys.includes(k)); if (!p) return;
  const i = p.keys.indexOf(k), now = [...p.text][i], lk = page.cells[k].lock, box = $('pop');
  popK = k;
  box.innerHTML = `<p>Looks like</p>${[...new Set([now, ...p.alts[i]])].slice(0, 12).map(c => `<button lang="ja" data-c="${esc(c)}" aria-pressed="${c === now}">${esc(c)}</button>`).join('')}${lk ? '<button class="auto" data-auto>Go back to automatic</button>' : ''}`;
  box.hidden = false;
  const [r, c] = keyRC(k), w = paper.clientWidth, h = paper.clientHeight, top = 8 + r * rowH() - paper.scrollTop, bw = box.offsetWidth, bh = box.offsetHeight;
  const below = top + cell + 6, y = below + bh <= h - 6 ? below : top - bh - 6 >= 6 ? top - bh - 6 : Math.max(6, h - bh - 6);
  box.style.left = Math.max(8, Math.min(w - bw - 8, X0 + c * cell)) + 'px'; box.style.top = y + 'px';
  draw();
}
$('pop').addEventListener('click', e => { const b = e.target.closest('button'), k = popK; if (!b || !k) return; closePop(); if ('auto' in b.dataset) { active = k; change({ ...page.cells, [k]: { ...page.cells[k], lock: '' } }); read(0); } else lock(b.dataset.c, k); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') closePop(); });
document.addEventListener('pointerdown', e => { if (popK && !paper.contains(e.target) && !$('pop').contains(e.target)) closePop(); });
function tagAt([x, y]) { if (!tagsFit()) return null; const c = Math.floor((x - X0) / cell), r = Math.floor((y - 8) / rowH()); if (c < 0 || c >= page.cols || r < 0 || r >= rows) return null; const dx = X0 + (c + 1) * cell - x, dy = 8 + r * rowH() + cell - y, s = Math.min(tagSize() + 12, cell / 2 - 2); return dx <= s && dy <= s && dy >= -6 ? r + ',' + c : null; }
function setForce(k, f) { const force = { ...page.force }; if (f) force[k] = f; else delete force[k]; const o = page.cells[k], cells = o?.lock && f && kindOf(o.lock) !== f ? { ...page.cells, [k]: { ...o, lock: '' } } : page.cells; if (o) active = k; change(cells, force); }
const cycle = k => setForce(k, NEXT[page.force[k] || '']);

/* ---------- pen, finger, eraser ---------- */
let tool = 'pen', finger = pref.get('finger', true), ptr = null, touches = new Map, scroll = null, lastCell = null, erased = null;
const at = e => { const r = paper.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top + paper.scrollTop]; };
const clampC = c => Math.max(0, Math.min(page.cols - 1, c)), rowOf = y => Math.max(0, Math.min(rows - 1, Math.floor((y - 8 + GAP / 2) / rowH())));
function simplify(p, e) { if (p.length < 3) return p; const a = p[0], b = p[p.length - 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]); let m = 0, k = 0; for (let i = 1; i < p.length - 1; i++) { const d = L > 1e-6 ? Math.abs((b[0] - a[0]) * (a[1] - p[i][1]) - (a[0] - p[i][0]) * (b[1] - a[1])) / L : Math.hypot(p[i][0] - a[0], p[i][1] - a[1]); if (d > m) { m = d; k = i; } } return m <= e ? [a, b] : simplify(p.slice(0, k + 1), e).slice(0, -1).concat(simplify(p.slice(k), e)); }
function endStroke() {
  const p = live; live = null; if (!p) return;
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const [x, y] of p) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  let r = rowOf((y0 + y1) / 2), c = clampC(Math.floor(((x0 + x1) / 2 - X0) / cell));
  if (lastCell && Date.now() - lastCell.t < 1500 && (lastCell.r !== r || lastCell.c !== c)) { // a stroke that spills over the edge still belongs to the character being written
    const lx = X0 + lastCell.c * cell, ly = 8 + lastCell.r * rowH(), n = p.filter(q => q[0] >= lx && q[0] <= lx + cell && q[1] >= ly - GAP / 3 && q[1] <= ly + cell + GAP / 3).length;
    if (n >= p.length * .35) { r = lastCell.r; c = lastCell.c; }
  }
  lastCell = { r, c, t: Date.now() };
  const ox = X0 + c * cell, oy = 8 + r * rowH(), s = simplify(p.map(q => [(q[0] - ox) / cell, (q[1] - oy) / cell]), .004), k = r + ',' + c, old = page.cells[k];
  pick = null; active = k;
  change({ ...page.cells, [k]: { v: vno++, lock: '', s: old ? [...old.s, s] : [s] } });
}
let active = null;
function erase([x, y]) {
  const R = Math.max(10, cell * .11); let next = null;
  for (const k in page.cells) { const [r, c] = keyRC(k), ox = X0 + c * cell, oy = 8 + r * rowH(); if (Math.abs(x - ox - cell / 2) > cell * 1.2 || Math.abs(y - oy - cell / 2) > cell * 1.2) continue;
    const ce = page.cells[k], keep = ce.s.filter(s => { for (let i = 0; i < s.length; i++) { const a = s[i], b = s[i + 1] || a, ax = ox + a[0] * cell, ay = oy + a[1] * cell, dx = (b[0] - a[0]) * cell, dy = (b[1] - a[1]) * cell, u = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1))); if (Math.hypot(ax + dx * u - x, ay + dy * u - y) < R) return false; } return true; });
    if (keep.length < ce.s.length) { next = next || { ...page.cells }; if (keep.length) next[k] = { v: vno++, lock: '', s: keep }; else delete next[k]; } }
  if (next) { if (!erased) { erased = snap(); } page.cells = next; draw(); }
}
paper.addEventListener('pointerdown', e => {
  if (e.button > 0 || !page) return; e.preventDefault();
  document.activeElement?.blur?.();
  if (e.pointerType === 'pen' && finger && !pref.get('penSeen')) { pref.set('penSeen', true); setFinger(false); }
  if (e.pointerType === 'touch') {
    touches.set(e.pointerId, e.clientY);
    if (!finger || touches.size > 1) { if (ptr?.type === 'touch') { ptr = null; live = null; draw(); } if (ptr) return; scroll = { id: e.pointerId, y: e.clientY, from: e.clientY, x: e.clientX, tap: touches.size === 1 }; try { paper.setPointerCapture(e.pointerId); } catch { } return; }
  }
  if (ptr) return;
  const pt = at(e); scroll = null; ptr = { id: e.pointerId, type: e.pointerType, t: Date.now(), from: pt, far: 0, ...(lastCell && Date.now() - lastCell.t < 600 ? {} : { tag: tagAt(pt), alt: altAt(pt) }), shut: !!popK }; // a dot right after a stroke is ink, not a tap try { paper.setPointerCapture(e.pointerId); } catch { }
  clearTimeout(readT);
  if (tool === 'era' || e.buttons === 32) { ptr.era = true; erase(at(e)); } else { live = [at(e)]; pen(); }
});
paper.addEventListener('pointermove', e => {
  if (scroll && e.pointerId === scroll.id) { const d = e.clientY - scroll.y; if (Math.abs(e.clientY - scroll.from) > 8) scroll.tap = false; if (!scroll.tap) paper.scrollTop -= d; scroll.y = e.clientY; return; }
  if (!ptr || e.pointerId !== ptr.id) return;
  const ev = e.getCoalescedEvents?.() || []; for (const q of ev.length ? ev : [e]) { const p = at(q); ptr.far = Math.max(ptr.far, Math.hypot(p[0] - ptr.from[0], p[1] - ptr.from[1]));
    if (ptr.era) { erase(p); continue; }
    const l = live[live.length - 1]; if (Math.hypot(p[0] - l[0], p[1] - l[1]) < .8) continue;
    live.push(p); const t = paper.scrollTop; cx.beginPath(); cx.moveTo(l[0], l[1] - t); cx.lineTo(p[0], p[1] - t); cx.stroke(); }
});
function up(e) {
  touches.delete(e.pointerId);
  if (scroll && e.pointerId === scroll.id) { const s = scroll; scroll = null; if (s.tap && !finger && e.type === 'pointerup') { const q = at(e), al = altAt(q), g = tagAt(q); if (al) { openPop(al); return; } if (popK) { closePop(); if (!g) return; } if (g) { cycle(g); return; } const [x, y] = at(e), k = rowOf(y) + ',' + clampC(Math.floor((x - X0) / cell)); if (page.cells[k]) choose(k); } return; }
  if (!ptr || e.pointerId !== ptr.id) return;
  const era = ptr.era, tap = ptr.far < 6 && Date.now() - ptr.t < 500 && e.type === 'pointerup' && !erased, { tag: tg, alt: al, shut } = ptr; ptr = null;
  if (tap && (tg || al || shut)) { live = null; if (al) openPop(al); else { closePop(); if (tg) cycle(tg); } draw(); if (!tg) read(0); return; } // a tap outside the open tray only closes it
  if (shut) closePop();
  if (e.type === 'pointercancel' && !era) { live = null; draw(); read(); return; }
  if (era) { if (erased) { own(); past.push(erased); erased = null; future = []; pick = null; after(); } else read(); } else endStroke();
}
paper.addEventListener('pointerup', up); paper.addEventListener('pointercancel', up);
for (const t of ['touchstart', 'touchmove']) paper.addEventListener(t, e => e.preventDefault(), { passive: false }); // stops Safari zoom, selection and Pencil scrolling
for (const t of ['gesturestart', 'dblclick']) document.addEventListener(t, e => e.preventDefault());
paper.addEventListener('contextmenu', e => e.preventDefault());
paper.addEventListener('scroll', () => { closePop(); draw(); });

/* ---------- reading the ink ---------- */
let worker = null, up2 = false, readT = 0, job = 0, sent = new Set, result = null, paras = [], focus = 0, pick = null, waiting = false, again = false;
// A run of filled squares is one phrase. It carries on to the next row only when the row is full to its edge.
function runs() {
  const out = []; let cur = null;
  const ks = Object.keys(page.cells).map(k => [...keyRC(k), k]).sort((a, b) => a[0] - b[0] || a[1] - b[1]); let p = null;
  for (const [r, c, k] of ks) { const next = p && (r === p[0] && c === p[1] + 1 || r === p[0] + 1 && c === 0 && p[1] === page.cols - 1); if (next) cur.push(k); else out.push(cur = [k]); p = [r, c]; }
  return out;
}
function read(wait = 260) {
  clearTimeout(readT);
  readT = setTimeout(() => {
    if (!up2 || ptr) return; if (waiting) { again = true; return; }
    paras = runs();
    waiting = true;
    worker.postMessage({ job: ++job, paras: paras.map(p => p.map(k => { const c = page.cells[k], s = sent.has(c.v) ? undefined : c.s; sent.add(c.v); return { v: c.v, s, lock: c.lock, only: page.force[k] }; })) });
    worker.ctx = { id: page.id, paras };
  }, wait);
}
function got({ data: m }) {
  if (m.type === 'ready') { up2 = true; $('load').hidden = true; read(0); return; }
  waiting = false; if (again) { again = false; read(0); }
  const ctx = worker.ctx; if (ctx.id !== page.id) return;
  result = whole(m.paras.map((p, i) => ({ ...p, keys: ctx.paras[i] })));
  if (active) { const i = result.findIndex(p => p.keys.includes(active)); if (i >= 0) focus = i; } focus = Math.max(0, Math.min(focus, result.length - 1));
  seenKind = {}; for (const p of result) [...p.text].forEach((c, i) => seenKind[p.keys[i]] = kindOf(c)); draw();
  if (!page.sample) { const t = result.map(p => p.text).join('\n'); if (t !== page.text) { page.text = t; $('ttl').textContent = title(page); if (used(page)) save(); } }
  notes(); panel(); sentences();
  if (shown !== focus) { shown = focus; $('out').querySelector('.on')?.scrollIntoView({ block: 'nearest' }); }
}
let shown = 0;
// "to go" + "want to" -> "want to go"; "to eat" + "polite, past" -> "to eat (past)"
function meaning(w) {
  const f = (w.form || '').replace(/^polite, |, polite$|^polite$|^stem$|^-te form$|^adverb: -ly$/g, ''); if (!f) return w.gloss;
  const v = w.gloss.split(';')[0], m = f.match(/^(want to|don’t want to|wanted to|didn’t want to|let’s|must|can|please don’t|don’t have to|easy to|hard to|please|may|must not)$/);
  return m && v.startsWith('to ') ? f + ' ' + v.slice(3) : `${v} (${f})`;
}
// A sentence often runs on past a gap or a line end. Join the pieces when the first one clearly isn't finished
// (ends in は, を, と, a -te form…) or the next one opens with a particle.
const LINK = new Set('は が を に で と の も へ や から まで より には では とは のは だけ お ご'.split(' ')), OPEN = new Set('は が を に で と の も へ から まで より には では です でした ですか でしょう'.split(' '));
function whole(list) {
  const out = [];
  for (const p of list) {
    const q = out[out.length - 1];
    if (q && p.words.length) {
      const [r0] = keyRC(q.keys[q.keys.length - 1]), [r1] = keyRC(p.keys[0]), a = q.words[q.words.length - 1], b = p.words[0];
      if (r1 - r0 <= 1 && a && a.type !== 'punct' && (LINK.has(a.surf) || /^(-te form|stem|while|if|if \/ when|and|adverb: -ly)$/.test(a.form) || OPEN.has(b.surf))) {
        const n = q.keys.length; out[out.length - 1] = { text: q.text + p.text, keys: [...q.keys, ...p.keys], alts: [...q.alts, ...p.alts], words: [...q.words, ...p.words.map(w => ({ ...w, i: w.i + n }))] }; continue;
      }
    }
    out.push(p);
  }
  return out;
}
const multi = p => p.words.filter(w => w.type !== 'punct').length > 1; // one word needs no sentence translation
function sentence(p) { // the block above the word-by-word breakdown
  if (!multi(p)) return '';
  const en = Translate.get(p.text); if (en) return `<p class="en">${esc(en)}</p>`;
  if (!sentOn && sentOK) return `<button class="ask" data-sent>Translate the whole sentence<small>Sends the recognised text to ${Translate.service} as you write</small></button>`;
  return `<p class="en wait">${sentOK && !sentBad ? 'Translating…' : ''}<small>${esc(rough(p))}</small></p>`; // rough word order until the sentence arrives, or while offline
}
function rough(p) { return p.words.filter(w => w.type === 'word' || w.type === 'char' || w.type === 'num').map(meaning).filter(Boolean).map(g => g.split(';')[0]).join(' · '); }
function keep(p) { // save this phrase, and practise the saved ones
  const n = Phrases.count(), d = Phrases.due(), can = p.words.some(w => w.type === 'word' || w.type === 'char' || w.type === 'particle' && w.surf.length > 3), sv = Phrases.has(p.text);
  return can || n ? `<div class="keep">${can ? sv ? '<button data-cards="list" class="kept">Saved</button>' : '<button data-save>Save phrase</button>' : ''}${n ? `<button data-cards="">Flashcards${d ? `<small>${d} ready</small>` : ''}</button>` : ''}</div>` : '';
}
async function savePhrase() {
  const p = result?.[focus]; if (!p) return; const en = multi(p) ? Translate.get(p.text) : p.words.filter(w => w.type !== 'punct').map(w => w.gloss)[0];
  const ok = await Phrases.add({ jp: p.text, kana: p.words.map(w => w.read || w.surf).join(''), rom: p.words.map(w => w.rom).filter(Boolean).join(' '), en: en || rough(p) || p.text, rough: !en });
  if (!ok) say('This browser isn’t letting Kaku save. The phrase will be lost when you close it.');
}
function notes() {
  if (!result) { $('notes').innerHTML = ''; return; }
  const H = rowH(); let h = '';
  for (const p of result) { const wd = p.words.filter(w => w.type !== 'punct');
    wd.forEach((w, j) => { const [r, c] = keyRC(p.keys[w.i]); let n = 1; while (n < w.n && keyRC(p.keys[w.i + n])[0] === r) n++;
      if (w.type === 'num' || !w.gloss && !w.read && !(romOn && w.rom)) return;
      let room = n; for (let q = c + n; q < page.cols && !page.cells[r + ',' + q]; q++) room++; // long meanings may run into empty squares
      h += `<div class="a${w.type === 'particle' ? ' p' : ''}" style="left:${X0 + c * cell + 3}px;top:${8 + r * H + cell + 3}px;width:${n * cell - 6}px${room > n ? ';overflow:visible' : ''}">${w.type === 'particle' ? '' : `<b lang="ja" style="${room > n ? 'overflow:visible' : ''}">${esc(w.read || ' ')}</b>`}${romOn ? `<i style="${room > n ? 'overflow:visible' : ''}">${esc(w.rom || ' ')}</i>` : ''}${room > n ? `<span style="display:block;width:${room * cell - 10}px;overflow:hidden;text-overflow:ellipsis">${esc(meaning(w))}</span>` : esc(meaning(w))}</div>`; }); }
  $('notes').innerHTML = h;
}
function panel() {
  const none = !result || !result.length; $('empty').hidden = !(none && up2);
  $('out').innerHTML = none ? '' : result.map((p, i) => {
    const on = i === focus, en = multi(p) && Translate.get(p.text), box = on && pick && p.keys.includes(pick) ? p.keys.indexOf(pick) : -1;
    if (!on) return `<section><button class="jp" lang="ja" data-f="${i}">${esc(p.text)}</button>${en ? `<p class="en">${esc(en)}</p>` : ''}</section>`;
    let h = `<section class="on"><div class="jp" lang="ja">${[...p.text].map((c, j) => `<button data-k="${p.keys[j]}" aria-expanded="${j === box}" aria-label="${esc(c)}, change">${esc(c)}</button>`).join('')}</div>`;
    if (romOn) h += `<p class="ro">${esc(p.words.map(w => w.rom).filter(Boolean).join(' '))}</p>`;
    h += sentence(p) + keep(p);
    if (box >= 0) h += `<div class="alts"><p>Read this square as</p><div class="kinds">${[['', 'Auto'], ...Object.entries(KIND).map(([a, b]) => [a, b[1]])].map(([a, b]) => `<button data-s="${a}" aria-pressed="${(page.force[pick] || '') === a}">${b}</button>`).join('')}</div><p>Or pick the right character</p>${[...new Set([[...p.text][box], ...p.alts[box]])].slice(0, 10).map(c => `<button lang="ja" data-a="${esc(c)}" aria-pressed="${c === [...p.text][box]}">${esc(c)}</button>`).join('')}<input id="typed" lang="ja" aria-label="Type the character" placeholder="Type it" autocomplete="off"><button class="txt" data-x>Clear square</button></div>`;
    h += '<dl>' + p.words.filter(w => w.type !== 'punct' && w.type !== 'num' && (w.gloss || w.read)).map(w => {
      const more = [w.base && `from ${w.base}`, w.form].filter(Boolean).join(' · ');
      return `<div class="${w.type === 'particle' ? 'part' : ''}"><dt lang="ja">${esc(w.surf)}${w.read ? `<small>${esc(w.read)}</small>` : ''}${romOn && w.rom ? `<small class="r" lang="ja-Latn">${esc(w.rom)}</small>` : ''}</dt><dd>${esc(w.senses[0] || w.gloss)}${more ? `<small>${esc(more)}</small>` : ''}${w.senses[1] ? `<small>${w.senses.slice(1).map(esc).join('<br>')}</small>` : ''}${w.also.length ? `<small>or ${w.also.map(a => `${esc(a[0])} ${esc(a[1])}`).join(', ')}</small>` : ''}</dd></div>`; }).join('') + '</dl></section>';
    return h;
  }).join('');
  sentUI();
}
function choose(k) { pick = pick === k ? null : k; active = null; const i = result?.findIndex(p => p.keys.includes(k)); if (i >= 0) focus = i; panel(); draw(); }
function lock(c, k = pick) { const o = page.cells[k]; if (o && c) { pick = null; active = k; const f = { ...page.force }; if (f[k] && kindOf(c) !== f[k]) delete f[k]; change({ ...page.cells, [k]: { ...o, lock: c } }, f); read(0); } }
$('out').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if ('sent' in b.dataset) { $('sent').click(); return; }
  if ('save' in b.dataset) { savePhrase(); return; }
  if ('cards' in b.dataset) { Phrases.open(b.dataset.cards); return; }
  if (b.dataset.f) { focus = +b.dataset.f; active = pick = null; panel(); const [r] = keyRC(result[focus].keys[0]); paper.scrollTo({ top: Math.max(0, r * rowH() - 8) }); draw(); }
  else if ('s' in b.dataset) { const k = pick; setForce(k, b.dataset.s); pick = k; draw(); }
  else if (b.dataset.k) choose(b.dataset.k); else if (b.dataset.a) lock(b.dataset.a);
  else if ('x' in b.dataset) { const n = { ...page.cells }; delete n[pick]; const f = { ...page.force }; delete f[pick]; pick = null; change(n, f); }
});
$('out').addEventListener('keydown', e => { if (e.target.id === 'typed' && e.key === 'Enter' && !e.isComposing) lock([...e.target.value.trim()][0]); });
$('out').addEventListener('change', e => { if (e.target.id === 'typed') lock([...e.target.value.trim()][0]); });

/* ---------- whole sentences ---------- */
let sentOn = pref.get('sent', true), sentOK = false, sentBad = false, sentT = 0, sentBusy = false;
Translate.ready.then(ok => { sentOK = ok; sentUI(); sentences(); });
function say(t) { $('msg').hidden = !t; $('msg').textContent = t || ''; }
function sentUI() { const b = $('sent'); b.hidden = !sentOK || !sentOn || !up2 || !result?.length; b.innerHTML = `Turn off sentence translation<small>Recognised text goes to ${Translate.service} for this</small>`; }
function sentences(wait = Translate.wait) {
  clearTimeout(sentT); if (!sentOn || !sentOK || !result?.length) return;
  const l = [...new Set([...result.filter(multi).map(p => p.text), ...Phrases.missing()])].filter(t => Translate.get(t) === undefined);
  const keep = {}; for (const p of result) { const v = Translate.get(p.text); if (v) keep[p.text] = v; } if (JSON.stringify(keep) !== JSON.stringify(page.tr)) { page.tr = keep; if (Object.keys(page.cells).length && Object.keys(keep).length) save(); }
  if (!l.length) return;
  sentT = setTimeout(async () => {
    if (sentBusy || ptr) { sentences(500); return; } sentBusy = true;
    try { await Translate.run(l); say(''); sentBusy = sentBad = false; Phrases.fill(); panel(); sentences(0); }
    catch (e) { sentBusy = false; sentBad = true; if (e.code === 'not_granted') { sentOn = false; pref.set('sent', false); say('Sentence translation needs your permission. Words still work.'); panel(); } else { say(navigator.onLine === false ? 'Offline: sentences will be translated when you’re back online.' : e.code === 'rate_limited' ? 'The translation limit was reached for now. The words below still work.' : 'Couldn’t reach the translator. Trying again shortly.'); panel(); sentences(e.code === 'rate_limited' ? Translate.pause + 1000 : 9000); } }
  }, wait);
}
$('sent').onclick = () => { sentOn = !sentOn; pref.set('sent', sentOn); say(''); clearTimeout(sentT); panel(); sentences(0); };
addEventListener('online', () => sentences(0));

/* ---------- controls ---------- */
function setTool(t) { tool = t; $('pen').ariaPressed = t === 'pen'; $('era').ariaPressed = t === 'era'; }
$('pen').onclick = () => setTool('pen'); $('era').onclick = () => setTool(tool === 'era' ? 'pen' : 'era');
$('cards').onclick = () => Phrases.open();
$('undo').onclick = () => { if (past.length) { future.push(snap()); restore(past.pop()); pick = null; lastCell = null; after(); } };
$('redo').onclick = () => { if (future.length) { past.push(snap()); restore(future.pop()); pick = null; after(); } };
addEventListener('keydown', e => { if (e.target.matches('input')) return; if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); $(e.shiftKey ? 'redo' : 'undo').click(); } });
$('new').onclick = $('start').onclick = () => { if (page && !page.sample && !used(page)) return; setTool('pen'); show(blank()); };
function setFinger(v) { finger = v; pref.set('finger', v); $('finger').checked = v; }
$('finger').checked = finger; $('finger').onchange = e => setFinger(e.target.checked);
$('roma').checked = romOn; $('roma').onchange = e => { romOn = e.target.checked; pref.set('romaji', romOn); GAP = romOn ? 60 : 44; layout(); notes(); panel(); };
$('more').onclick = () => { const s = pref.get('size', 1); for (const b of $('size').children) b.ariaPressed = +b.dataset.n === s; $('dMore').showModal(); offline(); };
async function offline() { // is the whole app saved on this device, and which version?
  if (window.claude?.use) return; let v = ''; try { if (navigator.serviceWorker?.controller) v = (await caches.keys()).filter(k => /^kaku-\d+$/.test(k)).map(k => +k.slice(5)).sort((a, b) => b - a)[0]; } catch { }
  $('off').hidden = false; $('off').textContent = v ? `Saved for offline use, version ${v}.` : 'Not saved for offline use yet. Stay online for a moment, then reopen.';
}
$('size').onclick = e => { const n = +e.target.dataset.n; if (!n) return; pref.set('size', n); for (const b of $('size').children) b.ariaPressed = b === e.target; recol(autoCols()); };
function recol(n) { // keep the writing, flow it into the new number of columns
  if (n === page.cols) return; own(); const out = {}, force = {}; let r = 0, lastRow = null, c = 0;
  for (const p of runs()) { const [r0, c0] = keyRC(p[0]); if (lastRow !== null) { if (r0 === lastRow.r) c += c0 - lastRow.c - 1; else { r += Math.max(1, r0 - lastRow.r); c = c0; } } else { r = r0; c = c0; } if (c >= n) { c = 0; if (lastRow && r0 === lastRow.r) r++; }
    for (const k of p) { if (c >= n) { c = 0; r++; } if (page.force[k]) force[r + ',' + c] = page.force[k]; out[r + ',' + c++] = page.cells[k]; } const [a, b] = keyRC(p[p.length - 1]); lastRow = { r: a, c: b }; }
  for (const k in page.force) if (!page.cells[k] && !out[k] && keyRC(k)[1] < n) force[k] = page.force[k];
  page.cols = n; page.cells = out; page.force = force; past = []; future = []; pick = active = null; after();
}
$('copy').onclick = async e => { const t = (result || []).map(p => p.text + (Translate.get(p.text) ? '\n' + Translate.get(p.text) : '\n' + p.words.filter(w => w.type === 'word' || w.type === 'char').map(w => `${w.surf}${w.read || romOn && w.rom ? ' (' + [w.read, romOn && w.rom].filter(Boolean).join(', ') + ')' : ''}: ${w.gloss}`).join('\n'))).join('\n\n'); try { await navigator.clipboard.writeText(t); e.target.textContent = 'Copied'; } catch { e.target.textContent = 'Copying isn’t allowed here'; } setTimeout(() => e.target.textContent = 'Copy text and translation', 1800); };
$('clear').onclick = () => { $('dMore').close(); if (page.sample) return $('new').click(); if (used(page)) change({}, {}); };
function list() {
  const l = [...pages.values()].filter(p => !p.del).sort((a, b) => b.t - a.t);
  $('list').innerHTML = l.length ? l.map(p => `<div class="li"><button data-o="${esc(p.id)}"><b lang="ja">${esc(title(p))}</b><small>${esc(new Date(p.t).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }))}${p === page ? ', open now' : ''}</small></button><button class="del" data-d="${esc(p.id)}">Delete</button></div>`).join('') : '<p class="hint">Pages you write are saved here.</p>';
}
$('pages').onclick = () => { if (saveT && used(page)) save(true); list(); $('dPages').showModal(); };
$('list').onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.o) { $('dPages').close(); show(pages.get(b.dataset.o)); } else if (b.textContent === 'Delete') b.textContent = 'Really delete?'; else { const p = pages.get(b.dataset.d); clearTimeout(saveT); saveT = 0; const d = { ...p, cells: {}, force: {}, text: '', tr: {}, del: true, t: Date.now() }; pages.set(p.id, d); Store.save(pack(d)); if (page.id === p.id) { page = null; show(blank()); } list(); } };
for (const d of document.querySelectorAll('dialog')) d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-close]')) d.close(); });
new ResizeObserver(() => { closePop(); layout(); notes(); }).observe(paper);
matchMedia('(prefers-color-scheme:dark)').addEventListener('change', layout); new MutationObserver(layout).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
document.addEventListener('visibilitychange', () => { if (document.hidden && page && saveT && used(page)) save(true); });

/* ---------- start ---------- */
const SIZE = { 'data/strokes.json': 535087, 'data/kanji.json': 385831, 'data/words.json': 7406353, 'data/splits.json': 4246 }, total = Object.values(SIZE).reduce((a, b) => a + b), seen = {};
async function grab(f) { const r = await fetch(f); if (!r.ok) throw new Error(f); const rd = r.body.getReader(), parts = []; let n = 0; for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); seen[f] = n += value.length; $('prog').value = Math.min(.98, Object.values(seen).reduce((a, b) => a + b) / total); } return new Blob(parts).text(); }
const code = async f => (await fetch(f)).text();
function example(strokes) { // drawn from the stroke templates, one square per character
  const by = new Map(strokes.map(s => [s[0], s.slice(1)])), cols = autoCols(), cells = {}, u = c => { const v = c.charCodeAt(0) - 35; return (v > 57 ? v - 1 : v) / 88; };
  let r = 0; for (const line of ['今日は友達と', '寿司を食べたい']) { let c = 0; for (const h of line) { if (c >= cols) { c = 0; r++; } cells[r + ',' + c++] = { v: vno++, lock: '', s: by.get(h).split(' ').map(q => { const p = []; for (let i = 0; i < q.length; i += 2) p.push([.1 + u(q[i]) * .8, .1 + u(q[i + 1]) * .8]); return p; }) }; } r += 1; }
  return { id: 'example', sample: true, t: 0, cols, cells, force: {}, tr: { '今日は友達と寿司を食べたい': 'Today I want to eat sushi with a friend', '今日は友達と': 'Today, with a friend', '寿司を食べたい': 'I want to eat sushi' }, text: '' };
}
Phrases.start(() => { const d = Phrases.due(); $('cn').hidden = !d; $('cn').textContent = d > 99 ? '99+' : d; $('cards').ariaLabel = d ? `Flashcards, ${d} ready` : 'Flashcards'; if (result) panel(); });
(async () => {
  for (const o of await Store.local()) pages.set(o.id, unpack(o));
  const last = pages.get(pref.get('page', '')), any = [...pages.values()].filter(p => !p.del).sort((a, b) => b.t - a.t)[0];
  if (last && !last.del) show(last); else if (any) show(any); else page = { ...blank(), sample: true }, layout();
  Store.connect(() => new Map([...pages].map(([k, p]) => [k, pack(p)])), l => { for (const o of l) { const p = unpack(o); pages.set(p.id, p); if (page?.id === p.id && !p.del && !ptr) show(p); } if (page?.sample) { const p = [...pages.values()].filter(p => !p.del).sort((a, b) => b.t - a.t)[0]; if (p) show(p); } });
  try {
    const [st, kj, wd, sp, a, b, c, d] = await Promise.all(['data/strokes.json', 'data/kanji.json', 'data/words.json', 'data/splits.json'].map(grab).concat(['recog.js', 'engine.js', 'reader.js', 'worker.js'].map(code)));
    if (page.sample && !Object.keys(page.cells).length) show(example(JSON.parse(st)));
    worker = new Worker(URL.createObjectURL(new Blob([a, b, c, d].map(x => x + '\n;\n'), { type: 'text/javascript' })));
    worker.onmessage = got; worker.onerror = () => { $('load').hidden = false; $('load').textContent = 'The reader stopped. Reload the page to restart it; your writing is saved.'; };
    worker.postMessage({ type: 'load', strokes: st, kanji: kj, words: wd, splits: sp });
  } catch { $('load').textContent = 'The dictionary didn’t load. Check your connection and reload the page; your writing is saved.'; }
  if (!window.claude?.use) {
    navigator.storage?.persist?.().catch(() => { });
    if ('serviceWorker' in navigator) { const had = navigator.serviceWorker.controller; const reg = () => navigator.serviceWorker.register('sw.js').then(r => r.update()).catch(() => { }); reg(); setTimeout(reg, 660000); // again once a fresh update has reached every server
      navigator.serviceWorker.addEventListener('controllerchange', () => { if (had && !past.length && !ptr) location.reload(); }); } // show an update at once unless writing has begun
    $('install').hidden = matchMedia('(display-mode:standalone)').matches || navigator.standalone === true;
  }
})();
}
