// On-device handwriting recognition for one character.
// Stage 1: compare an 8×8 map of stroke directions against every template (ignores stroke order).
// Stage 2: align strokes one by one for the best 50 (tolerates joined strokes and a wrong order).
(function (root) {
  const N = 8, A = 4, DIM = N * N * A;
  let T = [];                       // {c, s:[[x,y,..]], f:Float32Array, r:[resampled strokes]}

  const unch = s => { let v = s.charCodeAt(0) - 35; return (v > 57 ? v - 1 : v) / 88; };

  // Fit strokes to the unit square, keeping part of the aspect ratio.
  function norm(strokes) {
    let x0 = 9e9, y0 = 9e9, x1 = -9e9, y1 = -9e9;
    for (const s of strokes) for (const p of s) {
      if (p[0] < x0) x0 = p[0]; if (p[0] > x1) x1 = p[0];
      if (p[1] < y0) y0 = p[1]; if (p[1] > y1) y1 = p[1];
    }
    const w = x1 - x0, h = y1 - y0, m = Math.max(w, h, 1e-6);
    const asp = q => Math.sqrt(Math.sin(Math.PI / 2 * q));
    const tw = w >= h ? 1 : Math.max(asp(w / m), w / m), th = h >= w ? 1 : Math.max(asp(h / m), h / m);
    const sx = w > m * .04 ? tw / w : 1 / m, sy = h > m * .04 ? th / h : 1 / m;
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    return strokes.map(s => s.map(p => [(p[0] - cx) * sx + .5, (p[1] - cy) * sy + .5]));
  }

  function resample(s, n) {
    let L = 0; const d = [0];
    for (let i = 1; i < s.length; i++) d.push(L += Math.hypot(s[i][0] - s[i - 1][0], s[i][1] - s[i - 1][1]));
    const o = new Float32Array(n * 2);
    let j = 0;
    for (let i = 0; i < n; i++) {
      const t = L * i / (n - 1);
      while (j < s.length - 2 && d[j + 1] < t) j++;
      const a = s[j], b = s[Math.min(j + 1, s.length - 1)], g = (d[j + 1] - d[j]) || 1, u = Math.min(1, Math.max(0, (t - d[j]) / g));
      o[2 * i] = a[0] + (b[0] - a[0]) * u; o[2 * i + 1] = a[1] + (b[1] - a[1]) * u;
    }
    o.len = L;
    return o;
  }

  function feature(strokes) {
    const f = new Float32Array(DIM), step = .04;
    for (const s of strokes) for (let i = 1; i < s.length; i++) {
      const dx = s[i][0] - s[i - 1][0], dy = s[i][1] - s[i - 1][1], L = Math.hypot(dx, dy);
      if (!L) continue;
      let a = Math.atan2(dy, dx); if (a < 0) a += Math.PI;
      const q = a / Math.PI * A, a0 = Math.floor(q) % A, wa = q - Math.floor(q), a1 = (a0 + 1) % A;
      const k = Math.ceil(L / step);
      for (let j = 0; j < k; j++) {
        const u = (j + .5) / k, X = (s[i - 1][0] + dx * u) * (N - 1), Y = (s[i - 1][1] + dy * u) * (N - 1);
        const ix = Math.floor(X), iy = Math.floor(Y), fx = X - ix, fy = Y - iy, w = L / k;
        for (let yy = 0; yy < 2; yy++) for (let xx = 0; xx < 2; xx++) {
          const px = ix + xx, py = iy + yy; if (px < 0 || py < 0 || px >= N || py >= N) continue;
          const v = w * (xx ? fx : 1 - fx) * (yy ? fy : 1 - fy), b = (py * N + px) * A;
          f[b + a0] += v * (1 - wa); f[b + a1] += v * wa;
        }
      }
    }
    // blur, then square root to stop long strokes dominating
    const g = new Float32Array(DIM); let n = 0;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) for (let a = 0; a < A; a++) {
      let v = 0;
      for (let yy = -1; yy < 2; yy++) for (let xx = -1; xx < 2; xx++) {
        const px = x + xx, py = y + yy; if (px < 0 || py < 0 || px >= N || py >= N) continue;
        v += f[(py * N + px) * A + a] * (xx ? 1 : 2) * (yy ? 1 : 2);
      }
      v = Math.sqrt(v); g[(y * N + x) * A + a] = v; n += v * v;
    }
    n = Math.sqrt(n) || 1; for (let i = 0; i < DIM; i++) g[i] /= n;
    return g;
  }

  const P = 8;
  function sdist(a, b) {            // distance between two resampled strokes
    let d = 0;
    for (let i = 0; i < P; i++) d += Math.hypot(a[2 * i] - b[2 * i], a[2 * i + 1] - b[2 * i + 1]);
    d /= P;
    let g = 0;
    for (let i = 1; i < P; i++) {
      const ax = a[2 * i] - a[2 * i - 2], ay = a[2 * i + 1] - a[2 * i - 1], bx = b[2 * i] - b[2 * i - 2], by = b[2 * i + 1] - b[2 * i - 1];
      const m = Math.hypot(ax, ay) * Math.hypot(bx, by);
      g += m > 1e-6 ? 1 - (ax * bx + ay * by) / m : .3;
    }
    return d + .09 * g / (P - 1) * Math.min(1, (a.len + b.len) * 1.5);
  }

  const join = (ss, i, k) => resample(k === 1 ? ss[i] : [].concat(...ss.slice(i, i + k)), P);

  function align(I, ir, t) {
    const n = I.length, m = t.s.length;
    const R = t.r || (t.r = t.s.map(s => resample(s, P)));
    const w = r => r.len + .15;
    // in order, with joins
    const D = Array.from({ length: n + 1 }, () => new Float32Array(m + 1).fill(1e9)); D[0][0] = 0;
    const cache = t.j || (t.j = {});
    const tj = (j, k) => k === 1 ? R[j] : cache[j * 8 + k] || (cache[j * 8 + k] = join(t.s, j, k));
    const ij = (i, k) => k === 1 ? ir[i] : ir.j[i * 8 + k] || (ir.j[i * 8 + k] = join(I, i, k));
    for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) {
      const v = D[i][j]; if (v > 1e8) continue;
      const put = (a, b, c) => { if (v + c < D[i + a][j + b]) D[i + a][j + b] = v + c; };
      if (i < n && j < m) { put(1, 1, sdist(ir[i], R[j]) * (w(ir[i]) + w(R[j])) / 2); }
      for (let k = 2; k <= 4; k++) {
        if (i < n && j + k <= m) { const r = tj(j, k); put(1, k, (sdist(ir[i], r) + .025 * (k - 1)) * w(r)); }
        if (k < 4 && j < m && i + k <= n) { const r = ij(i, k); put(k, 1, (sdist(r, R[j]) + .03 * (k - 1)) * w(r)); }
      }
      if (i < n) put(1, 0, .16 * w(ir[i]) + .05);
      if (j < m) put(0, 1, .16 * w(R[j]) + .05);
    }
    let tot = 0; for (let j = 0; j < m; j++) tot += w(R[j]);
    let ti = 0; for (let i = 0; i < n; i++) ti += w(ir[i]);
    const W = (tot + ti) / 2;
    let best = D[n][m] / W;
    // any order, either direction
    if (n > 1 && Math.abs(n - m) <= 2) {
      const pairs = [];
      for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) pairs.push([Math.min(sdist(ir[i], R[j]), sdist(ir[i].rev || (ir[i].rev = rev(ir[i])), R[j]) + .03), i, j]);
      pairs.sort((a, b) => a[0] - b[0]);
      const ui = new Set, uj = new Set; let c = 0;
      for (const [d, i, j] of pairs) if (!ui.has(i) && !uj.has(j)) { ui.add(i); uj.add(j); c += d * (w(ir[i]) + w(R[j])) / 2; }
      for (let i = 0; i < n; i++) if (!ui.has(i)) c += .16 * w(ir[i]) + .05;
      for (let j = 0; j < m; j++) if (!uj.has(j)) c += .16 * w(R[j]) + .05;
      best = Math.min(best, c / W + .012);
    }
    return best;
  }
  function rev(r) { const o = new Float32Array(P * 2); for (let i = 0; i < P; i++) { o[2 * i] = r[2 * (P - 1 - i)]; o[2 * i + 1] = r[2 * (P - 1 - i) + 1]; } o.len = r.len; return o; }

  function load(list, tier) {
    T = list.map(l => {
      const s = norm(l.slice(1).split(' ').map(q => { const p = []; for (let i = 0; i < q.length; i += 2) p.push([unch(q[i]), unch(q[i + 1])]); return p; }));
      return { c: l[0], s, f: feature(s), t: tier ? tier(l[0]) : 0 };
    });
  }

  // strokes: [[[x,y],…],…] in any units. Returns [{c, d}] best first; smaller d is better.
  function recognise(strokes, top = 10, o = {}) {
    if (!strokes.length || !T.length) return [];
    const I = norm(strokes), f = feature(I), ir = I.map(s => resample(s, P)); ir.j = {};
    const n = I.length, c = [];
    for (const t of T) {
      const m = t.s.length;
      if (o.only ? !o.only(t.c) : m > n * 3 + 3 || n > m * 1.6 + 2) continue;
      let v = 0; const g = t.f; for (let i = 0; i < DIM; i++) v += f[i] * g[i];
      c.push([1 - v + .004 * Math.abs(n - m) + .012 * t.t, t]);
    }
    c.sort((a, b) => a[0] - b[0]);
    const K = o.wide || 50, F = o.fw ?? .35, tp = o.tp ?? .006;
    const pick = c.slice(0, K); // simple shapes: always look closely at every kana
    if (n < 6) for (let i = K; i < c.length; i++) if (c[i][1].t < 0 && c[i][0] < c[0][0] + .22) pick.push(c[i]);
    return pick.map(([v, t]) => ({ c: t.c, d: align(I, ir, t) + F * v + tp * t.t })).sort((a, b) => a.d - b.d).slice(0, top);
  }
  const api = { load, recognise, templates: () => T };
  if (typeof module !== 'undefined') module.exports = api; else root.Recog = api;
})(this);
