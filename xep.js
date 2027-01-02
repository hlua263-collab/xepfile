/* Xếp hình theo đường viền thật: lấp ngang trước, từ trên xuống. Mỗi hình là các đoạn ô trên từng hàng lưới. */
'use strict';
let WIDE = 0;     // số ô chừa thêm giữa hình của 2 đơn khác nhau, build đặt
const rectStamp = (w, h) => { const q = [0, w]; return { w, h, rows: Array(h).fill(q), ox: 0, oy: 0 }; };
let NFP = new Map();
/* vị trí tương đối làm t chạm st: theo hàng, các đoạn [từ, đến) lệch gốc (tw-1, th-1) */
function nfp(st, t) { let m = NFP.get(st), r; if (!m) NFP.set(st, m = new Map()); if (!(r = m.get(t))) m.set(t, r = nfpOf(st, t)); return r; }
function nfpOf(st, t) {
  let r;
  const W = st.w + t.w, H = st.h + t.h - 1, D = new Int32Array(W * H), ox = t.w - 1, oy = t.h - 1;
  for (let i = 0; i < st.h; i++) {
    const A = st.rows[i]; if (!A.length) continue;
    for (let j = 0; j < t.h; j++) { const B = t.rows[j], o = (i - j + oy) * W + ox; for (let p = 0; p < A.length; p += 2) for (let q = 0; q < B.length; q += 2) { D[o + A[p] - B[q + 1] + 1]++; D[o + A[p + 1] - B[q]]--; } }
  }
  r = [];
  for (let y = 0; y < H; y++) { const q = []; for (let x = 0, s = 0; x < W; x++) { const v = s; s += D[y * W + x]; if (!v && s) q.push(x); else if (v && !s) q.push(x); } r.push(q); }
  return r;
}
/* lưới hình nở thêm WIDE ô về mọi phía, gốc lùi lại đúng WIDE ô */
const FAT = new Map();
function fatStamp(t) {
  let r = FAT.get(t); if (r) return r; const R = WIDE, rows = [];
  for (let y = 0; y < t.h + 2 * R; y++) {
    const A = []; for (let d = -R; d <= R; d++) { const q = t.rows[y - R + d]; if (!q) continue; const e = Math.floor(Math.sqrt(R * R - d * d)); for (let i = 0; i < q.length; i += 2) A.push([q[i] + R - e, q[i + 1] + R + e]); }
    A.sort((a, b) => a[0] - b[0]); const o = []; for (const [a, b] of A) if (o.length && a <= o[o.length - 1]) o[o.length - 1] = Math.max(o[o.length - 1], b); else o.push(a, b); rows.push(o);
  }
  r = { w: t.w + 2 * R, h: t.h + 2 * R, rows, ox: 0, oy: 0 }; FAT.set(t, r); return r;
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
  at(x, y) { return this.ok && x >= 0 && y >= 0 && x < this.c && y < this.r && (this.b[y * this.n + (x >> 5)] >>> (x & 31) & 1) === 1; }
  findCol() { if (!this.ok) return null; for (let w = 0; w < this.n; w++) { let v = 0; for (let k = w; k < this.b.length; k += this.n) v |= this.b[k]; if (v) { const b = v & -v; for (let y = 0; y < this.r; y++) if (this.b[y * this.n + w] & b) return [w * 32 + 31 - Math.clz32(b), y]; } } return null; }
  find() { if (!this.ok) return null; for (; this.y < this.r; this.y++) { const o = this.y * this.n; for (let w = 0; w < this.n; w++) { const v = this.b[o + w]; if (v) return [w * 32 + 31 - Math.clz32(v & -v), this.y]; } } return null; }
}
class Sheet {
  constructor(w, h, m, blocks) {
    this.w = w; this.h = h; this.m = m; this.W = Math.floor((w - 2 * m) / RES); this.H = Math.floor((h - 2 * m) / RES); this.solid = []; this.owner = []; this.maps = new Map(); this.use(0);     // owner: số đơn của từng hình, null là ô chừa sẵn; maps: chỗ trống theo từng đơn
    for (const [x, y, bw, bh] of blocks) { const a = Math.max(0, Math.floor((x - m) / RES)), b = Math.max(0, Math.floor((y - m) / RES)), c = Math.min(this.W, Math.ceil((x + bw - m) / RES)), d = Math.min(this.H, Math.ceil((y + bh - m) / RES)); if (c > a && d > b) { this.solid.push([rectStamp(c - a, d - b), a, b]); this.owner.push(null); } }
    this.items = []; this.labels = []; this.lines = []; this.boxes = []; this.edge = new Int32Array(this.W); this.pending = null;
  }
  use(o) { this.cur = o; this.free = this.maps.get(o); if (!this.free) this.maps.set(o, this.free = new Map()); }
  /* hình của đơn khác thì chừa rộng thêm WIDE ô */
  piece(f, [t, x, y], own, who) { if (WIDE && own !== null && own !== who) f.block(fatStamp(t), x - WIDE, y - WIDE); else f.block(t, x, y); }
  map(t) { let f = this.free.get(t); if (!f) { f = new Free(this.W, this.H, t); this.solid.forEach((s, i) => this.piece(f, s, this.owner[i], this.cur)); this.free.set(t, f); } return f; }
  find(t) { return this.map(t).find(); }
  put(t, x, y, order = null) { const s = [t, x, y]; this.solid.push(s); this.owner.push(order); this.boxes.push([x, y, x + t.w, y + t.h]); for (const [o, m] of this.maps) for (const f of m.values()) this.piece(f, s, order, o); }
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
    this.maps.clear(); this.use(this.cur);
    for (let a = 0; a < W;) { let b = a; while (b < W && this.edge[b] === this.edge[a]) b++; this.solid.push([rectStamp(b - a, Math.min(this.H, this.edge[a])), a, 0]); this.owner.push(null); a = b; }
  }
  drawPending() { if (this.pending) { this.lines.push(this.pending); this.pending = null; } }
  bottom() { return this.m + this.boxes.reduce((a, q) => Math.max(a, q[3]), 0) * RES; }
}
const ALL = [0, 90, 180, 270], PREF = [ALL, [0, 180], [90, 270]];     // độ
const stampOf = (u, a) => { a = ((a % 360) + 360) % 360; let t = u.T.get(a); if (!t) u.T.set(a, t = stampAt(u.outer, u.w, u.h, a)); return t; };
const TT = new Map();                    // hình lật chéo, dùng khi xếp theo cột
function flipStamp(t) {
  let r = TT.get(t); if (r) return r; const g = new Uint8Array(t.w * t.h), rows = []; t.rows.forEach((q, j) => { for (let p = 0; p < q.length; p += 2) for (let i = q[p]; i < q[p + 1]; i++) g[i * t.h + j] = 1; });
  for (let j = 0; j < t.w; j++) { const q = []; for (let i = 0, on = 0; i <= t.h; i++) { const v = i < t.h && g[j * t.h + i]; if (v && !on) { q.push(i); on = 1; } else if (!v && on) { q.push(i); on = 0; } } rows.push(q); }
  r = { w: t.h, h: t.w, rows }; TT.set(t, r); return r;
}
const grid = (u, a, flip) => flip ? flipStamp(stampOf(u, a)) : stampOf(u, a);
function putAt(s, u, a, x, y, order, flip) {
  const o = stampOf(u, a), [cx, cy] = flip ? [y, x] : [x, y]; s.put(grid(u, a, flip), x, y, order);
  s.items.push({ key: u.key, k: (((a % 360) + 360) % 360) / 90, x: +(s.m + cx * RES - o.ox).toFixed(3), y: +(s.m + cy * RES - o.oy).toFixed(3), order });
}
/* thử các hướng ưu tiên trước, hết chỗ mới thử các hướng còn lại */
function placeOne(s, u, [how, ks], order, lock, flip) {
  for (const set of lock ? [[0]] : (u.pref || ks) === ALL ? [ALL] : [u.pref || ks, ALL]) {
    let best = null;
    for (const k of set) {
      const t = grid(u, k, flip), p = s.find(t); if (!p) continue;
      const a = how === 'bottom' ? p[1] + t.h : p[1], b = how === 'bottom' ? p[0] : p[0] + t.w;
      if (!best || a < best.a || (a === best.a && (b < best.b || (b === best.b && k < best.k)))) best = { a, b, k, p };
    }
    if (best) { putAt(s, u, best.k, ...best.p, order, flip); return true; }
  }
  return false;
}
/* ---- hàng lồng hàng cho hình cùng loại: cả hàng cùng hướng, hàng sau lật 180 độ và chui vào khe hàng trước ---- */
function reach(st, t) {                  // với mỗi độ lệch ngang: phải xuống bao nhiêu ô thì t không còn chạm st
  const N = nfpOf(st, t), top = new Int32Array(st.w + t.w).fill(-1e6), oy = t.h - 1; N.forEach((q, y) => { for (let i = 0; i < q.length; i += 2) top.fill(y + 1 - oy, q[i], q[i + 1]); });
  const q = N[oy]; return { top, ox: t.w - 1, side: q.length ? q[q.length - 1] - (t.w - 1) : 1 };
}
const fold = (e, P) => { const f = new Int32Array(P).fill(-1e6); for (let i = 0; i < e.top.length; i++) { const s = (((i - e.ox) % P) + P) % P; if (e.top[i] > f[s]) f[s] = e.top[i]; } return f; };
const lows = (f, n) => { const a = Array.from(f, (h, s) => [Math.max(0, h), s]).sort((p, q) => p[0] - q[0] || p[1] - q[1]), r = []; for (const q of a) { if (r.length >= n) break; if (!r.some(z => Math.abs(z[1] - q[1]) * RES < 1.5)) r.push(q); } if (!r.some(z => !z[1])) r.push([Math.max(0, f[0]), 0]); return r; };
function lanesAt(u, a, W, H, flip, want, out) {
  const A = grid(u, a, flip), B = grid(u, a + 180, flip); if (A.w > W || A.h > H || B.w > W || B.h > H) return;
  const w = Math.max(A.w, B.w), h = Math.max(A.h, B.h), AA = reach(A, A), BB = reach(B, B), AB = reach(A, B), BA = reach(B, A), p0 = Math.max(1, AA.side, BB.side), Ps = new Set([p0]), n0 = Math.floor((W - w) / p0) + 1; if (n0 > 1) Ps.add(Math.floor((W - w) / (n0 - 1)));
  for (let q = 1.05; q < 2.05; q += .05) if (n0 > 2 && p0 * q < W - w) Ps.add(Math.round(p0 * q));
  for (const P of Ps) {
    const fa = fold(AA, P), fb = fold(BB, P), f1 = fold(AB, P), f2 = fold(BA, P), one = lows(fa, 8), l1 = lows(f1, 10), l2 = lows(f2, 10), test = (seq) => {
      for (const p of [0, P >> 1]) { let y = 0, n = 0, i = 0, x = p, low = 0; while (y + h <= H && n < want) { if (x <= W - w) n += Math.floor((W - w - x) / P) + 1; low = y + h; const [dy, dx] = seq[i++ % seq.length]; y += dy; x = (x + dx) % P; } if (n) out.push({ u, a, flip, P, p, seq, n: Math.min(n, want), low }); }
    };
    /* khoảng lặp D phải đủ để mọi hàng cách nhau 1, 2, 3... lượt đều không chạm */
    const clear = (D, s, rules) => { for (let ok = false; !ok;) { ok = true; for (const [f, x0, y0] of rules) for (let j = 1; y0 + j * D < h; j++) { const v = Math.ceil((f[(x0 + j * s) % P] - y0) / j); if (v > D) { D = v; ok = false; } } } return D; };
    for (const [y, x] of one) test([[clear(Math.max(1, y), x, [[fa, 0, 0]]), x, 0]]);
    for (const [y1, x1] of l1) for (const [y2, x2] of l2) { const s = (x1 + x2) % P, D = clear(Math.max(1, y1 + y2), s, [[fa, 0, 0], [fb, 0, 0], [f1, x1, y1], [f2, P - x1, -y1]]); test([[y1, x1, 180], [D - y1, x2, 0]]); }
  }
  const good = (p, q) => q.n - p.n || p.low - q.low; out.sort(good); if (out.length > 60) out.length = 60;
}
/* thử mọi góc, trả về các cách tốt nhất */
function lanes(u, W, H, rotate, want, ms, tick = () => { }) {
  const t0 = Date.now(), all = [], seen = new Set(), go = (a) => { a = ((a % 180) + 180) % 180; if (seen.has(a)) return; seen.add(a); for (const flip of [false, true]) { const o = []; lanesAt(u, a, flip ? H : W, flip ? W : H, flip, want, o); all.push(...o.slice(0, 8)); } tick((Date.now() - t0) / ms); };
  const rank = () => all.sort((p, q) => q.n - p.n || p.low / (p.flip ? W : H) - q.low / (q.flip ? W : H)); if (!rotate) return [];
  for (const [from, step] of [[0, 90], [45, 90], [15, 15], [5, 5]]) for (let a = from; a < 180; a += step) { if (Date.now() - t0 > ms) break; go(a); }
  for (const c of rank().slice(0, 12).map(c => c.a)) for (const d of [-2, -1, 1, 2]) { if (Date.now() - t0 > ms * 1.3) break; go(c + d); }
  return rank();
}
/* dựng tấm thật theo cách đã chọn, bỏ chỗ vướng ô góc, rồi lấp nốt chỗ trống */
function layLanes(c, w, h, m, blocks, want, gx, gy, fill = true) {
  const { u, a, flip, P, seq } = c, s = blank(w, h, m, blocks, flip); let y = gy, x = c.p, i = 0, turnB = 0;
  const A = grid(u, a, flip), B = grid(u, a + 180, flip), ww = Math.max(A.w, B.w), hh = Math.max(A.h, B.h);
  while (y + hh <= s.H && s.items.length < want) { const t = turnB ? B : A, f = s.map(t); for (let q = x + gx; q + ww <= s.W && s.items.length < want; q += P) if (f.at(q, y)) putAt(s, u, a + turnB, q, y, 0, flip); const [dy, dx, b] = seq[i++ % seq.length]; y += dy; x = (x + dx) % P; turnB = b; }
  if (fill) { const v = { ...u, pref: [a, a + 180] }; while (s.items.length < want && placeOne(s, v, ['bottom', ALL], 0, false, flip)); } return s;
}
const blank = (w, h, m, blocks, flip) => flip ? new Sheet(h, w, m, blocks.map(([x, y, a, b]) => [y, x, b, a])) : new Sheet(w, h, m, blocks);
function pack(orders, w, h, m, blocks, pol, rotate, one, band = 5, maxSheets = 99) {
  const sheets = [new Sheet(w, h, m, blocks)], group = orders.length > 1; let lost = 0;
  for (let oi = 0; oi < orders.length; oi++) {
    let todo = orders[oi].units;
    while (todo.length) {
      const s = sheets[sheets.length - 1]; s.use(oi); const n0 = s.items.length, had = s.items.length > 0; let left = [], tag = null, ok = true;
      if (orders[oi].label) {
        const [text, lw, lh] = orders[oi].label, t = rectStamp(Math.ceil((lw + 2) / RES), Math.ceil((lh + 2) / RES)), p = s.find(t);
        if (!p) { ok = false; left = todo; } else { s.put(t, p[0], p[1]); s.free.delete(t); tag = { text, x: m + p[0] * RES + 1, y: m + p[1] * RES + 1, w: lw, h: lh, order: oi }; }
      }
      if (ok) { const dead = new Set(); for (const u of todo) if (dead.has(u.key) || !placeOne(s, u, pol, oi, !rotate)) { if (one) return [sheets, 1]; dead.add(u.key); left.push(u); } }
      if (s.items.length > n0) { s.drawPending(); if (tag) s.labels.push(tag); if (group && band) s.closeOrder(band); }
      else if (!had) { lost += left.length; sheets[sheets.length - 1] = new Sheet(w, h, m, blocks); break; }
      todo = left;
      if (todo.length) { if (one || sheets.length >= maxSheets) return [sheets, lost + todo.length]; sheets.push(new Sheet(w, h, m, blocks)); }
    }
  }
  return [sheets.filter(s => s.items.length), lost];
}
const SORTS = [u => Math.max(u.w, u.h), u => u.area, u => Math.min(u.w, u.h)];     // hình cùng loại luôn đứng liền nhau
const sorted = (us, f) => [...us].sort((a, b) => f(b) - f(a) || b.area - a.area || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
const POL = [['bottom', PREF[0]], ['bottom', PREF[1]], ['bottom', PREF[2]], ['top', PREF[0]]];
const manyOf = (units) => new Set(units.map(u => u.key)).size, plans = (rotate, units) => (manyOf(units) > 1 ? SORTS : SORTS.slice(0, 1)).flatMap(f => (rotate ? POL : POL.slice(0, 1)).map(p => [f, p]));
const rng = (s) => () => { s = s + 0x6d2b79f5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const tidy = () => { let n = 0; for (const m of NFP.values()) n += m.size; if (n > 5000) NFP = new Map(); };
/* đổi ngẫu nhiên một chút: tráo thứ tự 2 hình hoặc đổi hướng ưu tiên của vài hình liền nhau */
function nudge(us, rnd, many, rotate) {
  const q = [...us], own = us.find(u => u.own)?.own, a = Math.floor(rnd() * q.length);
  if (!rotate || (many && rnd() < .5)) { const b = Math.floor(rnd() * q.length); [q[a], q[b]] = [q[b], q[a]]; }
  else { const n = 1 + Math.floor(rnd() * Math.min(8, q.length)), z = Math.floor(rnd() * (own ? 5 : 3)); for (let i = a; i < Math.min(q.length, a + n); i++) q[i] = { ...q[i], pref: PREF[z] || q[i].own || ALL }; }
  return q;
}
const TIGHT_MS = 7000;     // thời gian tìm thêm tối đa
/* góc hợp nhất của từng loại hình -> u.own */
function ownAngles(units, w, h, m, rotate, ms) {
  const K = [...new Map(units.map(u => [u.key, u])).values()], own = new Map(); if (!rotate || K.length > 40) return own; const W = Math.floor((w - 2 * m) / RES), H = Math.floor((h - 2 * m) / RES);
  for (const u of K) { const c = lanes(u, W, H, true, 1e9, ms / K.length)[0]; if (c) own.set(u.key, { c, ang: [c.a, c.a + 180] }); } return own;
}
const withOwn = (us, own, use) => own.size ? us.map(u => own.has(u.key) ? { ...u, own: own.get(u.key).ang, ...(use ? { pref: own.get(u.key).ang } : {}) } : u) : us;
/* nhiều loại hình: mỗi loại xếp thành các hàng lồng nhau, hết loại này tới loại kia, hình lẻ lấp vào chỗ trống */
function layKinds(us, own, w, h, m, blocks) {
  const s = blank(w, h, m, blocks, false), K = new Map(); let y0 = 0, lost = 0, bot = 0; for (const u of us) K.has(u.key) ? K.get(u.key).n++ : K.set(u.key, { u, n: 1 }); const rest = [];
  for (const { u, n } of K.values()) {
    const o = own.get(u.key)?.c; let left = n; if (o && !o.flip) {
      const { a, P, seq } = o, st = [stampOf(u, a), stampOf(u, a + 180)], ww = Math.max(st[0].w, st[1].w); let x = o.p, i = 0, b = 0, y = y0;
      for (; ;) {
        const t = st[b ? 1 : 0], f = s.map(t), xs = []; for (let q = x; q + ww <= s.W; q += P) xs.push(q); if (!xs.length || xs.length > left) break;
        while (y + t.h <= s.H && !xs.every(q => f.at(q, y))) y++; if (y + t.h > s.H) break; for (const q of xs) putAt(s, u, a + b, q, y, 0, false); left -= xs.length; bot = Math.max(bot, y + t.h); y0 = y; const [, dx, z] = seq[i++ % seq.length]; x = (x + dx) % P; b = z;
      }
    }
    for (let q = 0; q < left; q++) rest.push({ ...u, pref: own.get(u.key)?.ang });
  }
  const dead = new Set(); for (const u of sorted(rest, SORTS[0])) if (dead.has(u.key) || !placeOne(s, u, ['bottom', ALL], 0, false, false)) { dead.add(u.key); lost += Math.max(u.area, .01); } return [lost, s];
}
function bestPack(orders, w, h, m, blocks, rotate, ms = 9000, tick = () => { }, band = 5) {
  const t0 = Date.now(), less = (a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]; let best = null, last = 0;
  const U = orders.flatMap(o => o.units), own = ownAngles(U, w, h, m, rotate, Math.min(3000, 60 * U.length)); if (own.size) orders = orders.map(o => ({ ...o, units: withOwn(o.units, own) }));
  const run = (os, p) => { const t = Date.now(), [s, lost] = pack(os, w, h, m, blocks, p, rotate, false, band); last = Date.now() - t; return { sc: [lost, s.length, s.length ? s[s.length - 1].bottom() : 0], s, lost, os, p }; };
  for (const [f, p] of plans(rotate, orders.flatMap(o => o.units))) { const r = run(orders.map(o => ({ ...o, units: sorted(o.units, f) })), p); if (!best || less(r.sc, best.sc) < 0) best = r; if (Date.now() - t0 > ms) break; }
  if (own.size) for (const f of SORTS) for (const how of ['bottom', 'top']) { if (Date.now() - t0 > ms) break; const r = run(orders.map(o => ({ ...o, units: withOwn(sorted(o.units, f), own, true) })), [how, ALL]); if (less(r.sc, best.sc) < 0) best = r; }
  const rnd = rng(11), many = orders.map(o => manyOf(o.units) > 1), can = orders.map((o, i) => i).filter(i => orders[i].units.length > 1 && (rotate || many[i])), t1 = Date.now(), lim = Math.min(TIGHT_MS, 100 * orders.reduce((a, o) => a + o.units.length, 0)); let cur = best;
  while (can.length && !best.lost && Date.now() - t1 + last < lim) {
    tidy(); tick((Date.now() - t1) / lim); const i = can[Math.floor(rnd() * can.length)], r = run(cur.os.map((o, j) => j === i ? { ...o, units: nudge(o.units, rnd, many[i], rotate) } : o), cur.p); if (less(r.sc, cur.sc) <= 0) cur = r; if (less(r.sc, best.sc) < 0) best = r;
  }
  if (orders.length === 1 && !orders[0].label && own.size > 1 && !best.lost && best.s.length === 1) for (const f of SORTS) { const [lost, s] = layKinds(sorted(orders[0].units, f), own, w, h, m, blocks); if (!lost && s.bottom() < best.sc[2]) best = { ...best, s: [s], sc: [0, 1, s.bottom()] }; }
  if (orders.length === 1 && !orders[0].label && own.size === 1 && !best.lost && best.s.length === 1) {     // 1 loại hình: thử hàng lồng hàng cho ngắn nhất
    const u = U[0], n = U.length; for (const c of lanes(u, Math.floor((w - 2 * m) / RES), Math.floor((h - 2 * m) / RES), true, n, 1500).filter(c => !c.flip && c.n >= n).slice(0, 8)) for (const gy of [0, 2]) { const s = layLanes(c, w, h, m, blocks, n, 0, gy); if (s.items.length === n && s.bottom() < best.sc[2]) best = { ...best, s: [s], sc: [0, 1, s.bottom()] }; }
  }
  return [best.s, best.lost];
}
/* xếp dãy hình vào đúng 1 tấm -> [diện tích không vừa, tấm]; dừng sớm khi vượt limit */
function oneSheet(us, w, h, m, blocks, p, rotate, flip, limit = 1e15) {
  const s = blank(w, h, m, blocks, flip), dead = new Set(); let lost = 0;
  for (const u of us) if (dead.has(u.key) || !placeOne(s, u, p, 0, !rotate, flip)) { dead.add(u.key); lost += Math.max(u.area, .01); if (lost > limit) break; }
  return [lost, s];
}
/* ---- xếp gọn hàng: hình cùng cỡ thành ô thẳng cột hoặc thẳng hàng, cỡ lớn trước, cỡ nhỏ vào phần còn lại ---- */
function trimAngle(u) {                  // góc cho khung bao nhỏ nhất, hình thoi thành vuông
  const B = (a) => { const t = turn(a / 90, u.w, u.h); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const r of u.outer) for (const [x, y] of r) { const X = x * t.c - y * t.s, Y = x * t.s + y * t.c; if (X < x0) x0 = X; if (X > x1) x1 = X; if (Y < y0) y0 = Y; if (Y > y1) y1 = Y; } return [x1 - x0, y1 - y0]; };
  let best = 0, [bw, bh] = B(0), m = bw * bh * .96; for (let a = 1; a < 90; a++) { const [w, h] = B(a); if (w * h < m) { m = w * h; best = a; } } [bw, bh] = B(best); return { a: best, w: bw, h: bh };
}
function neatClasses(us) {
  const K = [...new Map(us.map(u => [u.key, u])).values()].map(u => ({ u, ...trimAngle(u) })), C = []; for (const k of K) { k.big = Math.max(k.w, k.h); k.small = Math.min(k.w, k.h); } K.sort((a, b) => b.w * b.h - a.w * a.h);
  for (const k of K) { const c = C.find(c => Math.abs(c[0].big - k.big) < .1 * c[0].big && Math.abs(c[0].small - k.small) < .1 * c[0].small); c ? c.push(k) : C.push([k]); } return C.map(c => { for (const k of c) k.n = us.filter(u => u.key === k.u.key).length; return c; });
}
/* mode 0: ô bằng nhau cho cả cỡ, 1: khung bao từng hình, 2: theo đường viền */
function neatCells(C, mode, rotate) {
  return C.map(c => [0, 1].map(o => { if (o && !rotate) return null; const q = c.map(k => { const lie = k.w >= k.h, a = !rotate ? 0 : k.a + ((lie ? 0 : 90) + o * 90), t = stampOf(k.u, a); return { u: k.u, n: k.n, a, t }; }), W = Math.max(...q.map(v => v.t.w)), H = Math.max(...q.map(v => v.t.h));
    return q.map(v => { if (mode === 2) return { ...v, box: v.t, real: v.t, dx: 0, dy: 0 }; const cw = mode ? v.t.w : W, ch = mode ? v.t.h : H, dx = (cw - v.t.w) >> 1, dy = (ch - v.t.h) >> 1, rows = Array.from({ length: ch }, (_, j) => (v.t.rows[j - dy] || []).map(x => x + dx)); return { ...v, box: rectStamp(cw, ch), real: { w: cw, h: ch, rows, ox: 0, oy: 0 }, dx, dy }; }); }));
}
/* thứ tự đặt: mỗi cột (hoặc hàng) r chỗ chỉ một mẫu, mẫu lẻ dồn về cuối */
function runOrder(cs, r, last) {
  const left = cs.map(c => c.n), out = []; if (r > 1) for (; ;) { const k = last ? left.findLastIndex(v => v >= r) : left.findIndex(v => v >= r); if (k < 0) break; for (let i = 0; i < r; i++) out.push(k); left[k] -= r; }
  left.forEach((v, k) => { while (v--) out.push(k); }); return out;
}
/* plan: mỗi cỡ {o hướng nằm 0/1, col theo cột?, p số hình đầu dùng hướng đó, fl lật 180 độ theo mẫu, br mỗi mẫu một hàng mới, sw mẫu sau đứng cột đầu} */
function neatLay(cells, plan, w, h, m, blocks, part = 0) {     // part 1: cỡ nhỏ hết chỗ thì thôi, 2: cỡ lớn cũng vậy
  const s = blank(w, h, m, blocks, false), base = s.solid.slice(), maps = new Map(), done = []; s.area = 0;
  const map = (c) => { let f = maps.get(c.box); if (!f) { f = new Free(s.W, s.H, c.real); for (const q of base) f.block(...q); f.t = c.box; for (const q of done) f.block(...q); maps.set(c.box, f); } return f; };
  for (let i = 0; i < cells.length; i++) {
    const { o, col, p, fl, br, sw } = plan[i], c0 = (cells[i][o] || cells[i][0])[0], r = col ? Math.floor(s.H / c0.box.h) : Math.floor(s.W / c0.box.w), seq = runOrder(cells[i][0], p < 1e9 || i === 0 ? r : 0, sw); let from = 0, low = 0, prev = -1;
    for (let z = 0; z < seq.length; z++) {
      const k = seq[z], turned = !(z < p), way = cells[i][turned ? 1 - o : o] || cells[i][0], c0 = way[k], c = fl >> (k + (turned ? 2 : 0)) & 1 && c0.back ? c0.back : c0; if (br && k !== prev) { from = low; prev = k; }
      const f = map(c); f.y = br ? from : 0; const q = col ? f.findCol() : f.find(); if (!q) { if (part > 1 || part && i) break; return null; } const [x, y] = q; s.area += c.u.area; low = Math.max(low, y + c.box.h); done.push([c.box, x, y]); for (const g of maps.values()) g.block(c.box, x, y); putAt(s, c.u, c.a, x + c.dx, y + c.dy, 0, false);
    }
    maps.clear();
  }
  return s;
}
/* các cách nằm đem thử của từng cỡ */
function neatWays(C, mode, rotate, w, h, m) {
  const N = C[0].reduce((a, k) => a + k.n, 0), H = (h - 2 * m) / RES, W = (w - 2 * m) / RES, cells = neatCells(C, mode, rotate); if (mode === 2 && rotate) for (const c of cells) for (const way of c) if (way) for (const v of way) { const t = stampOf(v.u, v.a + 180); v.back = { ...v, a: v.a + 180, t, box: t, real: t }; }
  const opts = C.map((c, i) => {
    const r = [], F = mode === 2 && rotate && !i ? (c.length > 1 ? 16 : 5) : 1; if (i > 2) return [{ o: 0, col: 0, p: 1e9, fl: 0, br: 0 }];
    for (const o of rotate ? [0, 1] : [0]) for (const col of i ? [0, 1] : [1, 0]) {
      const n = col ? Math.floor(H / cells[i][o][0].box.h) : Math.floor(W / cells[i][o][0].box.w), P = [1e9]; if (!i && rotate && n && N <= 60) for (let p = Math.floor((N - 1) / n) * n; p > 0; p -= n) P.push(p);
      for (const p of P) for (let fl = 0; fl < F; fl++) for (const sw of F === 16 && p < 1e9 ? [0, 1] : [0]) for (const br of i && !col && c.length > 1 ? [1, 0] : [0]) r.push({ o, col, p, fl: F === 5 ? [0, 1, 4, 5, 0][fl] : fl, br, sw });
    } return r.sort((a, b) => (a.p < 1e9) - (b.p < 1e9));     // kiểu một hướng trước, kiểu đổi hướng giữa chừng sau
   
  });
  return [cells, opts[0], opts.slice(1).reduce((A, o) => A.flatMap(a => o.map(q => [...a, q])), [[]])];
}
/* ---- hàng nối hàng: lần lượt từng mẫu từ trái qua phải, hàng dưới theo đúng kiểu khít của hàng trên rồi đẩy sát lên ---- */
const runsOf = (us, order = 0) => { const n = new Map(); for (const u of us) { const q = n.get(u.key); q ? q.n++ : n.set(u.key, { u, n: 1, order }); } return [...n.values()]; };
/* các cách đứng trong hàng của một mẫu, ít tốn chỗ trước: [góc, góc hình kế tiếp]; hình kế tiếp quay ngược đầu nếu khít hơn */
function rowWays(u, rotate, pitch) {
  const a0 = rotate ? trimAngle(u).a : 0, out = [];
  for (const a of new Set(rotate ? [a0, a0 + 90, 0, 90] : [0])) { const A = stampOf(u, a), B = stampOf(u, a + 180), one = pitch(A, A), two = rotate ? (pitch(A, B) + pitch(B, A)) / 2 : 1e9; out.push([Math.min(one, two) * A.h, a, two < one - 1 ? a + 180 : a]); }
  return out.sort((p, q) => p[0] - q[0]).map(q => q.slice(1));
}
/* hai đơn chung một hàng thì mỗi đơn là một đoạn, đẩy lên riêng, cách nhau WIDE ô */
function fillRows(runs, ways, w, h, m, blocks, most, pitch) {
  const out = [], todo = runs.flatMap((q, k) => Array(q.n).fill(k)); let top = 0, s = null, i = 0;
  while (i < todo.length) {
    if (!s) { if (out.length >= most) return null; s = new Sheet(w, h, m, blocks); top = 0; out.push(s); }
    let best = null; const have = new Set(s.owner); have.delete(null);
    for (const odd of [0, 1]) {            // hàng bắt đầu bằng hình xuôi hay hình ngược
      const row = [], level = new Map(), up = new Map(); let j = i, last = -1, c = odd;
      for (; j < todo.length; j++, c++) {
        const k = todo[j], o = runs[k].order; if (k !== last && last >= 0) c = 0; const u = runs[k].u, a = ways[k][c % 2], t = stampOf(u, a); s.use(o); const f = s.map(t); if (!f.ok) break;
        if (!level.has(o)) level.set(o, [...have].some(q => q !== o) ? Math.min(top + WIDE, f.r - 1) : top);     // phía trên có hình của đơn khác thì hạ xuống trước rồi mới đẩy lên
        const y = level.get(o); let x = 0; for (const r of row.slice(-3)) x = Math.max(x, r.x + (r.o === o ? pitch(r.t, t) : r.t.w + WIDE));
        if (y >= f.r) break; while (x < f.c && !f.at(x, y)) x++; if (x >= f.c) break; row.push({ u, a, t, x, f, o }); last = k;
      }
      if (!row.length) break;
      for (const r of row) { let y = level.get(r.o); while (y > 0 && r.f.at(r.x, y - 1)) y--; up.set(r.o, Math.max(up.get(r.o) || 0, y)); }     // đẩy cả đoạn lên tới khi có hình chạm hàng trên
      const low = Math.max(...row.map(r => up.get(r.o) + r.t.h)); if (!best || row.length > best.row.length || (row.length === best.row.length && low < best.low)) best = { row, up, j, low };
      if (todo.slice(i, j).every(k => ways[k][0] === ways[k][1])) break;
    }
    if (!best) { if (!s.items.length) return null; s = null; continue; }
    for (const r of best.row) putAt(s, r.u, r.a, r.x, best.up.get(r.o), r.o, false); i = best.j; top = Math.max(...s.boxes.map(q => q[3]));
  }
  return out;
}
/* thử vài kiểu đứng của từng mẫu và 2 thứ tự mẫu -> các tấm của bản ít tấm rồi ngắn nhất, hoặc null */
function rowSheets(runs, w, h, m, blocks, rotate, most = 60, ms = 6000) {
  const end = Date.now() + ms, memo = new Map(), pitch = (p, q) => { let r = memo.get(p); if (!r) memo.set(p, r = new Map()); if (!r.has(q)) r.set(q, reach(p, q).side); return r.get(q); };
  const W = new Map(runs.map(q => [q.u.key, rowWays(q.u, rotate, pitch)])), better = (p, q) => p && (!q || p.length < q.length || (p.length === q.length && p.at(-1).bottom() < q.at(-1).bottom())), first = [...new Set(runs.map(q => q.order))]; let best = null;
  const tall = (q) => stampOf(q.u, W.get(q.u.key)[0][0]).h, big = [...runs].sort((p, q) => first.indexOf(p.order) - first.indexOf(q.order) || tall(q) - tall(p));
  for (const rs of big.some((q, i) => q !== runs[i]) ? [runs, big] : [runs]) {
    let pick = rs.map(q => W.get(q.u.key)[0]), cur = fillRows(rs, pick, w, h, m, blocks, most, pitch);
    for (let k = 0; k < rs.length; k++) for (const v of W.get(rs[k].u.key).slice(1)) { if (Date.now() > end) break; const q = pick.map((p, i) => i === k ? v : p), z = fillRows(rs, q, w, h, m, blocks, most, pitch); if (better(z, cur)) { cur = z; pick = q; } }
    if (better(cur, best)) best = cur;
  }
  return best;
}
const loose = (b, cells) => b.some((v, i) => i < 2 && !v.br && cells[i + 1][0].length > 1) ? 1.06 : 1;
const sumArea = (us) => us.reduce((a, u) => a + u.area, 0);
/* lấy lần lượt từng mẫu cho tới khi đủ diện tích */
function firstOf(us, area) { const out = []; let a = 0; for (const c of neatClasses(us)) for (const k of c) for (let i = 0; i < k.n; i++) { if (a + k.u.area > area) return out; out.push(k.u); a += k.u.area; } return out; }
/* một tấm đầy: mẫu lớn nhất trước cho tới hết chỗ, rồi lần lượt từng mẫu nhỏ */
function neatOne(us, w, h, m, blocks, rotate, ms) {
  const room = (w - 2 * m) * (h - 2 * m), keys = new Set(neatClasses(us)[0].map(k => k.u.key)), big = firstOf(us.filter(u => keys.has(u.key)), room), small = us.filter(u => !keys.has(u.key)), t0 = Date.now(); let n = 0; if (!big.length) return null;
  const C0 = neatClasses(big).slice(0, 1); for (const mode of [0, 1, 2]) { const [cells, A] = neatWays(C0, mode, rotate, w, h, m); for (const a of A) { if (n === big.length || n && Date.now() - t0 > ms * .12 * (mode + 1)) break; tidy(); n = Math.max(n, neatLay(cells, [a], w, h, m, blocks, 2).items.length); } }
  for (; n > 0; n--) {
    const top = big.slice(0, n), left = firstOf(small, room - sumArea(top)), C = [...neatClasses(top).slice(0, 1), ...neatClasses(left)], t1 = Date.now(); let best = null, got = 0, low = 1e9;
    for (const mode of [0, 1, 2]) {
      const [cells, A, rest] = neatWays(C, mode, rotate, w, h, m), old = got, late = () => best && Date.now() - t1 > ms * .2 * (mode + 1);
      for (const a of A) { if (late()) break; if (!neatLay(cells.slice(0, 1), [a], w, h, m, blocks)) continue; for (const b of rest) { if (late()) break; tidy(); const s = neatLay(cells, [a, ...b], w, h, m, blocks, 1); if (!s) break; const v = s.area, q = s.bottom() * loose(b, cells); if (v > Math.max(got, old * 1.04) + 1 || v > got - 1 && got > old && q < low - 1) { best = s; got = v; low = q; } } }     // kiểu ít gọn hơn phải nhiều hình hơn rõ
    }
    if (best) return best;
  }
  return null;
}
/* nhiều tấm, vẫn từng mẫu một -> [[tấm, số bản]] hoặc null */
function neatSheets(us, w, h, m, blocks, rotate, tick = () => { }, ms = 9000) {
  let rem = us; const out = [], t0 = Date.now(), all = us.length;
  while (rem.length) {
    tick(1 - rem.length / all); let z = neat(rem, w, h, m, blocks, rotate, 5000); if (z) { out.push([z, 1]); return out; }
    z = neatOne(rem, w, h, m, blocks, rotate, Date.now() - t0 < 25000 ? ms : 1500); if (!z || out.length > 40) return null;
    const cnt = (ks) => { const o = new Map(); for (const k of ks) o.set(k, (o.get(k) || 0) + 1); return o; }, got = cnt(z.items.map(p => p.key)), have = cnt(rem.map(u => u.key)), c = Math.min(...[...got].map(([k, v]) => Math.floor(have.get(k) / v)));
    for (const [k, v] of got) got.set(k, v * c); rem = rem.filter(u => { const v = got.get(u.key); if (v) got.set(u.key, v - 1); return !v; }); out.push([z, c]);
  }
  return out;
}
/* xếp gọn hết us vào 1 tấm, từng mẫu một; null nếu không vừa */
function neat(us, w, h, m, blocks, rotate, ms = 5000, any = false) {
  const t0 = Date.now(), C = neatClasses(us); if (us.length > 300 || C.length > 5 || us.reduce((a, u) => a + u.area, 0) > (w - 2 * m) * (h - 2 * m) * .94) return null; let best = null, low = 1e9;
  for (const mode of [0, 1, 2]) {
    const [cells, A, rest] = neatWays(C, mode, rotate, w, h, m);
    big: for (const a of A) { if (!neatLay(cells.slice(0, 1), [a], w, h, m, blocks)) continue; for (const b of rest) { if (Date.now() - t0 > ms * (mode + 1) / 3) break big; tidy(); const s = neatLay(cells, [a, ...b], w, h, m, blocks), q = s && s.bottom() * loose(b, cells); if (s && q < low - 1) { best = s; low = q; if (any) return s; } } }
    if (best) return best;
  }
  return best;
}
/* số bộ nhiều nhất vừa 1 tấm: dò nhanh, thử mọi kiểu hàng và cột, rồi tìm thêm bằng cách đổi dần */
function maxSets(set, w, h, m, blocks, rotate, limit, tick = () => { }, FIND_MS = 12000) {
  const A = set.reduce((a, u) => a + u.area, 0), full = Math.max(1, Math.floor((w - 2 * m) * (h - 2 * m) / Math.max(A, 1))), cap = Math.min(limit, full), t0 = Date.now(), kinds = manyOf(set), many = kinds > 1; let best = 0, sheet = null, pool = [];
  const seq = (n, f) => { const us = []; for (let q = 0; q < n; q++) us.push(...set); return sorted(us, f); }, fit = (n, [f, p, flip], lim) => oneSheet(p[1] ? seq(n, f) : withOwn(seq(n, f), own, true), w, h, m, blocks, p[1] ? p : [p[0], ALL], rotate, flip, lim);
  { const P = [SORTS[0], POL[0], false]; let hi = cap + 1, n = cap === limit ? cap : (cap + 1) >> 1 || 1; while (hi - best > 1) { const [lost, s] = fit(n, P, 0); if (lost) hi = n; else { best = n; sheet = s; } n = (best + hi) >> 1; } }
  let own = new Map(); if (best && best < cap && rotate) {
    const W = Math.floor((w - 2 * m) / RES), H = Math.floor((h - 2 * m) / RES);
    if (kinds === 1) {
      const u = set[0], q = set.length, C = lanes(u, W, H, true, cap * q, FIND_MS * .35, v => tick(v * .35)); if (C[0]) own.set(u.key, { c: C[0], ang: [C[0].a, C[0].a + 180] }); let tried = 0;
      for (const c of C) { if (best >= cap || tried++ > 40 || Date.now() - t0 > FIND_MS * .6 || c.n < best * q * .93) break; const X = (c.flip ? H : W), Y = (c.flip ? W : H) - c.low; tidy(); for (const gy of new Set([0, Math.max(0, Y >> 1), Math.max(0, Y)])) for (const gx of [0, 12]) { if (gx + 1 > X) continue; const s = layLanes(c, w, h, m, blocks, cap * q, gx, gy), n = Math.floor(s.items.length / q); if (n > best) { best = Math.min(n, cap); s.items.length = best * q; sheet = s; own.set(u.key, { c, ang: [c.a, c.a + 180] }); } } }
    } else {
      own = ownAngles(set, w, h, m, true, FIND_MS * .25); let r; for (const f of SORTS) while (best < cap && !(r = layKinds(seq(best + 1, f), own, w, h, m, blocks))[0]) { best++; sheet = r[1]; }
    }
    set = withOwn(set, own);
  }
  const P = []; for (const f of many ? SORTS : SORTS.slice(0, 1)) for (const ks of rotate ? PREF : [ALL]) for (const how of ['bottom', 'top']) for (const flip of kinds <= 12 ? [false, true] : [false]) P.push([f, [how, ks], flip]);
  if (own.size) for (const f of many ? SORTS : SORTS.slice(0, 1)) for (const how of ['bottom', 'top']) for (const flip of kinds <= 12 ? [false, true] : [false]) P.unshift([f, [how, 0], flip]);
  for (const q of P) { if (best >= cap || (best && Date.now() - t0 > FIND_MS * .75)) break; tidy(); tick((Date.now() - t0) / FIND_MS); let r; while (best < cap && !(r = fit(best + 1, q))[0]) { best++; sheet = r[1]; pool = []; } if (r) pool.push([r[0], ...q]); }
  if (rotate && set.length === 1 && best && best < Math.min(cap, 24)) {   // ít hình to: cụm ngang - cụm dọc - cụm ngang, thử lần lượt mọi cỡ cụm
    let again = true; while (again && best < Math.min(cap, 24)) {
      again = false; const n = best + 1;
      q: for (let b = 1; b < n; b++) for (let a = 0; a + b <= n; a++) for (const first of [0, 1]) for (const how of ['bottom', 'top']) for (const flip of [false, true]) {
        if (Date.now() - t0 > FIND_MS * .85) break q; tick((Date.now() - t0) / FIND_MS); const us = Array.from({ length: n }, (_, i) => ({ ...set[0], pref: PREF[1 + (first ^ (i >= a && i < a + b))] })), [lost, s] = oneSheet(us, w, h, m, blocks, [how, ALL], rotate, flip, 0);
        if (!lost) { best = n; sheet = s; again = true; break q; }
      }
    }
  }
  const rnd = rng(7);
  while (best && best < cap && pool.length && (rotate || many) && Date.now() - t0 < FIND_MS) {
    tidy(); pool.sort((a, b) => a[0] - b[0]); const [, f, p, flip] = pool[Math.floor(rnd() ** 2 * Math.min(6, pool.length))]; let us = p[1] ? seq(best + 1, f) : withOwn(seq(best + 1, f), own, true), [c, s] = fit(best + 1, [f, p, flip]), stay = 0; const pp = p[1] ? p : [p[0], ALL];
    while (c && stay < 40 && Date.now() - t0 < FIND_MS) { const q = nudge(us, rnd, many, rotate), [d, z] = oneSheet(q, w, h, m, blocks, pp, rotate, flip, c); stay = d < c ? 0 : stay + 1; if (d <= c) { us = q; c = d; s = z; } tick((Date.now() - t0) / FIND_MS); }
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
const tagsOf = (S) => S.map((s, i) => [S.length > 1 ? `tam ${i + 1}` : '', s.copies > 1 ? `(in ${s.copies} tam)` : ''].filter(Boolean).join(' '));
function finish(lay, marks = true) {
  const tags = tagsOf(lay.sheets);
  const total = lay.orders.map(() => 0); for (const sh of lay.sheets) for (const p of sh.items) total[p.order] += sh.copies;
  for (const sh of lay.sheets) {
    const G = sh.items.map(p => { const it = lay.items[p.key], c = it.cuts.map(r => placeRing(r, p, it)), q = it.print.map(r => placeRing(r, p, it)), a = bbox(c), b = bbox(q); return { c, q, a, b, u: [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])] }; });
    const rect = (x, y, s) => [[[x, y], [x + s, y], [x + s, y + s], [x, y + s]]], hits = (g, x, y, s) => { const u = g.u; if (u[2] < x || u[0] > x + s || u[3] < y || u[1] > y + s) return false; const r = rect(x, y, s); return [g.c, g.q].some(R => pairDist(R, r, .01) <= 0 || inside(x + s / 2, y + s / 2, R) || R.some(v => inside(v[0][0], v[0][1], r))); };
    let low = 0; for (const g of G) low = Math.max(low, g.u[3]); for (const t of sh.hold) low = Math.max(low, t.y + t.h);
    let H = lay.h; const M = MARK + 1, cx = [0, lay.w - M];
    if (lay.set.trim) { H = Math.min(H, Math.max(50, Math.ceil((low + lay.set.margin_mm - .01) / 10) * 10)); while (H < lay.h && G.some(g => cx.some(x => hits(g, x, H - M, M)))) H = Math.min(lay.h, H + 5); }
    sh.h = H; if (!marks) continue;
    for (let more = 0; more < 3; more++) {     // 4 góc đều kín thì nới tấm thêm 5 mm để có chỗ cho chữ góc
    if (more) sh.h = H = Math.min(lay.h, H + 5); const bad = new Set(); let gap = null;
    G.forEach((g, i) => { if (g.u[0] < -.01 || g.u[1] < -.01 || g.u[2] > lay.w + .01 || g.u[3] > H + .01 || [0, lay.w - MARK].some(x => [0, H - MARK].some(y => hits(g, x, y, MARK)))) bad.add(i); });
    const ix = G.map((_, i) => i).sort((a, b) => G[a].u[0] - G[b].u[0]);
    for (let a = 0; a < ix.length; a++) for (let b = a + 1; b < ix.length; b++) {
      const A = G[ix[a]], B = G[ix[b]]; if (B.u[0] > A.u[2] + 6) break; if (B.u[1] > A.u[3] + 6 || A.u[1] > B.u[3] + 6) continue;
      const d = pairDist(A.c, B.c, 6); if (d < 6) gap = gap === null ? d : Math.min(gap, d);
      const over = d < .05 || pairDist(A.q, B.q, .01) <= 0 || inside(A.c[0][0][0], A.c[0][0][1], B.c) || inside(B.c[0][0][0], B.c[0][0][1], A.c); if (over) { bad.add(ix[a]); bad.add(ix[b]); }
    }
    sh.bad = [...bad].sort((a, b) => a - b); sh.gap = gap === null ? null : +gap.toFixed(2);
    sh.cover = +(100 * sh.items.reduce((s, p) => s + lay.items[p.key].area, 0) / (lay.w * H)).toFixed(1); markSheet(lay, sh, G, total, tags[lay.sheets.indexOf(sh)]); if (sh.tag || !lay.set.trim || H >= lay.h) break;
    }
  }
  return lay;
}
