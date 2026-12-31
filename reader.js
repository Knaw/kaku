// One cell of ink -> candidate characters. Adds what the shape alone cannot tell: small kana and punctuation, from size and position.
(function (root) {
  const R = typeof module !== 'undefined' ? require('./recog.js') : root.Recog, E = typeof module !== 'undefined' ? require('./engine.js') : root.Engine;
  const SMALLS = new Set(Object.values(E.SMALL));
  function load(strokes, words, kanji, splits) {
    E.load(words, kanji, splits);
    const list = strokes.filter(s => !SMALLS.has(s[0]) && !'、。ヵヶゝゞヽヾ゛゜丶丿亅丨亻刂乀乁乚'.includes(s[0]));
    list.push('1H#H|');   // a plain vertical 1
    R.load(list, c => { const k = E.kanji(c); return k ? k[1] + (k[1] > 2 ? 1 : 0) : c >= '0' && c <= '9' ? 1.5 : -1.5; });
  }
  // strokes in cell units (0..1 is the square)
  // only: 'k' kanji, 'h' hiragana, 't' katakana, or nothing to let the reader decide
  function shape(strokes, only) {
    let x0 = 9, y0 = 9, x1 = -9, y1 = -9;
    for (const s of strokes) for (const [x, y] of s) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    const o = { m: Math.max(x1 - x0, y1 - y0), wide: (x1 - x0) > 1.25 * (y1 - y0), one: strokes.length === 1, ring: false, only, raw: [] };
    if (o.one) {
      const s = strokes[0], a = s[0], b = s[s.length - 1]; let L = 0;
      for (let i = 1; i < s.length; i++) L += Math.hypot(s[i][0] - s[i - 1][0], s[i][1] - s[i - 1][1]);
      o.ring = L > .12 && Math.hypot(a[0] - b[0], a[1] - b[1]) < L * .35;
    }
    o.raw = R.recognise(strokes, 14, only ? { only: c => E.kind(c) === only } : {});
    return o;
  }
  // size: the writer's usual character size
  function rank(o, size = .7) {
    const q = o.m / size;
    if (o.one && q < .36 && !o.only) return o.ring ? [{ c: '。', d: 0 }, { c: '、', d: .1 }] : o.wide ? [{ c: '、', d: .01 }, { c: 'っ', d: .015 }, { c: 'ッ', d: .06 }] : [{ c: '、', d: 0 }, { c: 'っ', d: .04 }, { c: '。', d: .1 }];
    const seen = new Set, out = [];
    for (const r of o.raw) {
      if (seen.has(r.c)) continue; seen.add(r.c);
      const sm = E.SMALL[r.c];
      if (sm) out.push({ c: r.c, d: r.d + Math.max(0, .8 - q) * .25 }, { c: sm, d: r.d + .004 + Math.max(0, q - .62) * .25 });
      else out.push(r);
    }
    return out.sort((a, b) => a.d - b.d).slice(0, 12);
  }
  const read = (s, size) => rank(shape(s), size);
  const api = { load, read, shape, rank };
  if (typeof module !== 'undefined') module.exports = api; else root.Reader = api;
})(this);
