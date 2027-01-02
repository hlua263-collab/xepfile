/* Dò viền và nét cắt bằng trường khoảng cách (mm). Mọi trường: âm = bên trong hình. */
'use strict';
const INF = 1e20;

/* g: 0 tại ô hạt giống, INF chỗ khác -> bình phương khoảng cách; trả về chỉ số hạt giống gần nhất */
function edt1d(f, d, v, z, at, n) {
  v[0] = 0; z[0] = -INF; z[1] = INF;
  for (let q = 1, k = 0, s = 0; q < n; q++) {
    do { const r = v[k]; s = (f[q] - f[r] + q * q - r * r) / (q - r) / 2; } while (s <= z[k] && --k > -1);
    k++; v[k] = q; z[k] = s; z[k + 1] = INF;
  }
  for (let q = 0, k = 0; q < n; q++) { while (z[k + 1] < q) k++; const r = v[k]; d[q] = f[r] + (q - r) * (q - r); at[q] = r; }
}
function edt(g, W, H) {
  const n = Math.max(W, H), f = new Float64Array(n), d = new Float64Array(n), v = new Int32Array(n), z = new Float64Array(n + 1), at = new Int32Array(n), near = new Int32Array(W * H), row = new Int32Array(W);
  for (let x = 0; x < W; x++) { for (let y = 0; y < H; y++) f[y] = g[y * W + x]; edt1d(f, d, v, z, at, H); for (let y = 0; y < H; y++) { g[y * W + x] = d[y]; near[y * W + x] = at[y] * W + x; } }
  for (let y = 0; y < H; y++) { const o = y * W; for (let x = 0; x < W; x++) f[x] = g[o + x]; edt1d(f, d, v, z, at, W); for (let x = 0; x < W; x++) row[x] = near[o + at[x]]; for (let x = 0; x < W; x++) { g[o + x] = d[x]; near[o + x] = row[x]; } }
  return near;
}
/* khoảng cách có dấu (px) tới đường F = q; F < q là bên trong. Mép được nội suy giữa 2 ô nên không lệch theo lưới */
function sdf(F, W, H, q = 0) {
  const g = new Float32Array(W * H).fill(INF), sub = new Float32Array(W * H).fill(INF), cut = (a, b) => (a < 0) !== (b < 0) ? a / (a - b) : 9;
  for (let y = 0, k = 0; y < H; y++) for (let x = 0; x < W; x++, k++) {
    const v = F[k] - q, h = Math.min(x ? cut(v, F[k - 1] - q) : 9, x < W - 1 ? cut(v, F[k + 1] - q) : 9), u = Math.min(y ? cut(v, F[k - W] - q) : 9, y < H - 1 ? cut(v, F[k + W] - q) : 9);
    if (h < 9 || u < 9) { g[k] = 0; sub[k] = h > 8 ? u : u > 8 ? h : h + u ? h * u / Math.hypot(h, u) : 0; }
  }
  const near = edt(g, W, H);
  for (let y = 0, k = 0; y < H; y++) for (let x = 0; x < W; x++, k++) {
    const s = near[k]; let d = Math.sqrt(g[k]) + sub[s];
    if (g[k] < 1000) { const sx = s % W, sy = (s / W) | 0; for (let j = sy ? -1 : 0; j < 2 && sy + j < H; j++) for (let i = sx ? -1 : 0; i < 2 && sx + i < W; i++) { const b = sub[s + j * W + i]; if (b < d) { const e = Math.sqrt((sx + i - x) ** 2 + (sy + j - y) ** 2) + b; if (e < d) d = e; } } }
    g[k] = F[k] - q < 0 ? -d : d;
  }
  return g;
}

/* đường đồng mức 0 -> các vòng kín (toạ độ px, tâm ô = số nguyên). Diện tích dương = viền ngoài, âm = lỗ */
function contours(f, W, H) {
  const next = new Map(), pt = (e) => {
    const k = e >> 1, x = k % W, y = (k / W) | 0, a = f[k], b = f[e & 1 ? k + W : k + 1], t = a / (a - b);
    return e & 1 ? [x, y + t] : [x + t, y];
  };
  for (let y = 0; y < H - 1; y++) for (let x = 0; x < W - 1; x++) {
    const k = y * W + x, a = f[k] < 0, b = f[k + 1] < 0, c = f[k + W + 1] < 0, d = f[k + W] < 0;
    if (a === b && b === c && c === d) continue;
    const T = k * 2, R = (k + 1) * 2 + 1, B = (k + W) * 2, L = k * 2 + 1, code = a | b << 1 | c << 2 | d << 3;
    const s = (p, q) => next.set(p, q);       // phần trong luôn nằm bên phải hướng đi
    switch (code) {
      case 1: s(T, L); break; case 2: s(R, T); break; case 3: s(R, L); break; case 4: s(B, R); break;
      case 6: s(B, T); break; case 7: s(B, L); break; case 8: s(L, B); break; case 9: s(T, B); break;
      case 11: s(R, B); break; case 12: s(L, R); break; case 13: s(T, R); break; case 14: s(L, T); break;
      case 5: case 10: {
        const m = f[k] + f[k + 1] + f[k + W] + f[k + W + 1] < 0;
        if (code === 5) { if (m) { s(T, R); s(B, L); } else { s(T, L); s(B, R); } }
        else if (m) { s(R, B); s(L, T); } else { s(R, T); s(L, B); }
      }
    }
  }
  const out = [];
  while (next.size) {
    const st = next.keys().next().value, r = []; let e = st;
    do { r.push(pt(e)); const n = next.get(e); next.delete(e); e = n; } while (e !== undefined && e !== st);
    if (r.length > 2) out.push(r);
  }
  return out;
}
const area = (r) => { let s = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) s += r[j][0] * r[i][1] - r[i][0] * r[j][1]; return s / 2; };

function simplify(r, tol) {          // Douglas-Peucker cho vòng kín
  const n = r.length; if (n < 5) return r;
  let far = 0, m = -1;
  for (let i = 1; i < n; i++) { const d = (r[i][0] - r[0][0]) ** 2 + (r[i][1] - r[0][1]) ** 2; if (d > m) { m = d; far = i; } }
  const keep = new Uint8Array(n + 1), P = r.concat([r[0]]), st = [[0, far], [far, n]]; keep[0] = keep[far] = 1;
  while (st.length) {
    const [a, b] = st.pop(), [ax, ay] = P[a], dx = P[b][0] - ax, dy = P[b][1] - ay, L = dx * dx + dy * dy; let w = tol * tol, h = -1;
    for (let i = a + 1; i < b; i++) {
      let px = P[i][0] - ax, py = P[i][1] - ay;
      if (L > 0) { const t = Math.max(0, Math.min(1, (px * dx + py * dy) / L)); px -= t * dx; py -= t * dy; }
      const d = px * px + py * py; if (d > w) { w = d; h = i; }
    }
    if (h > 0) { keep[h] = 1; st.push([a, h], [h, b]); }
  }
  return r.filter((_, i) => keep[i]);
}

/* bỏ hạt vụn, trả về số mảnh thật */
function despeckle(a, W, H, minPx) {
  const lab = new Int32Array(a.length), st = [], cs = []; let n = 0;
  for (let s = 0; s < a.length; s++) {
    if (a[s] < .5 || lab[s]) continue;
    n++; lab[s] = n; st.push(s); let c = 0;
    while (st.length) {
      const k = st.pop(), x = k % W; c++;
      for (const q of [x ? k - 1 : -1, x < W - 1 ? k + 1 : -1, k - W, k + W]) if (q >= 0 && q < a.length && !lab[q] && a[q] >= .5) { lab[q] = n; st.push(q); }
    }
    cs[n] = c;
  }
  const big = Math.max(0, ...cs.filter(Boolean)), lim = Math.max(minPx, big * .0004); let left = 0;
  for (let i = 1; i <= n; i++) if (cs[i] >= lim) left++;
  if (left < n) for (let k = 0; k < a.length; k++) if (lab[k] && cs[lab[k]] < lim) a[k] = 0;
  return left;
}

/* Lưới dùng để tính 1 hình: r mm mỗi px, đệm P px quanh khung */
function gridFor(w, h, o) {
  const r = Math.max(.1, Math.max(w, h) / 1600);
  const P = Math.ceil((Math.max(0, o.offset) + Math.max(o.gap, o.pgap) / 2 + Math.max(o.smooth, o.join / 2) + (o.pad || 0) + 2) / r);
  return { r, P, W: Math.ceil(w / r) + 2 * P, H: Math.ceil(h / r) + 2 * P };
}

/* alpha: Uint8 trên lưới g. o: offset, smooth, join, minHole, holes [[x,y] mm], hd, ring, gap, pgap */
function makeGeometry(alpha, w, h, g, o) {
  const { r, P, W, H } = g, warn = [], mm = (c) => c.map(([x, y]) => [+((x + .5 - P) * r).toFixed(3), +((y + .5 - P) * r).toFixed(3)]);
  const a = new Float32Array(W * H);
  for (let k = 0; k < a.length; k++) { const v = alpha[k] / 255 - .43 + .5; a[k] = alpha[k] < 6 ? 0 : v > 1 ? 1 : v < 0 ? 0 : v; }
  const parts = despeckle(a, W, H, Math.max(4, 1 / (r * r)));
  if (!parts) throw Error('Hình quá nhỏ hoặc quá mờ để dò viền.');
  const dp = sdf(a.map(v => .5 - v), W, H), ringsOf = (f) => contours(f, W, H), R = Math.max(o.smooth, o.join / 2) / r, S = o.smooth / 2 / r;
  let d = dp;
  const close = (f, q) => { const n = sdf(f, W, H, q); for (let k = 0; k < n.length; k++) n[k] += q; return n; };
  if (R > 0) d = close(d, R);                        // lấp khe hẹp
  if (S > 0) { const neg = d.map(v => -v), q = close(neg, S); d = q.map(v => -v); }   // gọt gai nhọn
  if (R > 0 || S > 0) d = sdf(d, W, H);
  const outerArea = (cs) => cs.reduce((s, c) => s + area(c), 0) * r * r;
  const base = ringsOf(d), pr = ringsOf(dp), n0 = base.filter(c => area(c) > 0).length, off = o.offset / r;
  let dc = off ? d.map(v => v - off) : d, cut = off ? ringsOf(dc) : base;
  const good = (cs) => cs.filter(c => { const A = area(c) * r * r; return A > 0 ? A > 4 : 2 * Math.sqrt(-A / Math.PI) >= o.minHole; });
  cut = good(cut);
  if (!cut.some(c => area(c) > 0) || outerArea(cut) < outerArea(pr) * .25) {
    dc = d; cut = good(base); if (!cut.length) cut = base;
    warn.push('Hình quá mảnh so với độ ăn vào trong, nét cắt đang để sát viền.');
  } else { const n1 = cut.filter(c => area(c) > 0).length; if (o.offset < 0 && n1 > n0) warn.push(`Có chỗ hẹp hơn ${Math.abs(o.offset) * 2} mm nên nét cắt bị đứt thành ${n1} mảnh.`); }
  const circles = [];
  if (o.holes?.length) {                             // lỗ do người dùng đặt, kèm vành bao quanh nếu có
    const px = ([x, y]) => [x / r + P - .5, y / r + P - .5], near = (c, x, y) => { let m = 1e9; for (const q of c) for (let i = 0, j = q.length - 1; i < q.length; j = i++) m = Math.min(m, ptSeg(x, y, q[j], q[i])); return m; };
    if (o.ring > 0) {
      const R0 = (o.hd / 2 + o.ring) / r; dc = Float32Array.from(dc);
      o.holes.forEach((q, n) => { const [hx, hy] = px(q); if (!inside(hx, hy, cut) && near(cut, hx, hy) > R0 - .5 / r) throw Error(`Lỗ ${n + 1} của ${o.name}: vành không chạm vào hình. Hãy kéo lỗ lại gần hình.`); for (let y = 0, k = 0; y < H; y++) for (let x = 0; x < W; x++, k++) { const v = Math.hypot(x - hx, y - hy) - R0; if (v < dc[k]) dc[k] = v; } });
      cut = good(ringsOf(dc));
    }
    o.holes.forEach((q, n) => {
      const [hx, hy] = px(q); if (!inside(hx, hy, cut) || near(cut, hx, hy) < (o.hd / 2 + .45) / r || o.holes.some((z, m) => m < n && Math.hypot(z[0] - q[0], z[1] - q[1]) < o.hd + .45)) throw Error(`Lỗ ${n + 1} của ${o.name} sát mép, ra ngoài hình hoặc chồng lên lỗ khác. Hãy dời lỗ hoặc tăng vành.`);
      circles.push(Array.from({ length: 64 }, (_, i) => [+(q[0] + o.hd / 2 * Math.cos(i * Math.PI / 32)).toFixed(3), +(q[1] - o.hd / 2 * Math.sin(i * Math.PI / 32)).toFixed(3)]));
    });
  }
  const fin = (cs, t) => cs.map(c => mm(simplify(c, t / r))).filter(c => c.length > 2);
  return { cuts: [...fin(cut, .03), ...circles], print: fin(pr, .05), warn, parts, outer: outerOf(dc, dp, g, o), area: outerArea(cut) - circles.length * Math.PI * o.hd * o.hd / 4 };
}
/* màu viền ngoài cùng: màu gặp nhiều nhất trong dải sát mép hình. D: RGBA trên lưới r mm */
function edgeColor(D, W, H, r) {
  const n = W * H, F = new Float32Array(n); for (let k = 0; k < n; k++) F[k] = .5 - D[k * 4 + 3] / 255;
  const f = sdf(F, W, H), lo = Math.max(.1, r), hi = lo + .35, C = new Int32Array(4096); let P = [];
  for (let k = 0; k < n; k++) { const z = -f[k] * r; if (z >= lo && z <= hi && D[k * 4 + 3] > 250) P.push(k * 4); }
  if (P.length < 50) { P = []; for (let k = 0; k < n; k++) if (D[k * 4 + 3] > 127) P.push(k * 4); } if (!P.length) return '#ffffff';
  for (const p of P) C[(D[p] >> 4) << 8 | (D[p + 1] >> 4) << 4 | D[p + 2] >> 4]++;
  let best = -1, at = [0, 0, 0]; for (let c = 0; c < 4096; c++) { if (!C[c]) continue; const a = c >> 8, b = c >> 4 & 15, d = c & 15; let s = C[c] * .01; for (let i = Math.max(0, a - 1); i <= Math.min(15, a + 1); i++) for (let j = Math.max(0, b - 1); j <= Math.min(15, b + 1); j++) for (let k = Math.max(0, d - 1); k <= Math.min(15, d + 1); k++) s += C[i << 8 | j << 4 | k]; if (s > best) { best = s; at = [a, b, d]; } }
  const m = [0, 0, 0]; let q = 0; for (const p of P) if ([0, 1, 2].every(i => Math.abs((D[p + i] >> 4) - at[i]) <= 1)) { q++; for (let i = 0; i < 3; i++) m[i] += D[p + i]; }
  return '#' + m.map(v => Math.round(v / q).toString(16).padStart(2, '0')).join('');
}
const minmax = (a) => { let l = a[0], m = a[0]; for (const v of a) { if (v < l) l = v; if (v > m) m = v; } return [l, m]; };

/* Viền ngoài của vùng cấm (nét cắt + nửa khe, vùng in + nửa khe), mm. Lỗ bên trong coi như đã lấp */
function outerOf(dc, dp, g, o) {
  const { r, P, W, H } = g, g1 = o.gap / 2 / r + .1 / r, g2 = o.pgap / 2 / r + .1 / r, f = new Float32Array(W * H); for (let k = 0; k < f.length; k++) f[k] = Math.min(dc[k] - g1, dp[k] - g2);
  const cs = contours(f, W, H).filter(c => area(c) > 0).sort((a, b) => area(b) - area(a)), keep = []; for (const c of cs) if (!keep.some(q => inside(c[0][0], c[0][1], [q]))) keep.push(c);
  return keep.map(c => simplify(c, .03 / r).map(([x, y]) => [(x + .5 - P) * r, (y + .5 - P) * r]));
}
/* xoay k phần tư vòng (k lẻ được: 1/3 = 30 độ), góc trái trên của khung hình xoay vẫn ở (0,0) */
const turn = (k, w, h) => { const q = ((k % 4) + 4) % 4, a = q * Math.PI / 2, c = Number.isInteger(q) ? [1, 0, -1, 0][q] : Math.cos(a), s = Number.isInteger(q) ? [0, 1, 0, -1][q] : Math.sin(a); return { c, s, tx: Math.max(0, -c * w) + Math.max(0, s * h), ty: Math.max(0, -s * w) + Math.max(0, -c * h), w: Math.abs(c) * w + Math.abs(s) * h, h: Math.abs(s) * w + Math.abs(c) * h }; };
const rotPt = (x, y, k, w, h) => { const t = turn(k, w, h); return [x * t.c - y * t.s + t.tx, x * t.s + y * t.c + t.ty]; };
/* Lưới ô RES mm của hình đã xoay deg độ: ô nào bị chạm dù chỉ một phần cũng tính là đã dùng */
let RES = .5; const SUB = 5;             // hình nhỏ dùng lưới mịn 0,25 mm, xem build
function stampAt(outer, w, h, deg) {
  const t = turn(deg / 90, w, h), R = outer.map(r => r.map(([x, y]) => [x * t.c - y * t.s + t.tx, x * t.s + y * t.c + t.ty])); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const r of R) for (const [x, y] of r) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  const nw = Math.max(1, Math.ceil((x1 - x0) / RES)), nh = Math.max(1, Math.ceil((y1 - y0) / RES)), d = RES / SUB, L = Array.from({ length: nh * SUB }, () => []), rows = [], on = new Uint8Array(nw + 1);
  for (const r of R) for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    let [ax, ay] = r[j], [bx, by] = r[i]; if (ay === by) continue; if (ay > by) [ax, ay, bx, by] = [bx, by, ax, ay];
    for (let q = Math.max(0, Math.ceil((ay - y0) / d - .5)), y; q < L.length && (y = y0 + (q + .5) * d) < by; q++) L[q].push(ax + (bx - ax) * (y - ay) / (by - ay));
  }
  for (let j = 0; j < nh; j++) {
    on.fill(0); for (let q = j * SUB; q < (j + 1) * SUB; q++) { const v = L[q].sort((a, b) => a - b); for (let i = 0; i + 1 < v.length; i += 2) on.fill(1, Math.max(0, Math.floor((v[i] - x0) / RES)), Math.min(nw, Math.ceil((v[i + 1] - x0) / RES))); }
    const q = []; for (let i = 0, p = 0; i <= nw; i++) { const v = i < nw ? on[i] : 0; if (v !== p) { q.push(i); p = v; } } rows.push(q);
  }
  return { w: nw, h: nh, rows, ox: x0, oy: y0 };
}
