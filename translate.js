// Whole-sentence translation. Words and readings never need this: they come from the built-in dictionary.
// Inside Claude it asks Claude; in the installed app it uses the free MyMemory service (about 5,000 characters a day).
const Translate = (() => {
  const inClaude = !!window.claude?.use, cache = new Map, pause = inClaude ? 60000 : 600000, wait = inClaude ? 900 : 1400; let sample = null, blocked = 0;
  const ready = inClaude ? claude.use('sample').then(s => (sample = s, !!s)).catch(() => false) : Promise.resolve(true);
  async function viaClaude(list) {
    const v = await sample.json(`Translate these Japanese notes into natural English. They were read from handwriting, so quietly allow for one or two misread characters. Unfinished text is fine: translate what is there. Return only a JSON array of ${list.length} strings, in the same order.\n` + JSON.stringify(list));
    if (!Array.isArray(v)) throw new Error('shape');
    return v.map(String);
  }
  async function viaWeb(list) {
    const o = [];
    for (const t of list) {
      const r = await fetch('https://api.mymemory.translated.net/get?langpair=ja|en&q=' + encodeURIComponent(t.slice(0, 160)));
      const j = await r.json();
      if (!r.ok || +j.responseStatus !== 200 || /^MYMEMORY WARNING/i.test(j.responseData?.translatedText)) { const e = new Error('limit'); e.code = 'rate_limited'; throw e; }
      const d = document.createElement('textarea'); d.innerHTML = j.responseData.translatedText; o.push(d.value);
    }
    return o;
  }
  async function run(list) {
    const need = [...new Set(list)].filter(t => !cache.has(t));
    if (!need.length) return;
    if (Date.now() < blocked) { const e = new Error('wait'); e.code = 'rate_limited'; throw e; }
    try { const got = await (inClaude ? viaClaude(need) : viaWeb(need)); need.forEach((t, i) => cache.set(t, got[i] || '')); }
    catch (e) { blocked = Date.now() + (e.code === 'rate_limited' ? pause : 8000); throw e; }
  }
  return { ready, run, pause, wait, get: t => cache.get(t), put: (k, v) => cache.set(k, v), service: inClaude ? 'Claude' : 'MyMemory' };
})();
