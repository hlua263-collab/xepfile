/* Khớp nét cắt thành đường cong Bezier bậc 3 ít điểm neo, đúng kiểu nét bút của Illustrator. Cùng cách tính với cong.py */
'use strict';
const CTOL = .12;
const hyp = Math.hypot, unit = (x, y) => { const l = Math.max(1e-9, hyp(x, y)); return [x / l, y / l]; };
function circleOf(P) {
  if (P.length < 16) return null; let cx = 0, cy = 0; for (const [x, y] of P) { cx += x / P.length; cy += y / P.length; } const r = P.map(([x, y]) => hyp(x - cx, y - cy)), R = r.reduce((a, b) => a + b, 0) / r.length; if (r.some(v => Math.abs(v - R) > .02)) return null;
  const k = .5522847498 * R, q = [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 0]], out = []; for (let i = 0; i < 4; i++) { const [ax, ay] = q[i], [bx, by] = q[i + 1], a = [cx + ax * R, cy + ay * R], b = [cx + bx * R, cy + by * R]; out.push([a, [a[0] + bx * k, a[1] + by * k], [b[0] + ax * k, b[1] + ay * k], b]); } return out;
}
/* parabol bình phương tối thiểu qua các điểm P tại tham số u -> [điểm tại 0, hướng] */
function parab(u, P) {
  const S = [0, 0, 0, 0, 0], X = [0, 0, 0], Y = [0, 0, 0]; u.forEach((v, i) => { let p = 1; for (let k = 0; k < 5; k++) { S[k] += p; if (k < 3) { X[k] += p * P[i][0]; Y[k] += p * P[i][1]; } p *= v; } });
  const [a, b, c, d, e] = S, D = a * (c * e - d * d) - b * (b * e - c * d) + c * (b * d - c * c), sol = (r) => [(r[0] * (c * e - d * d) - b * (r[1] * e - d * r[2]) + c * (r[1] * d - c * r[2])) / D, (a * (r[1] * e - r[2] * d) - r[0] * (b * e - c * d) + c * (b * r[2] - c * r[1])) / D], x = sol(X), y = sol(Y); return [[x[0], y[0]], unit(x[1], y[1])];
}
class CLoop {
  constructor(ring) {
    const R = ring.filter((p, i) => { const q = ring[(i || ring.length) - 1]; return hyp(p[0] - q[0], p[1] - q[1]) > 1e-6; }), P = this.P = [];
    R.forEach((a, i) => { const b = R[(i + 1) % R.length], n = Math.max(1, Math.ceil(hyp(b[0] - a[0], b[1] - a[1]) / .4)); for (let k = 0; k < n; k++) P.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); });
    this.s = [0]; for (let i = 0; i < P.length; i++) { const b = P[(i + 1) % P.length]; this.s.push(this.s[i] + hyp(b[0] - P[i][0], b[1] - P[i][1])); } this.L = this.s[P.length];
  }
  at(s) { s = ((s % this.L) + this.L) % this.L; let a = 0, b = this.P.length; while (b - a > 1) { const m = (a + b) >> 1; if (this.s[m] <= s) a = m; else b = m; } const p = this.P[a], q = this.P[(a + 1) % this.P.length], t = (s - this.s[a]) / Math.max(1e-12, this.s[a + 1] - this.s[a]); return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]; }
  turn(w) { return this.P.map((p, i) => { const u = this.at(this.s[i] - w), v = this.at(this.s[i] + w), ax = p[0] - u[0], ay = p[1] - u[1], bx = v[0] - p[0], by = v[1] - p[1]; return Math.abs(Math.atan2(ax * by - ay * bx, ax * bx + ay * by)) * 180 / Math.PI; }); }
  corners() {
    const w = Math.min(1.2, this.L / 16), a = this.turn(w), b = this.turn(2 * w), out = [];
    for (const i of a.map((_, i) => i).sort((p, q) => a[q] - a[p] || p - q)) if ((a[i] > 50 || a[i] > 16 && b[i] < 1.5 * a[i]) && out.every(q => { const d = Math.abs(this.s[i] - q); return Math.min(d, this.L - d) > 1.5 * w; })) out.push(this.s[i]);
    return out.sort((p, q) => p - q);
  }
  near(s, lo, hi) { const u = Array.from({ length: 15 }, (_, i) => -lo + (hi + lo) * i / 14); return parab(u, u.map(v => this.at(s + v))); }
  side(s, d, skip, room) { const r = Math.max(skip + .6, Math.min(4, room * .45)), u = Array.from({ length: 12 }, (_, i) => (r - skip) * i / 11); return parab(u, u.map(v => this.at(s + d * (skip + v)))); }
}
function fitBez(P, a, b, ta, tb) {
  const n = P.length, t = [0]; for (let i = 1; i < n; i++) t.push(t[i - 1] + hyp(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); const L = t[n - 1]; for (let i = 0; i < n; i++) t[i] /= Math.max(L, 1e-9); let best = null;
  for (let it = 0; it < 6; it++) {
    let aa = 0, ab = 0, bb = 0, ar = 0, br = 0; const tt = ta[0] * tb[0] + ta[1] * tb[1];
    for (let i = 0; i < n; i++) { const v = t[i], m = 1 - v, A = 3 * m * m * v, B = 3 * m * v * v, F = m * m * m + A, G = v * v * v + B, rx = P[i][0] - F * a[0] - G * b[0], ry = P[i][1] - F * a[1] - G * b[1]; aa += A * A; ab += A * B * tt; bb += B * B; ar += A * (ta[0] * rx + ta[1] * ry); br += B * (tb[0] * rx + tb[1] * ry); }
    const D = aa * bb - ab * ab; let x = L / 3, y = L / 3; if (D > 1e-9) { x = (ar * bb - br * ab) / D; y = (br * aa - ar * ab) / D; }
    if (!(x > .02 * L && x < 1.2 * L && y > .02 * L && y < 1.2 * L)) x = y = hyp(b[0] - a[0], b[1] - a[1]) / 3;
    const c = [a, [a[0] + ta[0] * x, a[1] + ta[1] * x], [b[0] + tb[0] * y, b[1] + tb[1] * y], b], e = Array(n); let mx = 0;
    for (let i = 0; i < n; i++) {
      const v = t[i], m = 1 - v, q = [0, 0], d1 = [0, 0], d2 = [0, 0]; for (let k = 0; k < 2; k++) { q[k] = m * m * m * c[0][k] + 3 * m * m * v * c[1][k] + 3 * m * v * v * c[2][k] + v * v * v * c[3][k] - P[i][k]; d1[k] = 3 * (m * m * (c[1][k] - c[0][k]) + 2 * m * v * (c[2][k] - c[1][k]) + v * v * (c[3][k] - c[2][k])); d2[k] = 6 * (m * (c[2][k] - 2 * c[1][k] + c[0][k]) + v * (c[3][k] - 2 * c[2][k] + c[1][k])); }
      e[i] = hyp(q[0], q[1]); mx = Math.max(mx, e[i]); const w = d1[0] * d1[0] + d1[1] * d1[1] + q[0] * d2[0] + q[1] * d2[1]; if (Math.abs(w) > 1e-9) t[i] = v - (q[0] * d1[0] + q[1] * d1[1]) / w; t[i] = Math.min(1, Math.max(0, t[i]));
    }
    if (!best || mx < best[2]) best = [c, e, mx];
  } return best;
}
function crossAt(p, a, q, b) { const D = a[1] * b[0] - a[0] * b[1]; if (Math.abs(D) < .12) return null; const k = ((q[1] - p[1]) * b[0] - (q[0] - p[0]) * b[1]) / D; return [p[0] + a[0] * k, p[1] + a[1] * k]; }
/* vòng kín -> danh sách đoạn Bezier (4 điểm mỗi đoạn) nối nhau */
function curveOf(R) {
  const got = circleOf(R); if (got) return got; const [x0, x1] = minmax(R.map(p => p[0])), [y0, y1] = minmax(R.map(p => p[1])), tol = Math.min(.15, Math.max(CTOL, Math.max(x1 - x0, y1 - y0) / 2800)), o = new CLoop(R), cs = o.corners(), n = cs.length, mod = v => ((v % o.L) + o.L) % o.L, neg = v => [-v[0], -v[1]]; let nodes = [];
  const pull = (p, x, lim) => { const dx = x[0] - p[0], dy = x[1] - p[1], k = Math.min(1, lim / Math.max(hyp(dx, dy), 1e-9)); return [p[0] + dx * k, p[1] + dy * k]; };
  const smooth = (s, lo = 9, hi = 9) => { const w = Math.min(2.2, o.L / 24, lo * .9, hi * .9), [p, v] = o.near(s, w, w); return { s, p: pull(o.at(s), p, tol / 2), a: v, b: neg(v), c: false }; };
  cs.forEach((s, i) => {
    const n1 = mod(cs[(i + 1) % n] - s) || o.L, n0 = mod(s - cs[(i + n - 1) % n]) || o.L, p = o.at(s); let big = 0, skip = Math.min(.5, n1 / 6, n0 / 6), g = 0, X, p1, t1, p0, t0;
    for (let k = 0; k < 3; k++) { [p1, t1] = o.side(s, 1, skip, n1); [p0, t0] = o.side(s, -1, skip, n0); X = crossAt(p1, t1, p0, t0); if (!X) break; g = hyp(X[0] - p[0], X[1] - p[1]); const half = Math.acos(Math.max(-1, Math.min(1, -(t1[0] * t0[0] + t1[1] * t0[1])))) / 2; big = g / Math.max(1e-6, 1 / Math.cos(Math.min(half, 1.4)) - 1) * half; skip = Math.min(Math.max(.3, big * 1.05), n1 / 4, n0 / 4); }
    if (X && g > 1.6 * tol && big * 1.05 < Math.min(n0, n1) / 4) nodes.push({ s: mod(s - skip), p: p0, a: neg(t0), b: t0, c: false }, { s: mod(s + skip), p: p1, a: t1, b: neg(t1), c: false });
    else nodes.push({ s, p: X ? pull(p, X, tol) : p, a: t1, b: t0, c: true });
  });
  if (!nodes.length) { let k = 0; o.P.forEach((p, i) => { if (p[1] < o.P[k][1]) k = i; }); nodes = [0, 1, 2, 3].map(q => smooth(mod(o.s[k] + o.L * q / 4))); }
  nodes.sort((a, b) => a.s - b.s); const out = [];
  const pts = (s0, s1) => { const k = Math.min(400, Math.max(6, Math.ceil((s1 - s0) / .3))); return Array.from({ length: k + 1 }, (_, i) => s0 + (s1 - s0) * i / k); };
  const piece = (A, B, s0, s1) => { const u = pts(s0, s1), [c, e] = fitBez(u.map(v => o.at(v)), A.p, B.p, A.a, B.b); return [c, e.every((v, i) => v <= (A.c && u[i] - s0 < .9 || B.c && s1 - u[i] < .9 ? 2 * tol : tol))]; };
  const run = (A, B, s0, s1) => {
    const dx = B.p[0] - A.p[0], dy = B.p[1] - A.p[1], l = hyp(dx, dy);
    if (l > 1e-6 && pts(s0, s1).every(v => { const q = o.at(v); return Math.abs((q[0] - A.p[0]) * dy - (q[1] - A.p[1]) * dx) / l < tol / 2; })) { out.push([A.p, [A.p[0] + dx / 3, A.p[1] + dy / 3], [B.p[0] - dx / 3, B.p[1] - dy / 3], B.p]); return; }
    for (let m = 1; m < 5; m++) { const u = Array.from({ length: m + 1 }, (_, i) => s0 + (s1 - s0) * i / m), N = [A, ...u.slice(1, -1).map(x => smooth(x, x - s0, s1 - x)), B], r = u.slice(1).map((_, i) => piece(N[i], N[i + 1], u[i], u[i + 1])); if (r.every(x => x[1]) || s1 - s0 < 1) { for (const x of r) out.push(x[0]); return; } }
    const h = (s0 + s1) / 2, M = smooth(h, h - s0, s1 - h); run(A, M, s0, h); run(M, B, h, s1);
  };
  nodes.forEach((A, i) => { const B = nodes[(i + 1) % nodes.length]; run(A, B, A.s, B.s > A.s ? B.s : B.s + o.L); }); return out;
}
