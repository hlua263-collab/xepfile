/* Ranh giới giữa các đơn đi men theo khe trống, và chữ "4 số cuối: số lượng" đặt vào chỗ trống của từng đơn.
   Tính từ vị trí hình nên kéo tay xong vẫn đúng. Bản cài máy: ranh.py, phải cùng cách tính. */
'use strict';
const RG = .5, SIZES = [20, 17, 14, 12, 10, 8.5, 7, 6, 5, 4];     // mm mỗi ô lưới, cỡ chữ mm
const shortCode = (c) => { const d = c.replace(/\D/g, ''); return d.length >= 8 && /^[\d .+()-]+$/.test(c) ? d.slice(-4) : c; };
const wordsOf = (c, n, total) => n === total ? `${shortCode(c)}: ${n}c` : `${shortCode(c)}: ${n}/${total}c`;
/* chia hình đã xếp cho các đơn (cùng mẫu thì đổi cho nhau được) sao cho vạch chia ngắn nhất, đơn ít bị tách nhất.
   sheets: hình của từng tấm, need: [{mẫu: số hình}] theo đơn. Ghi p.order */
function deal(sheets, need, items) {
  const P = sheets.flatMap((s, i) => s.map(p => [i, p])), n = P.length, by = new Map(), nb = P.map(() => []), FAR = 400;     // FAR: thêm một tấm cho một đơn coi như vạch dài thêm chừng này
  const B = P.map(([si, p], i) => { const it = items[p.key], a = p.k * Math.PI / 2, c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a)); by.has(p.key) ? by.get(p.key).push(i) : by.set(p.key, [i]); return [si, p.x, p.y, p.x + c * it.w + s * it.h, p.y + s * it.w + c * it.h]; });
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n && B[i][0] === B[j][0]; j++) { const dx = Math.min(B[i][3], B[j][3]) - Math.max(B[i][1], B[j][1]), dy = Math.min(B[i][4], B[j][4]) - Math.max(B[i][2], B[j][2]), v = Math.max(dx, dy); if (dx > -8 && dy > -8 && v > 0) { nb[i].push([j, v]); nb[j].push([i, v]); } }
  const size = need.map(q => Object.entries(q).reduce((a, [k, v]) => a + v * items[k].w * items[k].h, 0)), ix = need.map((_, i) => i), move = [...by].filter(([k]) => need.filter(q => q[k]).length > 1).flatMap(([, v]) => v);
  const cost = (o) => { let c = 0; for (let i = 0; i < n; i++) for (const [j, v] of nb[i]) if (j > i && o[i] !== o[j]) c += v; return c + FAR * new Set(o.map((q, i) => q + '|' + B[i][0])).size; };
  let best = null, low = 1e18;
  for (const [a, b] of [[2, 1], [1, 2]]) for (const seq of [ix, [...ix].sort((x, y) => size[y] - size[x]), [...ix].sort((x, y) => size[x] - size[y])]) {
    const o = Array(n).fill(0); for (const [k, v] of by) { const q = seq.flatMap(q => Array(need[q][k] || 0).fill(q)); [...v].sort((x, y) => B[x][0] - B[y][0] || B[x][a] - B[y][a] || B[x][b] - B[y][b]).forEach((i, z) => o[i] = q[z]); } const c = cost(o); if (c < low) { best = o; low = c; }
  }
  if (P.every(([, p]) => p.order !== undefined)) { const o = P.map(([, p]) => p.order), c = cost(o); if (c < low) { best = o; low = c; } }     // đã chia sẵn thì chỉ sửa thêm
  if (move.length) {
    let s = 7, c = low; const rnd = () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return (s >>> 8) / 0x800000; }, o = [...best], N = Math.min(60000, 1000 * move.length), cnt = need.map(() => new Int32Array(sheets.length)); o.forEach((q, i) => cnt[q][B[i][0]]++);
    for (let z = 0; z < N; z++) {
      const i = move[Math.floor(rnd() * move.length)], a = o[i], v = by.get(P[i][1].key), t = nb[i].map(([j]) => o[j]).filter(q => q !== a); let j = v[Math.floor(rnd() * v.length)]; for (let r = 0; r < 6 && t.length && !t.includes(o[j]); r++) j = v[Math.floor(rnd() * v.length)];
      const b = o[j]; if (a === b) continue; let d = 0; for (const [q, w] of nb[i]) if (q !== j) d += w * ((o[q] !== b) - (o[q] !== a)); for (const [q, w] of nb[j]) if (q !== i) d += w * ((o[q] !== a) - (o[q] !== b));
      const si = B[i][0], sj = B[j][0]; if (si !== sj) d += FAR * ((cnt[b][si] === 0) - (cnt[a][si] === 1) + (cnt[a][sj] === 0) - (cnt[b][sj] === 1));
      if (d <= 0 || rnd() < Math.exp(-d / (80 * .01 ** (z / N)))) { o[i] = b; o[j] = a; c += d; cnt[a][si]--; cnt[b][si]++; cnt[b][sj]--; cnt[a][sj]++; if (c < low - 1e-6) { best = [...o]; low = c; } }
    }
  }
  P.forEach(([, p], i) => p.order = best[i]);
}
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
  const P = c.slice(0, -1).filter((_, i) => i % 2 === 0).concat([c[c.length - 1]]), at = (x, y) => D[Math.min(H - 1, Math.max(0, Math.floor(y))) * W + Math.min(W - 1, Math.max(0, Math.floor(x)))], d = P.map(p => at(...p));
  const ok = (i, j) => {
    const [x0, y0] = P[i], [x1, y1] = P[j], n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0))); let lim = 1e9; for (let k = i; k <= j; k++) lim = Math.min(lim, d[k]); lim = Math.max(.5, Math.min(3, .85 * lim)); for (let k = 0; k <= n; k++) if (at(x0 + (x1 - x0) * k / n, y0 + (y1 - y0) * k / n) < lim) return false;
    const Q = P.slice(i, j + 1), [a, b, e, f] = bbox([Q]); return !pins.some(([x, y]) => a < x && x < e && b < y && y < f && inside(x, y, [Q]));
  };
  const out = [P[0]], n = P.length - 1; for (let i = 0; i < n;) { let s = n - i; while (s > 1 && !ok(i, i + s)) s = Math.floor(s * .88); i += Math.max(1, s); out.push(P[i]); }
  return out.map(([x, y]) => [+(x * RG).toFixed(2), +(y * RG).toFixed(2)]);
}
/* chia các cạnh hình vào ô 20 mm để chỉ đo những cạnh ở gần */
function cellsOf(E) {
  const m = new Map(); for (const e of E) for (let y = Math.floor(Math.min(e[1], e[3]) / 20); y <= Math.floor(Math.max(e[1], e[3]) / 20); y++) for (let x = Math.floor(Math.min(e[0], e[2]) / 20); x <= Math.floor(Math.max(e[0], e[2]) / 20); x++) { const k = x * 1000 + y, c = m.get(k); c ? c.push(e) : m.set(k, [e]); }
  return m;
}
/* nắn vạch ra giữa khe ở chỗ cách hình dưới want mm, đo theo hình thật. E: các cạnh hình [x0, y0, x1, y1] */
function centreLine(l, E, w, h, want = 1.1) {
  const pick = (x0, y0, x1, y1) => { const r = []; for (let y = Math.floor(y0 / 20); y <= Math.floor(y1 / 20); y++) for (let x = Math.floor(x0 / 20); x <= Math.floor(x1 / 20); x++) { const c = E.get(x * 1000 + y); if (c) for (const e of c) r.push(e); } return r; };
  const clear = (x, y, e) => { let m = 1e18; for (const [a, b, c, d] of e) { const vx = c - a, vy = d - b, t = Math.min(1, Math.max(0, ((x - a) * vx + (y - b) * vy) / Math.max(vx * vx + vy * vy, 1e-12))), q = (x - a - t * vx) ** 2 + (y - b - t * vy) ** 2; if (q < m) m = q; } return Math.sqrt(m); };
  const near = (a, b) => { const x0 = Math.min(a[0], b[0]) - 3, x1 = Math.max(a[0], b[0]) + 3, y0 = Math.min(a[1], b[1]) - 3, y1 = Math.max(a[1], b[1]) + 3; return pick(x0, y0, x1, y1).filter(e => Math.max(e[0], e[2]) > x0 && Math.min(e[0], e[2]) < x1 && Math.max(e[1], e[3]) > y0 && Math.min(e[1], e[3]) < y1); };
  const along = (a, b) => { const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / .3)); return Array.from({ length: n + 1 }, (_, k) => [a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); }, low = (a, b) => { const e = near(a, b); return Math.min(...along(a, b).map(p => clear(...p, e))); };
  const P = [l[0]], out = [], C = []; for (let i = 1; i < l.length; i++) P.push(...(low(l[i - 1], l[i]) < want ? along(l[i - 1], l[i]).slice(1) : [l[i]]));
  for (let i = 0; i < P.length; i++) {
    let [x, y] = P[i], turns = [0, 1, 2, 3, 4, 5, 6, 7].map(k => k * Math.PI / 4); if (i && i < P.length - 1) { const t = Math.atan2(P[i + 1][1] - P[i - 1][1], P[i + 1][0] - P[i - 1][0]) + Math.PI / 2; turns = [t, t + Math.PI]; }     // chỉ dịch ngang so với vạch, kẻo trượt dọc sang hai bên một mũi nhọn rồi nối lại cắt qua nó
    const e = near([x, y], [x, y]); let c = clear(x, y, e);
    for (let r = 0; r < 12 && c < want; r++) { const s = Math.min(.2, .9 * c); let v = -1, at; for (const k of turns) { const q = [x === 0 || x === w ? x : Math.min(w, Math.max(0, x + s * Math.cos(k))), y === 0 || y === h ? y : Math.min(h, Math.max(0, y + s * Math.sin(k)))], z = clear(...q, e); if (z > v) { v = z; at = q; } } if (v <= c + .004) break; [x, y] = at; c = v; }
    out.push([x, y]); C.push(c);
  }
  const res = [out[0]], n = out.length - 1; for (let i = 0; i < n;) {     // bỏ điểm thừa: lệch dưới 0,5 mm và không sát hình hơn
    let j = i + 1; for (; j < n; j++) { const a = out[i], b = out[j + 1], m = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; if (out.slice(i + 1, j + 1).some(([x, y]) => Math.abs((b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0])) / m > .5) || low(a, b) < Math.min(want, ...C.slice(i, j + 2)) - .03) break; }
    res.push(out[j]); i = j;
  }
  return res.map(([x, y]) => [+x.toFixed(2), +y.toFixed(2)]);
}
/* các vùng do vạch chia ra (vạch dày 2,5 mm để chữ không sát) -> [số vùng của từng ô, số vùng của từng hình] */
function sidesOf(lines, W, H, pins) {
  const m = new Int32Array(W * H).fill(-1), S = new Int32Array(W * H); for (const l of lines) for (let i = 1; i < l.length; i++) { const [a, b] = l[i - 1], [c, d] = l[i], n = Math.max(1, Math.ceil(Math.hypot(c - a, d - b) / RG)); for (let k = 0; k <= n; k++) { const X = Math.floor((a + (c - a) * k / n) / RG), Y = Math.floor((b + (d - b) * k / n) / RG); for (let y = Math.max(0, Y - 2); y <= Math.min(H - 1, Y + 2); y++) m.fill(0, y * W + Math.max(0, X - 2), y * W + Math.min(W, X + 3)); } }
  let v = 0; return [m, pins.map(([x, y]) => { let n = 0, k = Math.floor(y) * W + Math.floor(x); if (m[k] >= 0) return m[k]; const r = m[k] = ++v; S[n++] = k; while (n) { k = S[--n]; const c = k % W; if (c && m[k - 1] < 0) { m[k - 1] = r; S[n++] = k - 1; } if (c < W - 1 && m[k + 1] < 0) { m[k + 1] = r; S[n++] = k + 1; } if (k >= W && m[k - W] < 0) { m[k - W] = r; S[n++] = k - W; } if (k + W < m.length && m[k + W] < 0) { m[k + W] = r; S[n++] = k + W; } } return r; })];
}
/* chỗ trống cho chữ: cỡ lớn nhất, gần giữa các hình của đơn nhất */
function placeText(t, free, W0, H0, mid, sizes = SIZES, win = [0, 0, W0, H0], rots = [0, 90]) {
  let X = W0, Y = H0, x1 = -1, y1 = -1; const F = new Uint8Array(W0 * H0); for (let y = win[1]; y < win[3]; y++) for (let x = win[0], k = y * W0 + x; x < win[2]; x++, k++) if (free(k)) { F[k] = 1; if (x < X) X = x; if (x > x1) x1 = x; if (y < Y) Y = y; y1 = y; } if (x1 < 0) return null;     // chỉ tìm trong khung của vùng
  const W = x1 - X + 1, H = y1 - Y + 1, S = new Int32Array((W + 1) * (H + 1)); for (let y = 0; y < H; y++) for (let x = 0, r = 0; x < W; x++) { r += F[(y + Y) * W0 + x + X]; S[(y + 1) * (W + 1) + x + 1] = S[y * (W + 1) + x + 1] + r; }
  for (const size of sizes) {
    const w = textW(t) / TEXT * size + 1, h = size * 1.15;
    for (const rot of rots) {
      const bw = Math.ceil(((rot ? h : w) + 2) / RG), bh = Math.ceil(((rot ? w : h) + 2) / RG), A = bw * bh, V = W + 1; let best = 1e18, at = null;
      for (let y = 0; y + bh <= H; y++) for (let x = 0; x + bw <= W; x++) if (S[(y + bh) * V + x + bw] - S[y * V + x + bw] - S[(y + bh) * V + x] + S[y * V + x] === A) { const q = (x + X + bw / 2 - mid[0] / RG) ** 2 + (y + Y + bh / 2 - mid[1] / RG) ** 2; if (q < best) { best = q; at = [x, y]; } }
      if (at) return { text: t, x: +((at[0] + X) * RG + 1).toFixed(2), y: +((at[1] + Y) * RG + 1).toFixed(2), w: +(rot ? h : w).toFixed(2), h: +(rot ? w : h).toFixed(2), size, rot };
    }
  }
  return null;
}
/* chữ góc luôn nằm ngang, sát một trong 4 ô vuông góc: góc gốc trước, rồi góc trên bên kia, rồi 2 góc dưới */
function cornerText(t, base, W, H, w, h, flip) {
  for (const sizes of [[7, 6, 5, 4], [3.5, 3]]) for (const y of [0, h]) for (const x of flip ? [w, 0] : [0, w]) for (const size of sizes) {
    const L = 7 + textW(t) / TEXT * size, box = [[11 + L, 12], [L, 17 + size * 1.15]].map(([a, b]) => [Math.floor(Math.max(0, x - a) / RG), Math.floor(Math.max(0, y - b) / RG), Math.ceil(Math.min(w, x + a) / RG), Math.ceil(Math.min(h, y + b) / RG)]);     // cạnh ô vuông, hoặc ngay trên/dưới nó; xa nhất 4 mm
    const q = placeText(t, i => { if (!base[i]) return false; const X = i % W, Y = (i - X) / W; return box.some(b => X >= b[0] && X < b[2] && Y >= b[1] && Y < b[3]); }, W, H, [x, y], [size], [Math.min(box[0][0], box[1][0]), Math.min(box[0][1], box[1][1]), Math.min(W, Math.max(box[0][2], box[1][2])), Math.min(H, Math.max(box[0][3], box[1][3]))], [0]); if (q) return q;
  }
  return null;
}
/* G: hình thật đã đặt {c: nét cắt, q: vùng in}. Ghi sh.lines, sh.labels, sh.miss (đơn không còn chỗ ghi) */
function markSheet(lay, sh, G, total, name) {
  sh.lines = []; sh.labels = []; sh.miss = []; sh.tag = sh.tam = null; const ks = [...new Set(sh.items.map(p => p.order))].sort((a, b) => a - b); if (!ks.length) return;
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
  const [D, near] = nearestOf(own, W, H); if (ks.length > 1) { const E = cellsOf(G.flatMap(g => [...g.c, ...g.q]).flatMap(r => r.map((p, i) => { const q = r[(i || r.length) - 1]; return [q[0], q[1], p[0], p[1]]; }))); sh.lines = chainsOf(near, W, H).filter(c => c.length > 1).map(c => centreLine(pullLine(c, D, W, H, pins), E, lay.w, sh.h)); } const [zone, at] = sidesOf(sh.lines, W, H, pins);
  const e = Math.ceil(1 / RG), base = new Uint8Array(W * H); for (let y = e; y < H - e; y++) for (let x = e; x < W - e; x++) base[y * W + x] = far[y * W + x] >= .8 ? 1 : 0; for (const [x, y, w, h] of [[0, 0, 11, 11], [lay.w - 11, 0, 11, 11], [0, sh.h - 11, 11, 11], [lay.w - 11, sh.h - 11, 11, 11]]) for (let j = Math.max(0, Math.floor(y / RG)); j < Math.min(H, Math.ceil((y + h) / RG)); j++) base.fill(0, j * W + Math.max(0, Math.floor(x / RG)), j * W + Math.min(W, Math.ceil((x + w) / RG)));
  for (let i = 0; i < base.length; i++) if (!zone[i]) base[i] = 0;
  const g = sh.tag = cornerText('goc', base, W, H, lay.w, sh.h, lay.flip), wipe = (g) => { for (let y = Math.max(0, Math.floor(g.y / RG) - 2); y < Math.min(H, Math.ceil((g.y + g.h) / RG) + 2); y++) base.fill(0, y * W + Math.max(0, Math.floor(g.x / RG) - 2), y * W + Math.min(W, Math.ceil((g.x + g.w) / RG) + 2)); };     // chữ góc giữ chỗ trước, các chữ khác điền vào chỗ còn trống
  if (g) wipe(g);
  for (const k of ks) {
    const code = lay.orders[k].code, mine = new Map(); if (!code) continue; pins.forEach((s, i) => { if (sh.items[i].order === k) mine.has(at[i]) ? mine.get(at[i]).push(s) : mine.set(at[i], [s]); });     // hình của đơn nằm ở mấy cụm thì ghi bấy nhiêu chỗ
    [...mine].sort((a, b) => b[1].length - a[1].length).forEach(([z, s], j) => {
      const t = wordsOf(code, s.length, total[k]); const spot = (t) => placeText(t, i => base[i] && zone[i] === z, W, H, [0, 1].map(c => s.reduce((a, p) => a + p[c], 0) / s.length * RG)); let q = spot(t) || spot(shortCode(code));     // chật quá thì chỉ ghi mã
     
      if (!q && keep.has(k) && !j) { const a = keep.get(k)[1]; q = { text: t, x: a.x, y: a.y, w: a.w, h: a.h, size: +Math.min(7, a.w / (textW(t) / TEXT + .2)).toFixed(2), rot: 0 }; }
      if (q) sh.labels.push({ ...q, order: k }); else if (!sh.miss.includes(shortCode(code))) sh.miss.push(shortCode(code));
    });
  }
  if (!name) return; sh.labels.forEach(wipe); const mid = g ? [g.x + g.w / 2, g.y + g.h / 2] : [lay.w / 2, sh.h / 2], put = (z, r) => placeText(name, i => base[i], W, H, mid, z, undefined, r), Z = [10, 8.5, 7, 6, 5, 4]; sh.tam = put(Z, [0]) || put([...Z, 3], [0, 90]);     // số tấm điền sau cùng, ưu tiên nằm ngang
}
