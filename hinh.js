/* Dò viền và nét cắt bằng trường khoảng cách (mm). Mọi trường: âm = bên trong hình. */
'use strict';
const INF = 1e20;

function edt1d(f, d, v, z, n) {
  v[0] = 0; z[0] = -INF; z[1] = INF;
  for (let q = 1, k = 0, s = 0; q < n; q++) {
    do { const r = v[k]; s = (f[q] - f[r] + q * q - r * r) / (q - r) / 2; } while (s <= z[k] && --k > -1);
    k++; v[k] = q; z[k] = s; z[k + 1] = INF;
  }
  for (let q = 0, k = 0; q < n; q++) { while (z[k + 1] < q) k++; const r = v[k]; d[q] = f[r] + (q - r) * (q - r); }
}
function edt(g, W, H) {
  const n = Math.max(W, H), f = new Float64Array(n), d = new Float64Array(n), v = new Int32Array(n), z = new Float64Array(n + 1);
  for (let x = 0; x < W; x++) { for (let y = 0; y < H; y++) f[y] = g[y * W + x]; edt1d(f, d, v, z, H); for (let y = 0; y < H; y++) g[y * W + x] = d[y]; }
  for (let y = 0; y < H; y++) { const o = y * W; for (let x = 0; x < W; x++) f[x] = g[o + x]; edt1d(f, d, v, z, W); for (let x = 0; x < W; x++) g[o + x] = d[x]; }
}
/* độ phủ 0..1 -> khoảng cách có dấu, đơn vị px */
function sdf(a, W, H) {
  const o = new Float32Array(W * H), i = new Float32Array(W * H);
  for (let y = 0, k = 0; y < H; y++) for (let x = 0; x < W; x++, k++) {
    let v = a[k];
    if (v > 0 && v < 1) {       // vùng mờ rộng (bóng đổ) không phải mép hình
      const s = v < .5, e = (q) => (a[q] < .5) !== s;
      if (!((x && e(k - 1)) || (x < W - 1 && e(k + 1)) || (y && e(k - W)) || (y < H - 1 && e(k + W)))) v = s ? 0 : 1;
    }
    const t = .5 - v;
    o[k] = v >= 1 ? 0 : v <= 0 ? INF : t > 0 ? t * t : 0;
    i[k] = v >= 1 ? INF : v <= 0 ? 0 : t < 0 ? t * t : 0;
  }
  edt(o, W, H); edt(i, W, H);
  for (let k = 0; k < o.length; k++) o[k] = Math.sqrt(o[k]) - Math.sqrt(i[k]);
  return o;
}
const cover = (f, off) => { const a = new Float32Array(f.length); for (let k = 0; k < a.length; k++) { const v = .5 - f[k] + off; a[k] = v < 0 ? 0 : v > 1 ? 1 : v; } return a; };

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
  const dp = sdf(a, W, H), ringsOf = (f) => contours(f, W, H), R = Math.max(o.smooth, o.join / 2) / r, S = o.smooth / 2 / r;
  let d = dp;
  const close = (f, q) => { const n = sdf(cover(f, q), W, H); for (let k = 0; k < n.length; k++) n[k] += q; return n; };
  if (R > 0) d = close(d, R);                        // lấp khe hẹp
  if (S > 0) { const neg = d.map(v => -v), q = close(neg, S); d = q.map(v => -v); }   // gọt gai nhọn
  if (R > 0 || S > 0) d = sdf(cover(d, 0), W, H);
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
  return { cuts: [...fin(cut, .03), ...circles], print: fin(pr, .05), warn, parts, stamp: stampOf(dc, dp, w, h, g, o), area: outerArea(cut) - circles.length * Math.PI * o.hd * o.hd / 4 };
}
const minmax = (a) => { let l = a[0], m = a[0]; for (const v of a) { if (v < l) l = v; if (v > m) m = v; } return [l, m]; };

/* Lưới ô RES mm phủ kín vùng cấm (nét cắt + nửa khe, vùng in + nửa khe), đã lấp lỗ */
const RES = .5;
function stampOf(dc, dp, w, h, g, o) {
  const { r, P, W, H } = g, g1 = o.gap / 2 / r + .1 / r, g2 = o.pgap / 2 / r + .1 / r, hit = (k) => dc[k] < g1 || dp[k] < g2;
  let x0 = W, y0 = H, x1 = 0, y1 = 0;
  for (let y = 0, k = 0; y < H; y++) for (let x = 0; x < W; x++, k++) if (hit(k)) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  const s = RES / r, nw = Math.ceil((x1 - x0 + 1) / s), nh = Math.ceil((y1 - y0 + 1) / s), m = new Uint8Array(nw * nh);
  for (let j = 0; j < nh; j++) for (let i = 0; i < nw; i++) {
    const a = Math.floor(x0 + i * s), b = Math.min(x1, Math.ceil(x0 + (i + 1) * s)), c = Math.floor(y0 + j * s), e = Math.min(y1, Math.ceil(y0 + (j + 1) * s));
    q: for (let y = c; y <= e; y++) for (let x = a; x <= b; x++) if (hit(y * W + x)) { m[j * nw + i] = 1; break q; }
  }
  const st = [], out = new Uint8Array(nw * nh), push = (i, j) => { const k = j * nw + i; if (i >= 0 && j >= 0 && i < nw && j < nh && !m[k] && !out[k]) { out[k] = 1; st.push(k); } };
  for (let i = 0; i < nw; i++) { push(i, 0); push(i, nh - 1); } for (let j = 0; j < nh; j++) { push(0, j); push(nw - 1, j); }
  while (st.length) { const k = st.pop(), i = k % nw, j = (k / nw) | 0; push(i - 1, j); push(i + 1, j); push(i, j - 1); push(i, j + 1); }
  for (let k = 0; k < m.length; k++) m[k] = out[k] ? 0 : 1;
  const ox = (x0 - P) * r, oy = (y0 - P) * r, L = [];
  for (let k = 0; k < 4; k++) {
    const kw = k % 2 ? nh : nw, kh = k % 2 ? nw : nh, at = [(i, j) => j * nw + i, (i, j) => (nh - 1 - i) * nw + j, (i, j) => (nh - 1 - j) * nw + nw - 1 - i, (i, j) => i * nw + nw - 1 - j][k];
    const rows = [];
    for (let j = 0; j < kh; j++) { const q = []; for (let i = 0, on = 0; i <= kw; i++) { const v = i < kw && m[at(i, j)]; if (v && !on) { q.push(i); on = 1; } else if (!v && on) { q.push(i); on = 0; } } rows.push(q); }
    const X = ox + nw * RES, Y = oy + nh * RES;
    L.push({ w: kw, h: kh, rows, ox: [ox, h - Y, w - X, oy][k], oy: [oy, ox, h - Y, w - X][k] });
  }
  return L;
}
const rotPt = (x, y, k, w, h) => k === 0 ? [x, y] : k === 1 ? [h - y, x] : k === 2 ? [w - x, h - y] : [y, w - x];
