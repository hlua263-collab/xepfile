/* Ranh giới giữa các đơn đi men theo khe trống, và chữ "4 số cuối: số lượng" đặt vào chỗ trống của từng đơn.
   Tính từ vị trí hình nên kéo tay xong vẫn đúng. Bản cài máy: ranh.py, phải cùng cách tính. */
'use strict';
const RG = .5, SIZES = [20, 17, 14, 12, 10, 8.5, 7, 6];     // mm mỗi ô lưới, cỡ chữ mm
const shortCode = (c) => { const d = c.replace(/\D/g, ''); return d.length >= 8 && /^[\d .+()-]+$/.test(c) ? d.slice(-4) : c; };
const wordsOf = (c, n, total) => n === total ? `${shortCode(c)}: ${n}c` : `${shortCode(c)}: ${n}/${total}c`;
/* khoảng cách (mm) tới hình gần nhất và số đơn của hình đó, quét 2 lượt */
function nearestOf(own, W, H) {
  const n = W * H, X = new Int16Array(n), Y = new Int16Array(n), Q = new Int32Array(n).fill(2e9), near = own.slice(), D = new Float32Array(n); for (let k = 0; k < n; k++) if (own[k]) Q[k] = 0;
  const see = (k, j, dx, dy) => { if (Q[j] > 1e9) return; const x = X[j] + dx, y = Y[j] + dy, q = x * x + y * y; if (q < Q[k]) { Q[k] = q; X[k] = x; Y[k] = y; near[k] = near[j]; } };
  for (let y = 0; y < H; y++) { const o = y * W; for (let x = 0; x < W; x++) { const k = o + x; if (!Q[k]) continue; if (y) { see(k, k - W, 0, 1); if (x) see(k, k - W - 1, 1, 1); if (x < W - 1) see(k, k - W + 1, -1, 1); } if (x) see(k, k - 1, 1, 0); } for (let x = W - 2; x >= 0; x--) if (Q[o + x]) see(o + x, o + x + 1, -1, 0); }
  for (let y = H - 1; y >= 0; y--) { const o = y * W; for (let x = W - 1; x >= 0; x--) { const k = o + x; if (!Q[k]) continue; if (y < H - 1) { see(k, k + W, 0, -1); if (x) see(k, k + W - 1, 1, -1); if (x < W - 1) see(k, k + W + 1, -1, -1); } if (x < W - 1) see(k, k + 1, -1, 0); } for (let x = 1; x < W; x++) if (Q[o + x]) see(o + x, o + x - 1, 1, 0); }
  for (let k = 0; k < n; k++) D[k] = Math.sqrt(Q[k]) * RG; return [D, near];
}
/* các đường biên giữa 2 đơn, theo góc ô lưới */
function chainsOf(near, W, H) {
  const go = new Map(), S = W + 1, add = (a, b) => { const v = go.get(a); v ? v.push(b) : go.set(a, [b]); }, link = (a, b) => { add(a, b); add(b, a); };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const k = y * W + x; if (x && near[k] !== near[k - 1]) link(y * S + x, (y + 1) * S + x); if (y && near[k] !== near[k - W]) link(y * S + x, y * S + x + 1); }
  const out = [], all = [...go.keys()], deg = new Map(all.map(p => [p, go.get(p).length]));
  for (const a of [...all.filter(p => deg.get(p) !== 2), ...all]) while (go.get(a).length) {     // đường kín không có đầu mút, đi sau cùng
    const c = [a]; let p = a; while (go.get(p).length) { const q = go.get(p).pop(), b = go.get(q); b.splice(b.indexOf(p), 1); c.push(q); p = q; if (deg.get(p) !== 2) break; }
    out.push(c.map(v => [v % S, Math.floor(v / S)]));
  }
  return out;
}
/* kéo thẳng đường biên: ít đoạn nhất mà không chạm hình, không nhảy sang phía bên kia của hình nào */
function pullLine(c, D, W, H, pins) {
  const P = c.slice(0, -1).filter((_, i) => i % 4 === 0).concat([c[c.length - 1]]), at = (x, y) => D[Math.min(H - 1, Math.max(0, Math.floor(y))) * W + Math.min(W - 1, Math.max(0, Math.floor(x)))], d = P.map(p => at(...p));
  const ok = (i, j) => {
    const [x0, y0] = P[i], [x1, y1] = P[j], n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0))); let lim = 1e9; for (let k = i; k <= j; k++) lim = Math.min(lim, d[k]); lim = Math.min(3, .85 * lim); for (let k = 0; k <= n; k++) if (at(x0 + (x1 - x0) * k / n, y0 + (y1 - y0) * k / n) < lim) return false;
    const Q = P.slice(i, j + 1), [a, b, e, f] = bbox([Q]); return !pins.some(([x, y]) => a < x && x < e && b < y && y < f && inside(x, y, [Q]));
  };
  const out = [P[0]], n = P.length - 1; for (let i = 0; i < n;) { let s = n - i; while (s > 1 && !ok(i, i + s)) s = Math.floor(s * .88); i += Math.max(1, s); out.push(P[i]); }
  return out.map(([x, y]) => [+(x * RG).toFixed(2), +(y * RG).toFixed(2)]);
}
/* các vùng do vạch chia ra (vạch dày 2,5 mm để chữ không sát) -> [số vùng của từng ô, số vùng của từng hình] */
function sidesOf(lines, W, H, pins) {
  const m = new Int32Array(W * H).fill(-1), S = new Int32Array(W * H); for (const l of lines) for (let i = 1; i < l.length; i++) { const [a, b] = l[i - 1], [c, d] = l[i], n = Math.max(1, Math.ceil(Math.hypot(c - a, d - b) / RG)); for (let k = 0; k <= n; k++) { const X = Math.floor((a + (c - a) * k / n) / RG), Y = Math.floor((b + (d - b) * k / n) / RG); for (let y = Math.max(0, Y - 2); y <= Math.min(H - 1, Y + 2); y++) m.fill(0, y * W + Math.max(0, X - 2), y * W + Math.min(W, X + 3)); } }
  let v = 0; return [m, pins.map(([x, y]) => { let n = 0, k = Math.floor(y) * W + Math.floor(x); if (m[k] >= 0) return m[k]; const r = m[k] = ++v; S[n++] = k; while (n) { k = S[--n]; const c = k % W; if (c && m[k - 1] < 0) { m[k - 1] = r; S[n++] = k - 1; } if (c < W - 1 && m[k + 1] < 0) { m[k + 1] = r; S[n++] = k + 1; } if (k >= W && m[k - W] < 0) { m[k - W] = r; S[n++] = k - W; } if (k + W < m.length && m[k + W] < 0) { m[k + W] = r; S[n++] = k + W; } } return r; })];
}
/* chỗ trống cho chữ: cỡ lớn nhất, gần giữa các hình của đơn nhất */
function placeText(t, free, W, H, mid) {
  const S = new Int32Array((W + 1) * (H + 1)); for (let y = 0; y < H; y++) for (let x = 0, r = 0; x < W; x++) { r += free(y * W + x) ? 1 : 0; S[(y + 1) * (W + 1) + x + 1] = S[y * (W + 1) + x + 1] + r; }
  for (const size of SIZES) {
    const w = textW(t) / TEXT * size + 1, h = size * 1.15;
    for (const rot of [0, 90]) {
      const bw = Math.ceil(((rot ? h : w) + 2) / RG), bh = Math.ceil(((rot ? w : h) + 2) / RG), A = bw * bh, V = W + 1; let best = 1e18, at = null;
      for (let y = 0; y + bh <= H; y++) for (let x = 0; x + bw <= W; x++) if (S[(y + bh) * V + x + bw] - S[y * V + x + bw] - S[(y + bh) * V + x] + S[y * V + x] === A) { const q = (x + bw / 2 - mid[0] / RG) ** 2 + (y + bh / 2 - mid[1] / RG) ** 2; if (q < best) { best = q; at = [x, y]; } }
      if (at) return { text: t, x: +(at[0] * RG + 1).toFixed(2), y: +(at[1] * RG + 1).toFixed(2), w: +(rot ? h : w).toFixed(2), h: +(rot ? w : h).toFixed(2), size, rot };
    }
  }
  return null;
}
/* G: hình thật đã đặt {c: nét cắt, q: vùng in}. Ghi sh.lines, sh.labels, sh.miss (đơn không còn chỗ ghi) */
function markSheet(lay, sh, G, total) {
  sh.lines = []; sh.labels = []; sh.miss = []; const ks = [...new Set(sh.items.map(p => p.order))].sort((a, b) => a - b); if (!ks.length || ks.length < 2 && !lay.orders[ks[0]].code) return;
  const W = Math.floor(lay.w / RG), H = Math.floor(sh.h / RG), own = new Uint8Array(W * H), pins = [];
  sh.items.forEach((p, i) => {
    const v = ks.indexOf(p.order) + 1; for (const r of [...G[i].c, ...G[i].q]) {     // tô đặc từng vòng
      const b = bbox([r]); for (let y = Math.max(0, Math.floor(b[1] / RG)); y < Math.min(H, Math.ceil(b[3] / RG)); y++) { const Y = (y + .5) * RG, X = []; for (let k = 0, j = r.length - 1; k < r.length; j = k++) if ((r[k][1] > Y) !== (r[j][1] > Y)) X.push((r[j][0] - r[k][0]) * (Y - r[k][1]) / (r[j][1] - r[k][1]) + r[k][0]); X.sort((a, b) => a - b); for (let k = 0; k + 1 < X.length; k += 2) own.fill(v, y * W + Math.max(0, Math.floor(X[k] / RG)), y * W + Math.min(W, Math.ceil(X[k + 1] / RG))); }
    }
    const b = G[i].a, Y = (b[1] + b[3]) / 2, X = []; for (const r of G[i].c) for (let k = 0, j = r.length - 1; k < r.length; j = k++) if ((r[k][1] > Y) !== (r[j][1] > Y)) X.push((r[j][0] - r[k][0]) * (Y - r[k][1]) / (r[j][1] - r[k][1]) + r[k][0]); X.sort((a, b) => a - b); let m = 0; for (let k = 0; k + 1 < X.length; k += 2) if (X[k + 1] - X[k] > X[m + 1] - X[m]) m = k; pins.push([(X[m] + X[m + 1]) / 2 / RG, Y / RG]);
  });
  const far = nearestOf(own, W, H)[0], keep = new Map();
  for (const q of sh.hold || []) if (ks.includes(q.order) && q.y + q.h <= sh.h) { const a = [Math.floor(q.x / RG), Math.floor(q.y / RG), Math.ceil((q.x + q.w) / RG), Math.ceil((q.y + q.h) / RG)]; let ok = true; for (let y = a[1]; ok && y < a[3]; y++) for (let x = a[0]; x < a[2]; x++) if (own[y * W + x]) { ok = false; break; } if (ok) keep.set(q.order, [a, q]); }     // chỗ đã chừa sẵn, còn trống thì tính là của đơn đó
  for (const [k, [a]] of keep) for (let y = a[1]; y < a[3]; y++) own.fill(ks.indexOf(k) + 1, y * W + a[0], y * W + a[2]);
  const [D, near] = nearestOf(own, W, H); if (ks.length > 1) sh.lines = chainsOf(near, W, H).filter(c => c.length > 1).map(c => pullLine(c, D, W, H, pins)); const [zone, at] = sidesOf(sh.lines, W, H, pins);
  const e = Math.ceil(1 / RG), base = new Uint8Array(W * H); for (let y = e; y < H - e; y++) for (let x = e; x < W - e; x++) base[y * W + x] = far[y * W + x] >= .8 ? 1 : 0; for (const [x, y, w, h] of [[0, 0, 11, 11], [lay.w - 11, 0, 11, 11], [0, sh.h - 11, 11, 11], [lay.w - 11, sh.h - 11, 11, 11], [lay.tag[0], 0, lay.tag[1], 10]]) for (let j = Math.max(0, Math.floor(y / RG)); j < Math.min(H, Math.ceil((y + h) / RG)); j++) base.fill(0, j * W + Math.max(0, Math.floor(x / RG)), j * W + Math.min(W, Math.ceil((x + w) / RG)));
  for (const k of ks) {
    const code = lay.orders[k].code, mine = new Map(); if (!code) continue; pins.forEach((s, i) => { if (sh.items[i].order === k) mine.has(at[i]) ? mine.get(at[i]).push(s) : mine.set(at[i], [s]); });     // hình của đơn nằm ở mấy cụm thì ghi bấy nhiêu chỗ
    [...mine].sort((a, b) => b[1].length - a[1].length).forEach(([z, s], j) => {
      const t = wordsOf(code, s.length, total[k]); let q = placeText(t, i => base[i] && zone[i] === z, W, H, [0, 1].map(c => s.reduce((a, p) => a + p[c], 0) / s.length * RG));
      if (!q && keep.has(k) && !j) { const a = keep.get(k)[1]; q = { text: t, x: a.x, y: a.y, w: a.w, h: a.h, size: +Math.min(7, a.w / (textW(t) / TEXT + .2)).toFixed(2), rot: 0 }; }
      if (q) sh.labels.push({ ...q, order: k }); else if (!sh.miss.includes(shortCode(code))) sh.miss.push(shortCode(code));
    });
  }
}
