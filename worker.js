// Runs recognition and dictionary work off the main thread so the pen never stutters.
let ink = new Map(), shapes = new Map();
onmessage = ({ data: m }) => {
  if (m.type === 'load') { Reader.load(JSON.parse(m.strokes), JSON.parse(m.words), JSON.parse(m.kanji), JSON.parse(m.splits)); postMessage({ type: 'ready' }); return; }
  const cells = m.paras.flat();
  for (const c of cells) { if (c.s) ink.set(c.v, c.s); c.key = c.v + (c.only || ''); if (!shapes.has(c.key)) shapes.set(c.key, Reader.shape(ink.get(c.v), c.only)); }
  const sizes = cells.map(c => shapes.get(c.key)?.m || 0).filter(x => x > .3).sort((a, b) => a - b);
  const size = sizes.length > 2 ? Math.max(.4, Math.min(.95, sizes[Math.floor(sizes.length * .6)])) : .7;
  postMessage({
    type: 'read', job: m.job, paras: m.paras.map(p => {
      const alts = p.map(c => Reader.rank(shapes.get(c.key), size)).map(a => a.length ? a : [{ c: '？', d: 0 }]);
      const words = Engine.analyse(p.map((c, i) => c.lock ? [{ c: c.lock, d: 0 }] : alts[i].slice(0, 9)));
      return { text: words.map(w => w.surf).join(''), words, alts: alts.map(a => a.map(x => x.c)) };
    })
  });
};
