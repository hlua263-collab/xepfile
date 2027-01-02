/* Chèn ép: nhét thêm hình dù đang đè nhau, rồi dời + xoay từng hình tới chỗ ít đè nhất cho đến khi hết đè.
   Cặp nào đè nhau lâu thì bị phạt nặng dần, nên cả tấm tự sắp lại. Chạy nhiều luồng, mỗi luồng một hướng tìm. */
'use strict';
if (typeof stampAt === 'undefined') importScripts(...['hinh.js', 'xep.js'].map(f => f + self.location.search));
/* độ lún của t vào st theo độ lệch (bước C ô): 0 = không chạm, lấy đúng từ lưới mịn nên không mất khe */
function sink(st, t, C) {
  const N = nfpOf(st, t), ox = t.w - 1, oy = t.h - 1, x0 = -Math.floor(ox / C), y0 = -Math.floor(oy / C), w = Math.floor((st.w - 1) / C) - x0 + 1, h = Math.floor((st.h - 1) / C) - y0 + 1, W = w + 2, d = new Uint16Array(W * (h + 2));
  for (let j = 0; j < h; j++) { const q = N[(j + y0) * C + oy], o = (j + 1) * W + 1; for (let i = 0; i < q.length; i += 2) { const a = Math.ceil((q[i] - ox) / C) - x0, b = Math.ceil((q[i + 1] - ox) / C) - x0; for (let x = Math.max(0, a); x < Math.min(w, b); x++) d[o + x] = 9999; } }
  for (let j = 1; j <= h; j++) for (let x = 1, k = j * W + 1; x <= w; x++, k++) if (d[k]) d[k] = Math.min(d[k], d[k - 1] + 3, d[k - W] + 3, d[k - W - 1] + 4, d[k - W + 1] + 4);
  for (let j = h; j; j--) for (let x = w, k = j * W + w; x; x--, k--) if (d[k]) d[k] = Math.min(d[k], d[k + 1] + 3, d[k + W] + 3, d[k + W + 1] + 4, d[k + W - 1] + 4);
  const v = new Uint8Array(w * h); for (let j = 0; j < h; j++) for (let x = 0; x < w; x++) v[j * w + x] = Math.min(255, Math.ceil(d[(j + 1) * W + x + 1] / 3)); return { x0, y0, w, h, v };
}
class Press {
  constructor(kinds, W, H, fixed, C, seed) {
    this.K = kinds; this.C = C; this.H = H; this.W = W; this.rnd = rng(seed); this.tab = new Map(); this.mem = 0; this.buf = new Float32Array((Math.floor(W / C) + 1) * (Math.floor(H / C) + 1));
    this.fix = fixed.map(([x, y, w, h]) => { const a = Math.floor(x / C), b = Math.floor(y / C); return { t: rectStamp(Math.ceil((x + w) / C) * C - a * C, Math.ceil((y + h) / C) * C - b * C), x: a, y: b }; });
  }
  table(a, b) { let m = this.tab.get(a); if (!m) this.tab.set(a, m = new Map()); let r = m.get(b); if (!r) { if (this.mem > 9e7) { this.tab.clear(); this.mem = 0; this.tab.set(a, m = new Map()); } m.set(b, r = sink(a, b, this.C)); this.mem += r.v.length; } return r; }
  depth(p, q) { const T = this.table(p.t, q.t), x = q.x - p.x - T.x0, y = q.y - p.y - T.y0; return x < 0 || y < 0 || x >= T.w || y >= T.h ? 0 : T.v[y * T.w + x]; }
  /* chỗ ít đè nhất cho hình i ở lưới t */
  spot(i, t, lim) {
    const nx = Math.floor((this.W - t.w) / this.C) + 1, ny = Math.floor((this.H - t.h) / this.C) + 1; if (nx < 1 || ny < 1) return null; const B = this.buf, n = nx * ny, w = this.w[i]; B.fill(0, 0, n);
    const add = (p, g) => {
      const T = this.table(p.t, t), X = p.x + T.x0, Y = p.y + T.y0, a = Math.max(0, X), b = Math.min(nx, X + T.w), c = Math.max(0, Y), d = Math.min(ny, Y + T.h), V = T.v; if (a >= b) return;
      for (let y = c; y < d; y++) { let o = y * nx + a, k = (y - Y) * T.w + a - X; for (const e = y * nx + b; o < e; o++, k++) B[o] += g * V[k]; }
    };
    for (const p of this.fix) add(p, this.wf); for (let j = 0; j < this.P.length; j++) if (j !== i && this.P[j].t) add(this.P[j], w[j]);
    let m = lim, at = -1; const up = this.rnd() < .5, left = this.rnd() < .5;
    for (let r = 0; r < ny; r++) { const o = (up ? r : ny - 1 - r) * nx; if (left) { for (let x = 0; x < nx; x++) if (B[o + x] < m) { m = B[o + x]; at = o + x; } } else for (let x = nx - 1; x >= 0; x--) if (B[o + x] < m) { m = B[o + x]; at = o + x; } if (!m) break; }
    return at < 0 ? null : { c: m, x: at % nx, y: Math.floor(at / nx), t };
  }
  row(i) { const p = this.P[i], E = this.E; let f = 0; for (const q of this.fix) f += this.depth(q, p); this.F[i] = f; for (let j = 0; j < this.P.length; j++) if (j !== i) E[i][j] = E[j][i] = this.P[j].t ? this.depth(this.P[j], p) : 0; }
  cost(i) { let s = this.wf * this.F[i]; const e = this.E[i], w = this.w[i]; for (let j = 0; j < e.length; j++) if (e[j]) s += w[j] * e[j]; return s; }
  raw() { let s = 0; for (let i = 0; i < this.P.length; i++) { s += this.F[i]; const e = this.E[i]; for (let j = 0; j < i; j++) s += e[j]; } return s; }
  move(i, all) {
    const p = this.P[i], A = p.u.angs; let list = A; if (!all && A.length > 4) { list = [p.a]; while (list.length < 4) { const a = A[Math.floor(this.rnd() * A.length)]; if (!list.includes(a)) list.push(a); } }
    let best = null; for (const a of list) { const r = this.spot(i, stampOf(p.u, a), best ? best.c : Infinity); if (r) { best = r; best.a = a; if (!r.c) break; } }
    if (best && (!p.t || best.c <= this.cost(i))) { Object.assign(p, { x: best.x, y: best.y, t: best.t, a: best.a }); this.row(i); }
  }
  /* start: [{i loại, a góc, x, y ô}] hoặc thiếu x = chưa có chỗ */
  load(start) {
    const n = start.length; this.P = start.map(q => ({ u: this.K[q.i], i: q.i, a: q.a, x: 0, y: 0, t: null })); this.E = Array.from({ length: n }, () => new Float32Array(n)); this.F = new Float32Array(n); this.w = Array.from({ length: n }, () => new Float32Array(n).fill(1)); this.wf = 3;
    start.forEach((q, i) => { if (q.x === undefined) return; const p = this.P[i], t = stampOf(p.u, q.a); p.t = t; p.x = Math.max(0, Math.min(Math.floor((this.W - t.w) / this.C), Math.round(q.x / this.C))); p.y = Math.max(0, Math.min(Math.floor((this.H - t.h) / this.C), Math.round(q.y / this.C))); }); for (let i = 0; i < n; i++) if (this.P[i].t) this.row(i);
    const miss = this.P.map((p, i) => i).filter(i => !this.P[i].t).sort((a, b) => this.P[b].u.area - this.P[a].u.area); for (const i of miss) this.move(i, true);
  }
  snap() { return this.P.map(p => [p.x, p.y, p.a, p.t]); }
  back(s) { s.forEach((q, i) => { const p = this.P[i];[p.x, p.y, p.a, p.t] = q; }); for (let i = 0; i < this.P.length; i++) this.row(i); }
  /* hết đè -> true */
  solve(end, tick) {
    const n = this.P.length, R = this.rnd; let best = this.raw(), keep = this.snap(), stay = 0, round = 0; this.best = best;
    while (best && Date.now() < end) {
      const hot = []; for (let i = 0; i < n; i++) if (this.cost(i) > 0) hot.push(i); for (let i = hot.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1));[hot[i], hot[j]] = [hot[j], hot[i]]; }
      for (const i of hot) if (this.cost(i) > 0) { this.move(i, false); if (Date.now() > end) break; }
      let top = 1; for (let i = 0; i < n; i++) for (let j = 0; j < i; j++) if (this.E[i][j] > top) top = this.E[i][j];
      for (let i = 0; i < n; i++) for (let j = 0; j < i; j++) { const e = this.E[i][j], v = this.w[i][j]; this.w[i][j] = this.w[j][i] = e ? v * (1.2 + .8 * e / top) : Math.max(1, v * .95); }
      if (this.F.some(v => v)) this.wf *= 1.3; else this.wf = Math.max(3, this.wf * .95);
      let big = 0; for (const r of this.w) for (const v of r) if (v > big) big = v; if (big > 1e6) for (const r of this.w) for (let j = 0; j < n; j++) r[j] = Math.max(1, r[j] / 1e4);
      const c = this.raw(); if (c < best) { stay = c < best * .98 ? 0 : stay; best = c; keep = this.snap(); } else stay++; this.best = best; tick?.();
      if (best && stay > 60) {                           // kẹt: quay lại bản tốt nhất rồi đổi chỗ vài hình
        stay = 0; round++; if (R() < .7) this.back(keep); for (const r of this.w) r.fill(1); this.wf = 3; const big = this.P.map((p, i) => i).sort((a, b) => this.P[b].u.area - this.P[a].u.area), k = 1 + Math.floor(R() * 2);
        for (let q = 0; q < k; q++) { const i = big[Math.floor(R() ** 2 * n)], j = big[Math.floor(R() * n)], a = this.P[i], b = this.P[j]; if (i === j) continue; const put = (p, x, y, g) => { const t = stampOf(p.u, g); p.a = g; p.t = t; p.x = Math.max(0, Math.min(Math.floor((this.W - t.w) / this.C), x)); p.y = Math.max(0, Math.min(Math.floor((this.H - t.h) / this.C), y)); }, [ax, ay] = [a.x, a.y], ra = a.u.angs[Math.floor(R() * a.u.angs.length)]; if (ra !== undefined && a.u === b.u) put(a, ax, ay, ra); else { put(a, b.x, b.y, ra); put(b, ax, ay, b.a); } }
        for (let i = 0; i < n; i++) this.row(i);
      }
    }
    this.back(keep); return !best;
  }
  out() { return this.P.map(p => ({ i: p.i, a: p.a, x: p.x * this.C, y: p.y * this.C })); }
}
const cellOf = (u, p, m) => { const a = p.k * 90, o = stampOf(u, a); return [Math.round((p.x - m + o.ox) / RES), Math.round((p.y - m + o.oy) / RES)]; };
const outArea = (u) => u.outer.reduce((s, r) => s + Math.abs(area(r)), 0);
/* chạy đua nhiều luồng; luồng nào hết đè trước thì lấy */
function race(units, start, W, H, fixed, ms, tick, keep) {
  const kinds = units.map(({ key, w, h, outer, area, angs }) => ({ key, w, h, outer, area, angs })), n = Math.max(2, Math.min(8, (navigator.hardwareConcurrency || 4) >> 1)), steps = [[[2, .5], [1, 1]], [[2, .35], [1, 1]], [[1, 1]], [[3, .3], [2, .6], [1, 1]]];
  return new Promise(ok => {
    const ws = [], best = Array(n).fill(1e9), t0 = Date.now(); let left = n; const done = (r) => { clearInterval(iv); for (const w of ws) w.terminate(); ok(r); };
    const iv = setInterval(() => { const q = (Date.now() - t0) / ms; tick(q); if (q > 1.3 || (q > .5 && Math.min(...best) > 60)) done(null); }, 300);
    for (let i = 0; i < n; i++) {
      const w = new Worker('chen.js' + self.location.search); ws.push(w); w.onerror = (e) => { e.preventDefault(); if (!--left) done(null); };
      w.onmessage = ({ data: d }) => { best[i] = Math.min(best[i], d.best); if (d.end) { if (d.ok) done(d.pos); else if (!--left) done(null); } };
      const st = i % 2 && !keep ? start.map(({ i, a }) => ({ i, a })) : start; w.postMessage({ res: RES, kinds, W, H, fixed, start: st, seed: 11 + i * 7, ms, steps: steps[(i >> 1) % 4] });
    }
  });
}
/* us: các hình của 1 tấm (đã có own nếu tìm được góc hợp) */
const pressable = (us) => us.length > 1 && us.length <= 200 && manyOf(us) <= 12;
const pressKinds = (us, rotate) => [...new Map(us.map(u => [u.key, u])).values()].map(u => ({ ...u, angs: rotate ? [...new Set([0, 90, 180, 270, ...(u.own ? [0, 90, 180, 270].map(v => (u.own[0] + v) % 360) : [])])] : [0] }));
const startOf = (s, K, m) => s.items.map(p => { const i = K.findIndex(k => k.key === p.key), [x, y] = cellOf(K[i], p, m); return { i, a: ((Math.round(p.k * 9e4) / 1e3) % 360), x, y }; });
const solidOf = (s, n) => s.solid.slice(0, n).map(([t, x, y]) => [x, y, t.w, t.h]);
function sheetOf(pos, K, w, h, m, blocks) { const s = new Sheet(w, h, m, blocks); for (const p of pos) putAt(s, K[p.i], p.a, p.x, p.y, 0, false); return s; }
/* thêm từng bộ vào tấm đầy */
async function moreSets(set, k, full, w, h, m, blocks, rotate, limit, ms, tick) {
  if (!k || k >= limit || !pressable(set.length === 1 ? [set[0], set[0]] : set)) return [k, full];
  const own = ownAngles(set, w, h, m, rotate, 1500), K = pressKinds(withOwn(set, own), rotate), e = blank(w, h, m, blocks, false), fixed = solidOf(e, 99), room = e.W * e.H * RES * RES, A = set.reduce((a, u) => a + outArea(u), 0), end = Date.now() + ms;
  while (k < limit && set.length * (k + 1) <= 200 && A * (k + 1) < room * .93 && end - Date.now() > ms * .3) {
    const st = startOf(full, K, m); for (const u of set) st.push({ i: K.findIndex(q => q.key === u.key), a: K.find(q => q.key === u.key).angs[0] }); const t0 = Date.now(), r = await race(K, st, e.W, e.H, fixed, end - t0, q => tick(1 - (1 - q) * (end - t0) / ms)); if (!r) break; full = sheetOf(r, K, w, h, m, blocks); k++;
  }
  return [k, full];
}
/* ép tấm lẻ cho ngắn lại; ô góc dưới dời theo mép mới */
async function shorter(s, us, w, h, m, blocks, rotate, ms, tick, keep) {
  if (!pressable(us) || s.labels.length > 1 || s.lines.length) return s; const own = ownAngles(us, w, h, m, rotate, 1000), K = pressKinds(withOwn(us, own), rotate), end = Date.now() + ms, lab = s.labels.map(q => [q.x - 1, q.y - 1, q.w + 2, q.h + 2]), A = us.reduce((a, u) => a + outArea(u), 0); let step = .06;
  while (end - Date.now() > 1500 && step > .012) {
    const low = s.bottom(), h2 = Math.max(60, Math.floor(low * (1 - step)) + m), B = blocks.filter(b => b[1] < h / 2).concat(lab), e = blank(w, h2, m, B, false); if (A > e.W * e.H * RES * RES * .92) { step /= 2; continue; }
    const r = await race(K, startOf(s, K, m), e.W, e.H, solidOf(e, 99), Math.min(end - Date.now(), ms * .5), q => tick(1 - (end - Date.now()) / ms), keep); if (!r) { step /= 2; continue; }
    const z = sheetOf(r, K, w, h, m, blocks.concat(lab)); z.labels = s.labels; if (z.bottom() >= low) break; s = z; keep?.push(s);
  }
  return s;
}
/* ép sát tấm có nhiều đơn mà giữ chỗ đứng của từng hình (hình ra đúng thứ tự hình vào) -> các bước ép, ngắn dần */
const squeeze = async (items, us, w, h, m, blocks, rotate, tick) => { const K = pressKinds(us, rotate), steps = []; await shorter(sheetOf(startOf({ items }, K, m), K, w, h, m, blocks), us, w, h, m, blocks, rotate, 14000, tick, steps); return steps; };
/* bớt hình thừa khỏi tấm đầy, bỏ từ dưới lên */
function thin(full, us, K, w, h, m, blocks) { const need = new Map(); for (const u of us) need.set(u.key, (need.get(u.key) || 0) + 1); const s = new Sheet(w, h, m, blocks); for (const p of startOf(full, K, m).sort((a, b) => a.y - b.y)) { const k = K[p.i].key, n = need.get(k) || 0; if (n) { need.set(k, n - 1); putAt(s, K[p.i], p.a, p.x, p.y, 0, false); } } return s; }
/* số hình nhiều nhất của riêng một mẫu trên 1 tấm */
function capOf(u, w, h, m, blocks, rotate) {
  let [k] = maxSets([u], w, h, m, blocks, rotate, 1e6, () => { }, 2500); while (k && k < 40 && neat(Array(k + 1).fill(u), w, h, m, blocks, rotate, 1500, true)) k++; return k;
}
/* tính cho mọi mẫu cùng lúc -> Map(key, số hình) */
function caps(units, w, h, m, blocks, rotate) {
  const K = [...new Map(units.map(u => [u.key, u])).values()], out = new Map(); if (K.length > 24) return out;
  return new Promise(ok => {
    const ws = []; let next = 0, live = Math.max(2, Math.min(8, (navigator.hardwareConcurrency || 4) >> 1)); const stop = () => { clearTimeout(tm); for (const w of ws) w.terminate(); ok(out); }, tm = setTimeout(stop, 15000);
    const give = (x) => { const u = K[next++]; if (!u) { x.terminate(); if (!--live) stop(); return; } x.key = u.key; x.postMessage({ cap: 1, res: RES, u: { key: u.key, w: u.w, h: u.h, outer: u.outer, area: u.area }, w, h, m, blocks, rotate }); };
    for (let i = live; i--;) { const x = new Worker('chen.js' + self.location.search); ws.push(x); x.onmessage = ({ data }) => { out.set(x.key, data); give(x); }; x.onerror = (e) => { e.preventDefault(); x.terminate(); if (!--live) stop(); }; give(x); }
  });
}
if (self.location.pathname.endsWith('chen.js')) onmessage = ({ data: d }) => {
  if (d.cap) { RES = d.res; NFP = new Map(); TT.clear(); postMessage(capOf({ ...d.u, T: new Map() }, d.w, d.h, d.m, d.blocks, d.rotate)); return; }
  RES = d.res; const K = d.kinds.map(k => ({ ...k, T: new Map() })), t0 = Date.now(), one = Math.round(1 / RES); let t = t0, s = d.start, P, ok = false;
  for (const [C, part] of d.steps || [[2, .5], [1, 1]]) {           // lưới 2 mm cho nhanh, rồi 1 mm cho sát
    P = new Press(K, d.W, d.H, d.fixed, C * one, d.seed); P.load(s); if (P.P.some(p => !p.t)) { P.best = 1e9; break; } ok = P.solve(t0 + d.ms * part, () => { if (Date.now() - t > 400) { t = Date.now(); postMessage({ best: P.best }); } }); s = P.out(); if (ok) break;
  }
  postMessage({ end: 1, ok, best: P.best, pos: s });
};
