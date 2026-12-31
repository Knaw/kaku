// Turns recognised characters into words: finds the best path through every cell's candidates
// using the dictionary, so context settles look-alikes (ロ/口, り/リ) and splits the sentence.
(function (root) {
  let W = [], KJ = new Map(), IX = new Map(), KEYS = [], SPLIT = {};
  const VERB = '1rSkqmutgbNiZK';

  /* ---- conjugations: class -> {suffix: [label, reading?]} ---- */
  const FORMS = {}, TRIE = {};
  {
    const add = (o, s, l) => { if (!(s in o)) o[s] = l; };
    const MASU = [['', 'stem'], ['ます', 'polite'], ['ました', 'polite, past'], ['ません', 'polite, not'], ['ませんでした', 'polite, did not'], ['ましょう', 'let’s'], ['ましょうか', 'shall we?'], ['ませんか', 'won’t you?'], ['たい', 'want to'], ['たくない', 'don’t want to'], ['たかった', 'wanted to'], ['たくなかった', 'didn’t want to'], ['ながら', 'while'], ['そう', 'looks like'], ['すぎる', 'too much'], ['すぎた', 'too much, past'], ['やすい', 'easy to'], ['にくい', 'hard to'], ['なさい', 'command'], ['に', 'in order to'], ['方', 'way of'], ['かた', 'way of']];
    const NAI = [['ない', 'not'], ['なかった', 'did not'], ['なくて', 'not, and'], ['ないで', 'without / don’t'], ['ないでください', 'please don’t'], ['なければ', 'if not'], ['なければならない', 'must'], ['なければなりません', 'must, polite'], ['なくてはいけない', 'must'], ['なきゃ', 'must'], ['なくてもいい', 'don’t have to'], ['ず', 'without'], ['ずに', 'without'], ['なくなる', 'no longer']];
    const TE = [['', '-te form'], ['いる', 'is …ing'], ['る', 'is …ing'], ['います', 'is …ing, polite'], ['ます', 'is …ing, polite'], ['いた', 'was …ing'], ['た', 'was …ing'], ['いました', 'was …ing, polite'], ['いない', 'is not …ing'], ['ない', 'is not …ing'], ['いません', 'is not …ing, polite'], ['いて', 'being …ing'], ['ください', 'please'], ['下さい', 'please'], ['から', 'after …ing'], ['も', 'even if'], ['もいい', 'may'], ['もいいですか', 'may I?'], ['はいけない', 'must not'], ['はいけません', 'must not, polite'], ['みる', 'try …ing'], ['みたい', 'want to try …ing'], ['みます', 'try …ing, polite'], ['みました', 'tried …ing, polite'], ['しまう', 'end up …ing'], ['しまった', 'ended up …ing'], ['おく', 'in advance'], ['ある', 'has been done'], ['くれる', 'for me'], ['くれた', 'for me, past'], ['くれてありがとう', 'thank you for …ing'], ['くださって', 'kindly'], ['もらう', 'have someone …'], ['ほしい', 'want someone to'], ['いく', 'go on …ing'], ['くる', 'come to / start …ing'], ['きた', 'have come to']];
    const TA = [['', 'past'], ['ら', 'if / when'], ['らいい', 'should'], ['り', '…ing and so on'], ['ことがある', 'have done before']];
    const RU = [['る', ''], ['ます', 'polite'], ['ました', 'polite, past'], ['ません', 'polite, not'], ['た', 'past'], ['て', '-te form'], ['ない', 'not'], ['なかった', 'did not'], ['ている', 'ongoing'], ['ていた', 'ongoing, past'], ['ています', 'ongoing, polite'], ['ていました', 'ongoing, past, polite'], ['れば', 'if'], ['ませんか', 'won’t you?'], ['ますか', 'polite question']];
    const put = (o, pre, list, p2 = '') => { for (const [s, l] of list) add(o, pre + s, p2 ? (l ? p2 + ', ' + l : p2) : l); };
    const te = (o, t) => { const ta = t.slice(0, -1) + (t.endsWith('て') ? 'た' : 'だ'); put(o, t, TE); put(o, ta, TA); };
    const god = { r: 'らりるれろって', S: 'さしすせそして', k: 'かきくけこいて', q: 'かきくけこって', m: 'まみむめもんで', u: 'わいうえおって', t: 'たちつてとって', g: 'がぎぐげごいで', b: 'ばびぶべぼんで', N: 'なにぬねのんで' };
    for (const c in god) {
      const o = FORMS[c] = {}, g = god[c];
      add(o, g[2], ''); put(o, g[1], MASU); put(o, g[0], NAI); te(o, c === 'S' ? 'して' : g.slice(5));
      add(o, g[3] + 'ば', 'if'); add(o, g[4] + 'う', 'let’s'); add(o, g[3], 'command'); add(o, g[2] + 'な', 'don’t');
      put(o, g[3], RU, 'can'); put(o, g[0] + 'れ', RU, 'passive'); put(o, g[0] + 'せ', RU, 'make / let');
    }
    const o1 = FORMS['1'] = {}; add(o1, 'る', ''); put(o1, '', MASU); put(o1, '', NAI); te(o1, 'て');
    add(o1, 'れば', 'if'); add(o1, 'よう', 'let’s'); add(o1, 'ろ', 'command'); add(o1, 'るな', 'don’t'); put(o1, 'られ', RU, 'can / passive'); put(o1, 'させ', RU, 'make / let'); put(o1, 'れ', RU, 'can');
    const irr = (i, a, u, e, y, can, pas, cau, cmd) => { const o = {}; add(o, u, ''); put(o, i, MASU); put(o, a, NAI); te(o, i + 'て'); add(o, u.slice(0, -1) + 'れば', 'if'); add(o, y, 'let’s'); add(o, cmd, 'command'); if (can) put(o, can, RU, 'can'); put(o, pas, RU, 'passive'); put(o, cau, RU, 'make / let'); return o; };
    FORMS.Z = irr('し', 'し', 'する', '', 'しよう', '', 'され', 'させ', 'しろ');
    FORMS.K = irr('き', 'こ', 'くる', '', 'こよう', '', 'こられ', 'こさせ', 'こい');
    FORMS.L = irr('来', '来', '来る', '', '来よう', '', '来られ', '来させ', '来い');
    const i = FORMS.i = {}; for (const [s, l] of [['い', ''], ['く', 'adverb: -ly'], ['くて', 'and'], ['くない', 'not'], ['くなかった', 'was not'], ['くありません', 'not, polite'], ['かった', 'was'], ['ければ', 'if'], ['さ', '-ness'], ['そう', 'looks'], ['すぎる', 'too'], ['くなる', 'become'], ['くなった', 'became'], ['くなります', 'become, polite'], ['くなりました', 'became, polite']]) i[s] = l;
    for (const c in FORMS) { const t = TRIE[c] = {}; for (const s in FORMS[c]) { let n = t; for (const h of s) n = n[h] || (n[h] = {}); n.$ = s; } }
  }

  const EXTRA = [ // [surface, gloss, cost]
    ['です', 'is / am / are', 1], ['でした', 'was / were', 1], ['でしょう', 'probably; right?', 1.2], ['ですか', 'is it?', 1.1], ['ですね', 'isn’t it', 1.2], ['だ', 'is / am / are', 1.5], ['だった', 'was / were', 1.3], ['だろう', 'probably', 1.4], ['ではない', 'is not', 1.5], ['ではありません', 'is not (polite)', 1.3], ['じゃない', 'is not', 1.4], ['じゃありません', 'is not (polite)', 1.3], ['ではありませんでした', 'was not (polite)', 1.3], ['ありません', 'there isn’t; don’t have', 1.4],
    ['は', '(topic)', .7], ['が', '(subject); but', .8], ['を', '(object)', .5], ['に', 'to; at; in', .8], ['で', 'at; by; with', .9], ['と', 'and; with; “…”', .9], ['の', '’s; of', .7], ['も', 'also', 1], ['か', '(question); or', 1.3], ['へ', 'toward', 1.4], ['や', 'and (among others)', 1.8], ['ね', 'right?', 1.6], ['よ', '(emphasis)', 1.5], ['な', '(links to noun)', 1.5], ['から', 'from; because', 1.3], ['まで', 'until; as far as', 1.4], ['より', 'than; from', 1.6], ['には', 'in; for (topic)', 1.4], ['では', 'at; in (topic)', 1.6], ['とは', '(as for) what is called', 2.2], ['のは', 'the one that', 1.9], ['だけ', 'only', 1.6], ['ございます', '(very polite)', 1.6], ['ありがとうございます', 'thank you very much', 2], ['ありがとうございました', 'thank you very much', 2], ['おはようございます', 'good morning', 2], ['お願いします', 'please', 2], ['ください', 'please', 1.8], ['たち', '(plural)', 1.6], ['お', '(polite prefix)', 3], ['ご', '(polite prefix)', 3.2]
  ];
  const X = new Map(EXTRA.map(e => [e[0], e]));

  const SMALL = { あ: 'ぁ', い: 'ぃ', う: 'ぅ', え: 'ぇ', お: 'ぉ', つ: 'っ', や: 'ゃ', ゆ: 'ゅ', よ: 'ょ', ア: 'ァ', イ: 'ィ', ウ: 'ゥ', エ: 'ェ', オ: 'ォ', ツ: 'ッ', ヤ: 'ャ', ユ: 'ュ', ヨ: 'ョ' };
  const isKana = c => c >= 'ぁ' && c <= 'ヿ', isKata = c => c >= 'ァ' && c <= 'ー', isKan = c => c >= '一' && c <= '鿿' || c === '々', isDig = c => c >= '0' && c <= '9';
  const PUNCT = '。、！？';

  function load(words, kanji, splits) {
    SPLIT = splits || {};
    W = words; KJ = new Map(kanji.map(k => [k[0], k])); IX = new Map();
    const add = (s, i, kind, cl) => { const a = IX.get(s); if (a) { if (a.length < 24) a.push([i, kind, cl]); } else IX.set(s, [[i, kind, cl]]); };
    W.forEach((w, i) => {
      const [h, sp, rd, pos] = w, cls = [...pos].filter(p => VERB.includes(p));
      const forms = [[h, 0], ...(sp ? sp.split(',').map(s => [s, 1]) : []), ...(rd ? rd.split(',').filter(r => r !== h).map(r => [r, 2]) : [])];
      const seen = new Set;
      for (const [s, kind] of forms) {
        if (seen.has(s)) continue; seen.add(s);
        if (!cls.length || pos.replace(/[1rSkqmutgbNiZKx]/g, '')) add(s, i, kind, '');
        for (let c of cls) {
          let end = { Z: 'する', K: s.endsWith('来る') ? '来る' : 'くる', i: 'い', r: 'る', 1: 'る', S: 'す', k: 'く', q: 'く', m: 'む', u: 'う', t: 'つ', g: 'ぐ', b: 'ぶ', N: 'ぬ' }[c];
          if (c === 'K' && end === '来る') c = 'L';
          if (s.endsWith(end)) add(s.slice(0, -end.length), i, kind, c); else add(s, i, kind, '');
        }
      }
    });
    for (const [s] of EXTRA) if (!IX.has(s)) IX.set(s, []);
    KEYS = [...IX.keys()].sort((a, b) => a < b ? -1 : a > b ? 1 : 0);
  }
  function lower(s, lo, hi) { while (lo < hi) { const m = (lo + hi) >> 1; if (KEYS[m] < s) lo = m + 1; else hi = m; } return lo; }

  const wcost = i => .55 + .27 * Math.log(i + 3);
  function entryCost(i, kind, cl, suf, surf) {
    const pos = W[i][3], n = surf.length;
    let c = wcost(i) + (kind === 1 ? .7 : kind === 2 ? 1.3 : 0);
    if (cl) c += FORMS[cl][suf] === 'stem' ? 1.6 : FORMS[cl][suf] ? .35 : 0;
    if (cl && /command|let’s/.test(FORMS[cl][suf])) c += .8;
    if (n === 1 && isKana(surf)) c += 3.2;
    if (n === 2 && [...surf].every(isKana) && kind === 2) c += .9;
    if (!pos.replace(/[Ff]/g, '')) c += .8;
    return c;
  }

  // cells: [[{c,d},…], …] for one unbroken run. Returns [{i, n, surf, e, cl, suf, alt}]
  const REC = 34;
  function segment(cells) {
    const n = cells.length, best = Array(n + 1).fill(null); best[0] = { v: 0, prev: -1, k: '' };
    const base = cells.map(c => Math.min(...c.map(x => x.d)));
    const rc = (i, x) => REC * (x.d - base[i]);
    const relax = (i, j, v, tok) => { const t = best[i].v + v; if (!best[j] || t < best[j].v) best[j] = { v: t, prev: i, tok }; };
    for (let i = 0; i < n; i++) {
      if (!best[i]) continue;
      const start = i === 0 || best[i].tok?.p;
      for (const x of cells[i]) { // unknown single character
        const c = x.c, k = KJ.get(c);
        let v = PUNCT.includes(c) ? .5 : isDig(c) ? 2 : k ? 4.2 + k[1] * 1.1 : isKana(c) ? 5.2 : 6;
        if (best[i].tok?.dig && isDig(c)) v -= 1.2;
        relax(i, i + 1, v + rc(i, x), { surf: c, e: -1, p: PUNCT.includes(c), dig: isDig(c) });
      }
      const suffix = (node, ent, cl, stem, j, surf, r) => {
        if (node.$ !== undefined) { const v = entryCost(ent[0], ent[1], cl, node.$, surf); relax(i, j, v + r, { surf, e: ent[0], kind: ent[1], cl, suf: node.$, stem }); }
        if (j < n) for (const x of cells[j]) if (node[x.c]) suffix(node[x.c], ent, cl, stem, j + 1, surf + x.c, r + rc(j, x));
      };
      const walk = (j, s, lo, hi, r) => {
        if (s || j === i) { const hit = s ? IX.get(s) : IX.get('');
          if (hit) {
            const done = new Set; let bw = null;
            for (const en of hit) if (en[2]) { if (!done.has(en[2]) || en[1] === 0) { done.add(en[2]); suffix(TRIE[en[2]], en, en[2], s, j, s, r); } }
              else if (s) { const v = entryCost(en[0], en[1], '', '', s); if (!bw || v < bw[0]) bw = [v, en]; }
            if (bw) relax(i, j, bw[0] + r, { surf: s, e: bw[1][0], kind: bw[1][1], cl: '', suf: '' });
            const x = X.get(s); if (x) relax(i, j, x[2] + (start && s.length === 1 ? 2 : 0) + r, { surf: s, e: -1, x: x[1] });
          } }
        if (j >= n || j - i >= 10) return;
        for (const x of cells[j]) {
          const q = s + x.c, a = lower(q, lo, hi); if (a >= hi || !KEYS[a].startsWith(q)) continue;
          walk(j + 1, q, a, lower(q + '\uffff', a, hi), r + rc(j, x));
        }
      };
      walk(i, '', 0, KEYS.length, 0);
    }
    const out = []; let j = n;
    while (j > 0) { const b = best[j]; out.push({ ...b.tok, i: b.prev, n: j - b.prev }); j = b.prev; }
    return out.reverse();
  }

  const kataHira = s => s.replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0) - 96));
  /* ---- romaji (Hepburn, long vowels marked: とうきょう -> tōkyō) ---- */
  const RO = {};
  for (const [c, s] of [['', 'あいうえお'], ['k', 'かきくけこ'], ['s', 'さしすせそ'], ['t', 'たちつてと'], ['n', 'なにぬねの'], ['h', 'はひふへほ'], ['m', 'まみむめも'], ['r', 'らりるれろ'], ['g', 'がぎぐげご'], ['z', 'ざじずぜぞ'], ['d', 'だぢづでど'], ['b', 'ばびぶべぼ'], ['p', 'ぱぴぷぺぽ']]) [...s].forEach((k, i) => RO[k] = c + 'aiueo'[i]);
  Object.assign(RO, { し: 'shi', ち: 'chi', つ: 'tsu', ふ: 'fu', じ: 'ji', ぢ: 'ji', づ: 'zu', や: 'ya', ゆ: 'yu', よ: 'yo', わ: 'wa', を: 'o', ん: 'n', ゔ: 'vu', ぁ: 'a', ぃ: 'i', ぅ: 'u', ぇ: 'e', ぉ: 'o', ゃ: 'ya', ゅ: 'yu', ょ: 'yo' });
  const BAR = { a: 'ā', i: 'ī', u: 'ū', e: 'ē', o: 'ō' };
  function romaji(kana, cuts = []) { // cuts: positions where two vowels meet but stay separate (井上 inoue)
    const s = [...kataHira(kana)]; let o = '';
    for (let i = 0; i < s.length; i++) {
      const c = s[i], b = o.slice(-1);
      if (c === 'っ') { const n = s[i + 1] && RO[s[i + 1]]; if (n && !'aiueo'.includes(n[0])) o += n[0] === 'c' ? 't' : n[0]; continue; }
      if (c === 'ー') { if (BAR[b]) o = o.slice(0, -1) + BAR[b]; continue; }
      if ((c === 'う' && (b === 'o' || b === 'u') || c === 'お' && b === 'o') && !cuts.includes(i)) { o = o.slice(0, -1) + BAR[b]; continue; }
      const r = RO[c]; if (!r) { o += PUNCT.includes(c) ? '' : c; continue; }
      if ('ゃゅょ'.includes(c) && /[^aeo]i$/.test(o)) { o = o.slice(0, -1) + (/(sh|ch|j)i$/.test(o) ? r[1] : r); continue; }
      if ('ぁぃぇぉ'.includes(c) && b === 'u') { o = o.slice(0, -1) + (/(^|[^bdfgkmnprstvz])u$/.test(o) && !/tsu$/.test(o) ? 'w' : '') + r; continue; }
      if ('ぁぃぅぇぉ'.includes(c) && 'ei'.includes(b) && /(te|de|shi|chi|ji)$/.test(o)) { o = o.slice(0, -1) + r; continue; }
      if (/^[aiueoy]/.test(r) && b === 'n' && s[i - 1] === 'ん') o += '’';
      o += r;
    }
    return o;
  }
  const PART = { は: 'wa', へ: 'e', を: 'o', には: 'ni wa', では: 'de wa', とは: 'to wa', のは: 'no wa', ですか: 'desu ka', ですね: 'desu ne', ではない: 'de wa nai', ではありません: 'de wa arimasen', ではありませんでした: 'de wa arimasen deshita', じゃない: 'ja nai', じゃありません: 'ja arimasen', ありがとうございます: 'arigatō gozaimasu', ありがとうございました: 'arigatō gozaimashita', おはようございます: 'ohayō gozaimasu', お願いします: 'onegai shimasu' };
  // word breaks inside a conjugated ending: 食べてはいけない tabete wa ikenai
  const breaks = s => s.replace(/([てで])は(いけ)/, '$1 わ $2').replace(/([てで])も(いい)(ですか)?/, (_, a, b, c) => a + ' も ' + b + (c ? ' です か' : ''))
    .replace(/([てで])(?=いる|いま|いた|いな|いて|いく|くださ|から|も$|み|しま|おく|ある|くれ|もら|ほしい|くる|きた|ありがとう)/g, '$1 ').replace(/(なければ)(?=な)/, '$1 ').replace(/なくても /, 'なくて も ').replace(/らいい$/, 'ら いい').replace(/ことがある$/, ' こと が ある');
  function speak(t, o) {
    if (t.p) return '';
    if (o.type === 'particle') return PART[t.surf] || romaji(t.surf);
    if (t.dig) return t.surf;
    const k = o.read || ([...t.surf].some(isKan) ? '' : t.surf); if (!k) return '';
    const w = t.e >= 0 ? W[t.e] : null; let cuts = w && SPLIT[w[0]] || [];
    if (t.cl === 'u') { const at = k.length - t.suf.length; cuts = [...cuts, at]; }  // 思う omou, not omō
    if (t.cl) { const at = k.length - t.suf.length, stem = k.slice(0, Math.max(0, at)); return romaji(stem + breaks(k.slice(stem.length)), cuts).replace(/ +/g, ' ').trim(); }
    let r = romaji(k, cuts);
    if (w && k.length > 1 && k.endsWith('は') && !w[3].includes('n')) r = r.replace(/ha$/, 'wa'); // こんにちは
    return r;
  }

  const strip = g => g.replace(/\([^()]*\)/g, '').replace(/\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/ ([;,.])/g, '$1').trim();
  const short = g => {
    const p = strip(g).split(';').map(s => s.trim()).filter(Boolean); let o = p[0] || g;
    if (p[1] && o.length + p[1].length < 20) o += '; ' + p[1].replace(/^to /, '');
    return o.replace(/\.$/, '');
  };

  // A token ready to show: reading, short gloss, form, full senses, other meanings
  function describe(t) {
    const o = { i: t.i, n: t.n, surf: t.surf, read: '', gloss: '', form: '', senses: [], also: [], type: 'word' };
    if (t.p) { o.type = 'punct'; return o; }
    if (t.x) { o.gloss = t.x; o.type = 'particle'; return o; }
    if (t.e < 0) {
      const k = KJ.get(t.surf[0]); o.type = 'char';
      if (t.dig) { o.gloss = t.surf; o.type = 'num'; }
      else if (k) { o.read = (k[4].split('、')[0] || kataHira(k[3].split('、')[0])).replace(/[-]/g, '').replace(/\..*/, ''); o.gloss = k[2].split(',')[0]; o.senses = [k[2]]; }
      else o.type = 'kana';
      return o;
    }
    const w = W[t.e], rd = (w[2] || (isKan([...w[0]].find(isKan) || '') ? '' : w[0])).split(',')[0];
    if ([...t.surf].some(isKan)) {
      if (t.cl === 'L') o.read = rd.replace(/くる$/, '') + ((/^(な|ず|られ|させ|よう|い$)/.test(t.suf.slice(1)) ? 'こ' : /^(る|れば)/.test(t.suf.slice(1)) ? 'く' : 'き') + t.suf.slice(1));
      else if (t.cl) { const cut = t.cl === 'Z' ? 2 : 1; o.read = rd.slice(0, -cut) + t.suf; }
      else o.read = rd;
    }
    o.read = o.read.replace('下さい', 'ください').replace(/方$/, 'かた');
    if (o.read === t.surf) o.read = '';
    o.dict = w[0]; o.senses = w[4].split('|'); o.gloss = short(o.senses[0]) || o.senses[0]; o.form = t.cl ? FORMS[t.cl][t.suf] : '';
    if (t.cl || w[0] !== t.surf) o.base = w[0];
    if (t.kind === 2 || w[0] === t.surf) { // same spelling, other words
      for (const en of IX.get(t.cl ? t.stem : t.surf) || []) if (en[0] !== t.e && en[2] === t.cl && o.also.length < 3 && en[0] < 30000) { const g = short(W[en[0]][4].split('|')[0]); if (g !== o.gloss && !o.also.some(a => a[1] === g)) o.also.push([W[en[0]][0], g]); }
    }
    return o;
  }
  function analyse(cells) {
    const t = segment(cells), out = [];
    for (const x of t) { const l = out[out.length - 1]; if (x.dig && l && l.dig) { l.surf += x.surf; l.n++; } else out.push(x); }
    return out.map(t => { const o = describe(t); o.rom = speak(t, o); return o; });
  }
  const api = { load, analyse, SMALL, isKana, isKan, romaji, kind: c => isKan(c) ? 'k' : c >= 'ぁ' && c <= 'ゖ' ? 'h' : c >= 'ァ' && c <= 'ー' && c !== '・' ? 't' : '', kanji: c => KJ.get(c) };
  if (typeof module !== 'undefined') module.exports = api; else root.Engine = api;
})(this);
