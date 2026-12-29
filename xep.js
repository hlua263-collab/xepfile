/* Xếp hình theo đường viền thật: lấp ngang trước, từ trên xuống. Mỗi hình là các đoạn ô trên từng hàng lưới. */
'use strict';
const rectStamp = (w, h) => { const q = [0, w]; return { w, h, rows: Array(h).fill(q), ox: 0, oy: 0 }; };
let NFP = new Map();
/* vị trí tương đối làm t chạm st: theo hàng, các đoạn [từ, đến) lệch gốc (tw-1, th-1) */
function nfp(st, t) {
  let m = NFP.get(st); if (!m) NFP.set(st, m = new Map());
  let r = m.get(t); if (r) return r;
  const W = st.w + t.w, H = st.h + t.h - 1, D = new Int32Array(W * H), ox = t.w - 1, oy = t.h - 1;
  for (let i = 0; i < st.h; i++) {
    const A = st.rows[i]; if (!A.length) continue;
    for (let j = 0; j < t.h; j++) { const B = t.rows[j], o = (i - j + oy) * W + ox; for (let p = 0; p < A.length; p += 2) for (let q = 0; q < B.length; q += 2) { D[o + A[p] - B[q + 1] + 1]++; D[o + A[p + 1] - B[q]]--; } }
  }
  r = [];
  for (let y = 0; y < H; y++) { const q = []; for (let x = 0, s = 0; x < W; x++) { const v = s; s += D[y * W + x]; if (!v && s) q.push(x); else if (v && !s) q.push(x); } r.push(q); }
  m.set(t, r); return r;
}
class Free {                             // bản đồ bit các chỗ còn đặt được
  constructor(W, H, t) { this.t = t; this.c = W - t.w + 1; this.r = H - t.h + 1; this.y = 0; this.ok = this.c > 0 && this.r > 0; if (!this.ok) return; this.n = (this.c + 31) >> 5; this.b = new Uint32Array(this.n * this.r).fill(0xffffffff); const e = this.c & 31; if (e) for (let y = 0; y < this.r; y++) this.b[(y + 1) * this.n - 1] = (1 << e) - 1; }
  block(st, X, Y) {
    if (!this.ok) return; const N = nfp(st, this.t), ax = X - this.t.w + 1, ay = Y - this.t.h + 1;
    for (let j = Math.max(0, -ay, this.y - ay); j < N.length && j + ay < this.r; j++) {
      const q = N[j], o = (j + ay) * this.n;
      for (let i = 0; i < q.length; i += 2) {
        const a = Math.max(0, q[i] + ax), b = Math.min(this.c, q[i + 1] + ax); if (a >= b) continue;
        const u = a >> 5, v = (b - 1) >> 5, m = 0xffffffff << (a & 31), k = 0xffffffff >>> (31 - ((b - 1) & 31));
        if (u === v) this.b[o + u] &= ~(m & k); else { this.b[o + u] &= ~m; for (let w = u + 1; w < v; w++) this.b[o + w] = 0; this.b[o + v] &= ~k; }
      }
    }
  }
  find() { if (!this.ok) return null; for (; this.y < this.r; this.y++) { const o = this.y * this.n; for (let w = 0; w < this.n; w++) { const v = this.b[o + w]; if (v) return [w * 32 + 31 - Math.clz32(v & -v), this.y]; } } return null; }
}
class Sheet {
  constructor(w, h, m, blocks) {
    this.w = w; this.h = h; this.m = m; this.W = Math.floor((w - 2 * m) / RES); this.H = Math.floor((h - 2 * m) / RES); this.solid = []; this.free = new Map();
    for (const [x, y, bw, bh] of blocks) { const a = Math.max(0, Math.floor((x - m) / RES)), b = Math.max(0, Math.floor((y - m) / RES)), c = Math.min(this.W, Math.ceil((x + bw - m) / RES)), d = Math.min(this.H, Math.ceil((y + bh - m) / RES)); if (c > a && d > b) this.solid.push([rectStamp(c - a, d - b), a, b]); }
    this.items = []; this.labels = []; this.lines = []; this.boxes = []; this.edge = new Int32Array(this.W); this.pending = null;
  }
  find(t) { let f = this.free.get(t); if (!f) { f = new Free(this.W, this.H, t); for (const s of this.solid) f.block(...s); this.free.set(t, f); } return f.find(); }
  put(t, x, y) { const s = [t, x, y]; this.solid.push(s); this.boxes.push([x, y, x + t.w, y + t.h]); for (const f of this.free.values()) f.block(...s); }
  closeOrder(band) {                     // ranh giới dưới đơn vừa xếp: thẳng hoặc bậc thang
    if (!this.boxes.length) return; const W = this.W, bot = Math.max(...this.boxes.map(q => q[3])), B = Math.max(1, Math.round(band / RES)), em = this.edge.reduce((a, b) => Math.max(a, b), 0); let best = 0, cut = null;
    for (const y1 of new Set([...this.boxes.map(q => q[3]).filter(v => v < bot), em])) {
      let xs = 0; for (const q of this.boxes) if (q[3] > y1 && q[2] > xs) xs = q[2]; if (xs >= W) continue;
      let y = y1; for (let i = xs; i < W; i++) if (this.edge[i] > y) y = this.edge[i];
      const a = (W - xs - B) * (bot - y - B); if (W - xs - B >= 60 / RES && bot - y - B >= 30 / RES && a > best) { best = a; cut = [xs, y]; }
    }
    const c = (v) => +(this.m + (v + (B >> 1)) * RES).toFixed(2), Yb = c(bot);
    if (cut) this.pending = [[0, Yb], [c(cut[0]), Yb], [c(cut[0]), c(cut[1])], [this.w, c(cut[1])]]; else this.pending = [[0, Yb], [this.w, Yb]];
    for (let i = 0; i < W; i++) this.edge[i] = Math.max(this.edge[i], cut && i >= cut[0] + B ? cut[1] + B : bot + B);
    this.free.clear();
    for (let a = 0; a < W;) { let b = a; while (b < W && this.edge[b] === this.edge[a]) b++; this.solid.push([rectStamp(b - a, Math.min(this.H, this.edge[a])), a, 0]); a = b; }
  }
  drawPending() { if (this.pending) { this.lines.push(this.pending); this.pending = null; } }
  bottom() { return this.m + this.boxes.reduce((a, q) => Math.max(a, q[3]), 0) * RES; }
}
const ALL = [0, 1, 2, 3], PREF = [ALL, [0, 2], [1, 3]];
const TT = new Map();                    // hình lật chéo, dùng khi xếp theo cột
function flipStamp(t) {
  let r = TT.get(t); if (r) return r; const g = new Uint8Array(t.w * t.h), rows = []; t.rows.forEach((q, j) => { for (let p = 0; p < q.length; p += 2) for (let i = q[p]; i < q[p + 1]; i++) g[i * t.h + j] = 1; });
  for (let j = 0; j < t.w; j++) { const q = []; for (let i = 0, on = 0; i <= t.h; i++) { const v = i < t.h && g[j * t.h + i]; if (v && !on) { q.push(i); on = 1; } else if (!v && on) { q.push(i); on = 0; } } rows.push(q); }
  r = { w: t.h, h: t.w, rows }; TT.set(t, r); return r;
}
/* thử các hướng ưu tiên trước, hết chỗ mới thử các hướng còn lại */
function placeOne(s, u, [how, ks], order, lock, flip) {
  for (const set of lock ? [[0]] : (u.pref || ks) === ALL ? [ALL] : [u.pref || ks, ALL]) {
    let best = null;
    for (const k of set) {
      const t = flip ? flipStamp(u.stamp[k]) : u.stamp[k], p = s.find(t); if (!p) continue;
      const a = how === 'bottom' ? p[1] + t.h : p[1], b = how === 'bottom' ? p[0] : p[0] + t.w;
      if (!best || a < best.a || (a === best.a && (b < best.b || (b === best.b && k < best.k)))) best = { a, b, k, t, p };
    }
    if (!best) continue; const { k, t, p } = best, o = u.stamp[k], [cx, cy] = flip ? [p[1], p[0]] : p; s.put(t, p[0], p[1]);
    s.items.push({ key: u.key, k, x: +(s.m + cx * RES - o.ox).toFixed(3), y: +(s.m + cy * RES - o.oy).toFixed(3), order }); return true;
  }
  return false;
}
function pack(orders, w, h, m, blocks, pol, rotate, one, band = 5, maxSheets = 99) {
  const sheets = [new Sheet(w, h, m, blocks)], group = orders.length > 1; let lost = 0;
  for (let oi = 0; oi < orders.length; oi++) {
    let todo = orders[oi].units;
    while (todo.length) {
      const s = sheets[sheets.length - 1], n0 = s.items.length, had = s.items.length > 0; let left = [], tag = null, ok = true;
      if (orders[oi].label) {
        const [text, lw, lh] = orders[oi].label, t = rectStamp(Math.ceil((lw + 2) / RES), Math.ceil((lh + 2) / RES)), p = s.find(t);
        if (!p) { ok = false; left = todo; } else { s.put(t, p[0], p[1]); s.free.delete(t); tag = { text, x: m + p[0] * RES + 1, y: m + p[1] * RES + 1, w: lw, h: lh, order: oi }; }
      }
      if (ok) { const dead = new Set(); for (const u of todo) if (dead.has(u.key) || !placeOne(s, u, pol, oi, !rotate)) { if (one) return [sheets, 1]; dead.add(u.key); left.push(u); } }
      if (s.items.length > n0) { s.drawPending(); if (tag) s.labels.push(tag); if (group) s.closeOrder(band); }
      else if (!had) { lost += left.length; sheets[sheets.length - 1] = new Sheet(w, h, m, blocks); break; }
      todo = left;
      if (todo.length) { if (one || sheets.length >= maxSheets) return [sheets, lost + todo.length]; sheets.push(new Sheet(w, h, m, blocks)); }
    }
  }
  return [sheets.filter(s => s.items.length), lost];
}
const SORTS = [u => Math.max(u.w, u.h), u => u.area, u => Math.min(u.w, u.h)];
const sorted = (us, f) => [...us].sort((a, b) => f(b) - f(a) || b.area - a.area || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
const POL = [['bottom', PREF[0]], ['bottom', PREF[1]], ['bottom', PREF[2]], ['top', PREF[0]]];
const manyOf = (units) => new Set(units.map(u => u.key)).size, plans = (rotate, units) => (manyOf(units) > 1 ? SORTS : SORTS.slice(0, 1)).flatMap(f => (rotate ? POL : POL.slice(0, 1)).map(p => [f, p]));
const rng = (s) => () => { s = s + 0x6d2b79f5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const tidy = () => { let n = 0; for (const m of NFP.values()) n += m.size; if (n > 5000) NFP = new Map(); };
/* đổi ngẫu nhiên một chút: tráo thứ tự 2 hình hoặc đổi hướng ưu tiên của vài hình liền nhau */
function nudge(us, rnd, many, rotate) {
  const q = [...us], a = Math.floor(rnd() * q.length);
  if (!rotate || (many && rnd() < .5)) { const b = Math.floor(rnd() * q.length); [q[a], q[b]] = [q[b], q[a]]; }
  else { const n = 1 + Math.floor(rnd() * Math.min(8, q.length)), pref = PREF[Math.floor(rnd() * 3)]; for (let i = a; i < Math.min(q.length, a + n); i++) q[i] = { ...q[i], pref }; }
  return q;
}
const FIND_MS = 9000, TIGHT_MS = 4000;     // thời gian tìm thêm tối đa
function bestPack(orders, w, h, m, blocks, rotate, ms = 9000, tick = () => { }) {
  const t0 = Date.now(), less = (a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]; let best = null, last = 0;
  const run = (os, p) => { const t = Date.now(), [s, lost] = pack(os, w, h, m, blocks, p, rotate); last = Date.now() - t; return { sc: [lost, s.length, s.length ? s[s.length - 1].bottom() : 0], s, lost, os, p }; };
  for (const [f, p] of plans(rotate, orders.flatMap(o => o.units))) { const r = run(orders.map(o => ({ ...o, units: sorted(o.units, f) })), p); if (!best || less(r.sc, best.sc) < 0) best = r; if (Date.now() - t0 > ms) break; }
  const rnd = rng(11), many = orders.map(o => manyOf(o.units) > 1), can = orders.map((o, i) => i).filter(i => orders[i].units.length > 1 && (rotate || many[i])), t1 = Date.now(), lim = Math.min(TIGHT_MS, 100 * orders.reduce((a, o) => a + o.units.length, 0)); let cur = best;
  while (can.length && !best.lost && Date.now() - t1 + last < lim) {
    tidy(); tick((Date.now() - t1) / lim); const i = can[Math.floor(rnd() * can.length)], r = run(cur.os.map((o, j) => j === i ? { ...o, units: nudge(o.units, rnd, many[i], rotate) } : o), cur.p); if (less(r.sc, cur.sc) <= 0) cur = r; if (less(r.sc, best.sc) < 0) best = r;
  }
  return [best.s, best.lost];
}
/* xếp dãy hình vào đúng 1 tấm -> [diện tích không vừa, tấm]; dừng sớm khi vượt limit */
function oneSheet(us, w, h, m, blocks, p, rotate, flip, limit = 1e15) {
  const s = flip ? new Sheet(h, w, m, blocks.map(([x, y, a, b]) => [y, x, b, a])) : new Sheet(w, h, m, blocks), dead = new Set(); let lost = 0;
  for (const u of us) if (dead.has(u.key) || !placeOne(s, u, p, 0, !rotate, flip)) { dead.add(u.key); lost += Math.max(u.area, .01); if (lost > limit) break; }
  return [lost, s];
}
/* số bộ nhiều nhất vừa 1 tấm: dò nhanh, thử mọi kiểu hàng và cột, rồi tìm thêm bằng cách đổi dần */
function maxSets(set, w, h, m, blocks, rotate, limit, tick = () => { }) {
  const A = set.reduce((a, u) => a + u.area, 0), full = Math.max(1, Math.floor((w - 2 * m) * (h - 2 * m) / Math.max(A, 1))), cap = Math.min(limit, full), t0 = Date.now(), kinds = manyOf(set), many = kinds > 1; let best = 0, sheet = null, pool = [];
  const seq = (n, f) => { const us = []; for (let q = 0; q < n; q++) us.push(...set); return sorted(us, f); }, fit = (n, [f, p, flip], lim) => oneSheet(seq(n, f), w, h, m, blocks, p, rotate, flip, lim);
  { const P = [SORTS[0], POL[0], false]; let hi = cap + 1, n = cap === limit ? cap : (cap + 1) >> 1 || 1; while (hi - best > 1) { const [lost, s] = fit(n, P, 0); if (lost) hi = n; else { best = n; sheet = s; } n = (best + hi) >> 1; } }
  const P = []; for (const f of many ? SORTS : SORTS.slice(0, 1)) for (const ks of rotate ? PREF : [ALL]) for (const how of ['bottom', 'top']) for (const flip of kinds <= 12 ? [false, true] : [false]) P.push([f, [how, ks], flip]);
  for (const q of P) { if (best >= cap || (best && Date.now() - t0 > FIND_MS * .6)) break; tidy(); tick((Date.now() - t0) / FIND_MS); let r; while (best < cap && !(r = fit(best + 1, q))[0]) { best++; sheet = r[1]; pool = []; } if (r) pool.push([r[0], ...q]); }
  if (rotate && set.length === 1 && best && best < Math.min(cap, 24)) {   // ít hình to: cụm ngang - cụm dọc - cụm ngang, thử lần lượt mọi cỡ cụm
    let again = true; while (again && best < Math.min(cap, 24)) {
      again = false; const n = best + 1;
      q: for (let b = 1; b < n; b++) for (let a = 0; a + b <= n; a++) for (const first of [0, 1]) for (const how of ['bottom', 'top']) for (const flip of [false, true]) {
        if (Date.now() - t0 > FIND_MS * .8) break q; tick((Date.now() - t0) / FIND_MS); const us = Array.from({ length: n }, (_, i) => ({ ...set[0], pref: PREF[1 + (first ^ (i >= a && i < a + b))] })), [lost, s] = oneSheet(us, w, h, m, blocks, [how, ALL], rotate, flip, 0);
        if (!lost) { best = n; sheet = s; again = true; break q; }
      }
    }
  }
  const rnd = rng(7);
  while (best && best < cap && pool.length && (rotate || many) && Date.now() - t0 < FIND_MS) {
    tidy(); pool.sort((a, b) => a[0] - b[0]); const [, f, p, flip] = pool[Math.floor(rnd() ** 2 * Math.min(6, pool.length))]; let us = seq(best + 1, f), [c, s] = fit(best + 1, [f, p, flip]), stay = 0;
    while (c && stay < 40 && Date.now() - t0 < FIND_MS) { const q = nudge(us, rnd, many, rotate), [d, z] = oneSheet(q, w, h, m, blocks, p, rotate, flip, c); stay = d < c ? 0 : stay + 1; if (d <= c) { us = q; c = d; s = z; } tick((Date.now() - t0) / FIND_MS); }
    if (!c) { best++; sheet = s; }
  }
  return [best, sheet];
}

/* ---- đo lại bằng hình học thật ---- */
const placeRing = (r, p, it) => r.map(([x, y]) => { const q = rotPt(x, y, p.k, it.w, it.h); return [q[0] + p.x, q[1] + p.y]; });
const inside = (x, y, rings) => { let c = false; for (const r of rings) for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > y) !== (r[j][1] > y) && x < (r[j][0] - r[i][0]) * (y - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; };
const ptSeg = (px, py, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy, t = L ? Math.max(0, Math.min(1, ((px - a[0]) * dx + (py - a[1]) * dy) / L)) : 0; return Math.hypot(px - a[0] - t * dx, py - a[1] - t * dy); };
const cross = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
const segDist = (a, b, c, d) => (cross(a, b, c) > 0) !== (cross(a, b, d) > 0) && (cross(c, d, a) > 0) !== (cross(c, d, b) > 0) ? 0 : Math.min(ptSeg(a[0], a[1], c, d), ptSeg(b[0], b[1], c, d), ptSeg(c[0], c[1], a, b), ptSeg(d[0], d[1], a, b));
const bbox = (rs) => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const r of rs) for (const [x, y] of r) { if (x < a) a = x; if (y < b) b = y; if (x > c) c = x; if (y > d) d = y; } return [a, b, c, d]; };
function pairDist(A, B, far) {           // khoảng cách 2 bộ vòng, bỏ qua đoạn xa hơn far
  let m = far; const bb = bbox(B), near = []; for (const r of A) for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const a = r[j], b = r[i]; if (Math.max(a[0], b[0]) > bb[0] - far && Math.min(a[0], b[0]) < bb[2] + far && Math.max(a[1], b[1]) > bb[1] - far && Math.min(a[1], b[1]) < bb[3] + far) near.push([a, b]); }
  if (!near.length) return m; const nb = bbox(near);
  for (const r of B) for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const c = r[j], d = r[i], x0 = Math.min(c[0], d[0]) - m, x1 = Math.max(c[0], d[0]) + m, y0 = Math.min(c[1], d[1]) - m, y1 = Math.max(c[1], d[1]) + m; if (x1 < nb[0] || x0 > nb[2] || y1 < nb[1] || y0 > nb[3]) continue;
    for (const [a, b] of near) { if ((a[0] < x0 && b[0] < x0) || (a[0] > x1 && b[0] > x1) || (a[1] < y0 && b[1] < y0) || (a[1] > y1 && b[1] > y1)) continue; const q = segDist(a, b, c, d); if (q < m) { m = q; if (!m) return 0; } }
  }
  return m;
}
const MARK = 10, TEXT = 7;
function finish(lay) {
  for (const sh of lay.sheets) {
    const G = sh.items.map(p => { const it = lay.items[p.key], c = it.cuts.map(r => placeRing(r, p, it)), q = it.print.map(r => placeRing(r, p, it)), a = bbox(c), b = bbox(q); return { c, q, a, b, u: [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])] }; });
    const rect = (x, y, s) => [[[x, y], [x + s, y], [x + s, y + s], [x, y + s]]], hits = (g, x, y, s) => { const u = g.u; if (u[2] < x || u[0] > x + s || u[3] < y || u[1] > y + s) return false; const r = rect(x, y, s); return [g.c, g.q].some(R => pairDist(R, r, .01) <= 0 || inside(x + s / 2, y + s / 2, R) || R.some(v => inside(v[0][0], v[0][1], r))); };
    let low = 0; for (const g of G) low = Math.max(low, g.u[3]); for (const t of sh.labels) low = Math.max(low, t.y + t.h);
    let H = lay.h; const M = MARK + 1, cx = [0, lay.w - M];
    if (lay.set.trim) { H = Math.min(H, Math.max(50, Math.ceil((low + lay.set.margin_mm - .01) / 10) * 10)); while (H < lay.h && G.some(g => cx.some(x => hits(g, x, H - M, M)))) H = Math.min(lay.h, H + 5); }
    sh.h = H; const bad = new Set(); let gap = null;
    G.forEach((g, i) => { if (g.u[0] < -.01 || g.u[1] < -.01 || g.u[2] > lay.w + .01 || g.u[3] > H + .01 || [0, lay.w - MARK].some(x => [0, H - MARK].some(y => hits(g, x, y, MARK)))) bad.add(i); });
    const ix = G.map((_, i) => i).sort((a, b) => G[a].u[0] - G[b].u[0]);
    for (let a = 0; a < ix.length; a++) for (let b = a + 1; b < ix.length; b++) {
      const A = G[ix[a]], B = G[ix[b]]; if (B.u[0] > A.u[2] + 6) break; if (B.u[1] > A.u[3] + 6 || A.u[1] > B.u[3] + 6) continue;
      const d = pairDist(A.c, B.c, 6); if (d < 6) gap = gap === null ? d : Math.min(gap, d);
      const over = d < .05 || pairDist(A.q, B.q, .01) <= 0 || inside(A.c[0][0][0], A.c[0][0][1], B.c) || inside(B.c[0][0][0], B.c[0][0][1], A.c); if (over) { bad.add(ix[a]); bad.add(ix[b]); }
    }
    sh.bad = [...bad].sort((a, b) => a - b); sh.gap = gap === null ? null : +gap.toFixed(2);
    sh.cover = +(100 * sh.items.reduce((s, p) => s + lay.items[p.key].area, 0) / (lay.w * H)).toFixed(1);
  }
  return lay;
}
