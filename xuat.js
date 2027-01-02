/* Xuất TIF CMYK (thêm kênh Spot trắng) và DXF. TIF được vẽ và ghi từng dải nên không tốn RAM theo cỡ tấm. */
'use strict';
const PX = 300 / 25.4, NL = 33, ML = 13; let LUT = null, INV = null, DXF = '';
async function loadData() {
  if (LUT) return; const [b, t] = await Promise.all([fetch('mau.bin'), fetch('khuon.dxf')]); if (!b.ok || !t.ok) throw Error('Không tải được bảng màu, hãy tải lại trang.');
  const u = new Uint8Array(await b.arrayBuffer()); INV = u.subarray(NL ** 3 * 4); DXF = await t.text(); LUT = u.subarray(0, NL ** 3 * 4);
}
/* RGB(A) -> CMYK(+trắng) đặt trên nền trắng: đổi màu trước, trộn sau, như Photoshop */
function toCMYK(s, out, ch) {
  const n = s.length / 4, F = new Float32Array(256), I = new Uint8Array(256), R = NL * NL * 4, G = NL * 4, B = 4; let last = -1, c0 = 0, c1 = 0, c2 = 0, c3 = 0;
  for (let i = 0; i < 256; i++) { const p = i / 255 * (NL - 1); I[i] = Math.min(NL - 2, p | 0); F[i] = p - I[i]; }
  for (let i = 0, a = 0, o = 0; i < n; i++, a += 4, o += ch) {
    const al = s[a + 3]; if (!al) { out[o] = out[o + 1] = out[o + 2] = out[o + 3] = 0; if (ch === 5) out[o + 4] = 255; continue; }
    const r = s[a], g = s[a + 1], b = s[a + 2];
    const id = r << 16 | g << 8 | b;
    if (id !== last) {
      last = id;
      if (id === 0xffffff) c0 = c1 = c2 = c3 = 0; else {
        const k = I[r] * R + I[g] * G + I[b] * B, x = F[r], y = F[g], z = F[b], q = [0, 0, 0, 0];
        for (let c = 0; c < 4; c++) { const e = k + c, l = (p) => LUT[p] + (LUT[p + B] - LUT[p]) * z, u = l(e) + (l(e + G) - l(e)) * y, v = l(e + R) + (l(e + R + G) - l(e + R)) * y; q[c] = (u + (v - u) * x + .5) | 0; }
        c0 = q[0]; c1 = q[1]; c2 = q[2]; c3 = q[3];
      }
    }
    if (al === 255) { out[o] = c0; out[o + 1] = c1; out[o + 2] = c2; out[o + 3] = c3; } else { out[o] = (c0 * al + 127) / 255; out[o + 1] = (c1 * al + 127) / 255; out[o + 2] = (c2 * al + 127) / 255; out[o + 3] = (c3 * al + 127) / 255; } if (ch === 5) { const w = (al - 64) * 2; out[o + 4] = 255 - (w < 0 ? 0 : w > 255 ? 255 : w); }
  }
}
function cmykToRGB(c, m, y, k, out, o) {
  const P = [c, m, y, k].map(v => v / 255 * (ML - 1)), I = P.map(v => Math.min(ML - 2, v | 0)), F = P.map((v, i) => v - I[i]); let r = 0, g = 0, b = 0;
  for (let q = 0; q < 16; q++) { let w = 1, e = 0; for (let i = 0; i < 4; i++) { const t = (q >> (3 - i)) & 1; w *= t ? F[i] : 1 - F[i]; e = e * ML + I[i] + t; } if (w) { e *= 3; r += w * INV[e]; g += w * INV[e + 1]; b += w * INV[e + 2]; } }
  out[o] = r + .5; out[o + 1] = g + .5; out[o + 2] = b + .5;
}
/* ---- LZW kiểu TIFF ---- */
const LZ = { key: new Int32Array(1 << 14), val: new Uint16Array(1 << 14), gen: new Int32Array(1 << 14), g: 0 };
function lzw(src) {
  let out = new Uint8Array(src.length / 2 + 1024 | 0), op = 0, acc = 0, nb = 0, bits = 9, next = 258; const M = (1 << 14) - 1;
  const put = (c) => { acc = (acc << bits | c) & 0x3fffffff; nb += bits; while (nb >= 8) { nb -= 8; if (op === out.length) { const n = new Uint8Array(out.length * 2); n.set(out); out = n; } out[op++] = acc >> nb & 255; } acc &= (1 << nb) - 1; };
  LZ.g++; put(256); let p = src[0];
  for (let i = 1; i < src.length; i++) {
    const c = src[i], key = p << 8 | c; let h = (key * 40503 >>> 4) & M; while (LZ.gen[h] === LZ.g && LZ.key[h] !== key) h = (h + 1) & M;
    if (LZ.gen[h] === LZ.g) { p = LZ.val[h]; continue; }
    put(p); LZ.gen[h] = LZ.g; LZ.key[h] = key; LZ.val[h] = next++; if (next === 512 || next === 1024 || next === 2048) bits++;
    if (next === 4095) { put(256); LZ.g++; next = 258; bits = 9; } p = c;
  }
  put(p); next++; if (next === 512 || next === 1024 || next === 2048) bits++; put(257); if (nb) { acc <<= 8 - nb; nb = 8; if (op === out.length) { const n = new Uint8Array(op + 1); n.set(out); out = n; } out[op++] = acc & 255; }
  return out.slice(0, op);
}
function unlzw(src, len) {
  const out = new Uint8Array(len), pre = new Uint16Array(4097), ch = new Uint8Array(4097), ln = new Uint16Array(4097); for (let i = 0; i < 256; i++) { ch[i] = i; ln[i] = 1; } let bits = 9, next = 258, old = -1, acc = 0, nb = 0, op = 0;
  for (let i = 0; op < len;) {
    while (nb < bits) { if (i >= src.length) return out; acc = (acc << 8 | src[i++]) & 0x7fffffff; nb += 8; } nb -= bits; const c = acc >> nb & ((1 << bits) - 1); acc &= (1 << nb) - 1;
    if (c === 257) break; if (c === 256) { bits = 9; next = 258; old = -1; continue; }
    if (old >= 0 && next < 4097) { let f = c < next ? c : old; while (f > 255) f = pre[f]; pre[next] = old; ch[next] = f; ln[next] = ln[old] + 1; next++; if (next === 511 || next === 1023 || next === 2047) bits++; }
    const L = ln[c]; for (let q = c, k = op + L - 1; k >= op; k--) { if (k < len) out[k] = ch[q]; q = pre[q]; } op += L; old = c;
  }
  return out;
}
/* ---- TIF ---- */
const be = (n, b) => Array.from({ length: b }, (_, i) => n / 2 ** (8 * (b - 1 - i)) & 255);
const irb = (id, d) => [56, 66, 73, 77, ...be(id, 2), 0, 0, ...be(d.length, 4), ...d, ...(d.length & 1 ? [0] : [])];
const PS = [...irb(1005, [1, 44, 0, 0, 0, 1, 0, 1, 1, 44, 0, 0, 0, 1, 0, 1]), ...irb(1006, [1, 49]), ...irb(1045, [0, 0, 0, 2, 0, 49, 0, 0]), ...irb(1053, [0, 0, 0, 4]), ...irb(1077, [0, 0, 0, 1, 0, 0, 255, 255, 0, 0, 0, 0, 0, 0, 0, 0, 2])];
/* nén PackBits một dòng, ghi vào out từ vị trí p, trả về vị trí mới */
function packRow(s, a, e, out, p) {
  while (a < e) {
    let r = a + 1; while (r < e && r - a < 128 && s[r] === s[a]) r++;
    if (r - a > 1) { out[p++] = 257 - (r - a); out[p++] = s[a]; a = r; continue; }
    const h = p++; let n = 0; while (a < e && n < 128 && !(a + 2 < e && s[a] === s[a + 1] && s[a] === s[a + 2])) { out[p++] = s[a++]; n++; } out[h] = n - 1;
  } return p;
}
/* Layer 1 của Photoshop: layer thường, chỗ không có hình là trong suốt, không khoá */
class Layer {
  constructor(W, H) { this.W = W; this.H = H; this.y = 0; this.cnt = Array.from({ length: 5 }, () => new Uint8Array(H * 2)); this.parts = [[], [], [], [], []]; this.size = Array(5).fill(2 + 2 * H); }
  add(D, o, ch, h) {     // D: RGBA của dải, o: CMYK(+trắng) phẳng của dải
    const W = this.W, n = W * h, P = new Uint8Array(n), out = new Uint8Array(n + Math.ceil(n / 64) + h * 4);
    for (let c = 0; c < 5; c++) {
      for (let i = 0, a = 3, q = c - 1; i < n; i++, a += 4, q += ch) { const al = D[a]; if (!c) P[i] = al; else if (!al) P[i] = 255; else if (al === 255) P[i] = 255 - o[q]; else { const v = (o[q] * 255 + (al >> 1)) / al | 0; P[i] = v > 255 ? 0 : 255 - v; } }
      let p = 0; for (let y = 0; y < h; y++) { const s = p; p = packRow(P, y * W, y * W + W, out, p); const l = p - s, k = (this.y + y) * 2; this.cnt[c][k] = l & 255; this.cnt[c][k + 1] = l >> 8; }
      this.parts[c].push(out.slice(0, p)); this.size[c] += p;
    } this.y += h;
  }
  async write(sink) {    // trả về số byte đã ghi
    const le = (v, n) => Array.from({ length: n }, (_, i) => Math.floor(v / 2 ** (8 * i)) & 255), tx = (t) => [...t].map(c => c.charCodeAt(0)), info = (k, d) => [...tx('MIB8'), ...tx(k).reverse(), ...le(d.length, 4), ...d], name = 'Layer 1', z = (n) => Array(n).fill(0);
    const extra = [...le(0, 4), ...le(40, 4), ...Array.from({ length: 10 }, () => [0, 0, 255, 255]).flat(), name.length, ...tx(name), ...info('luni', [...le(name.length, 4), ...tx(name).flatMap(c => [c, 0]), 0, 0]), ...info('lnsr', tx('ryal')), ...info('lyid', le(2, 4)), ...info('clbl', le(1, 4)), ...info('infx', z(4)), ...info('knko', z(4)), ...info('lspf', z(4)), ...info('lclr', z(8))];
    const rec = [...le(1, 2), ...z(8), ...le(this.H, 4), ...le(this.W, 4), ...le(5, 2), ...this.size.flatMap((s, c) => [...le(c ? c - 1 : 65535, 2), ...le(s, 4)]), ...tx('MIB8mron'), 255, 0, 8, 0, ...le(extra.length, 4), ...extra], n = rec.length + this.size.reduce((a, b) => a + b, 0); let t = 0;
    const put = async (b) => { b = b instanceof Uint8Array ? b : new Uint8Array(b); await sink.write(b); t += b.length; };
    await put([...tx('Adobe Photoshop Document Data Block\0MIB8ryaL'), ...le(n, 4), ...rec]);
    for (let c = 0; c < 5; c++) { await put([1, 0]); await put(this.cnt[c]); for (const b of this.parts[c]) await put(b); this.parts[c] = null; }
    await put([...z((4 - n % 4) % 4), ...tx('MIB8ksML'), ...le(14, 4), 0, 0, 255, 255, 0, 0, 0, 0, 0, 0, 50, 0, 128, 0, 0, 0, ...tx('MIB8ttaP'), ...z(4)]); return t;
  }
}
function ifd(at, W, H, ch, comp, rps, offs, cnts, ps) {
  const E = [], extra = []; let p = 0; const T = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8 };
  const tags = [[256, 4, [W]], [257, 4, [H]], [258, 3, Array(ch).fill(8)], [259, 3, [comp]], [262, 3, [5]], [273, 4, offs], [274, 3, [1]], [277, 3, [ch]], [278, 4, [rps]], [279, 4, cnts], [282, 5, [300, 1]], [283, 5, [300, 1]], [284, 3, [1]], [296, 3, [2]], [305, 2, [...'Xep File VTN\0'].map(c => c.charCodeAt(0))], ...(ch === 5 ? [[338, 3, [0]], [34377, 1, PS]] : []), ...(ps ? [[37724, 7, ps]] : [])];
  const base = at + 2 + tags.length * 12 + 4, le = (v, n) => Array.from({ length: n }, (_, i) => v / 2 ** (8 * i) & 255);
  for (const [id, t, v] of tags) { if (id === 37724) { E.push(...le(id, 2), ...le(t, 2), ...le(v[1], 4), ...le(v[0], 4)); continue; } const n = t === 5 ? v.length / 2 : v.length, sz = t === 5 ? 4 : T[t], d = v.flatMap(x => le(x, sz)); E.push(...le(id, 2), ...le(t, 2), ...le(n, 4)); if (d.length <= 4) { while (d.length < 4) d.push(0); E.push(...d); } else { E.push(...le(base + p, 4)); if (d.length & 1) d.push(0); for (const b of d) extra.push(b); p += d.length; } }
  return new Uint8Array([...le(tags.length, 2), ...E, 0, 0, 0, 0, ...extra]);
}
/* Bỏ mực nằm ngoài nét cắt và viền hình quá 0,4 mm, để khung chỉ mờ không in đè sang hình bên cạnh */
function clipArt(b, it) {
  const w = b.width, h = b.height, m = new OffscreenCanvas(w, h), x = m.getContext('2d'); x.scale(PX, PX); x.lineWidth = .8; x.lineJoin = 'round';
  for (const r of [...it.cuts, ...it.print]) { x.beginPath(); r.forEach((v, i) => i ? x.lineTo(v[0], v[1]) : x.moveTo(v[0], v[1])); x.closePath(); x.fill(); x.stroke(); }
  x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'source-in'; x.drawImage(b, 0, 0); b.close(); return m.transferToImageBitmap();
}
/* Hình xoay góc lẻ: lấy mẫu Lanczos một lần từ hình 300 DPI, có lật nếu cần, để không bị mềm nét */
function rotArt(b, it, k, fl) {
  const t = turn(k, it.w, it.h), sw = b.width, sh = b.height, c0 = new OffscreenCanvas(sw, sh), x0 = c0.getContext('2d', { willReadFrequently: true }); x0.drawImage(b, 0, 0); const D = x0.getImageData(0, 0, sw, sh).data; c0.width = 1;
  const W = Math.ceil(t.w * PX), H = Math.ceil(t.h * PX), out = new ImageData(W, H), O = out.data, Q = 512, K = new Float32Array((Q + 1) * 6), sinc = v => v ? Math.sin(Math.PI * v) / (Math.PI * v) : 1;
  for (let q = 0; q <= Q; q++) { let s = 0; for (let i = 0; i < 6; i++) { const v = i - 2 - q / Q, z = Math.abs(v) < 3 ? sinc(v) * sinc(v / 3) : 0; K[q * 6 + i] = z; s += z; } for (let i = 0; i < 6; i++) K[q * 6 + i] /= s; }
  const kx = sw / it.w, ky = sh / it.h, ux = (fl ? -1 : 1) * t.c / PX * kx, uy = (fl ? 1 : -1) * t.s / PX * ky;
  for (let j = 0, o = 0; j < H; j++) {
    const X = (fl ? t.w - .5 / PX : .5 / PX) - t.tx, Y = (j + .5) / PX - t.ty; let u = (X * t.c + Y * t.s) * kx - .5, v = (-X * t.s + Y * t.c) * ky - .5;
    for (let i = 0; i < W; i++, o += 4, u += ux, v += uy) {
      const iu = Math.floor(u), iv = Math.floor(v); if (iu < -3 || iv < -3 || iu > sw + 2 || iv > sh + 2) continue; const cu = Math.max(0, Math.min(sw - 1, iu)), cv = Math.max(0, Math.min(sh - 1, iv));
      if (!D[(cv * sw + cu) * 4 + 3] && !D[(Math.min(sh - 1, cv + 1) * sw + Math.min(sw - 1, cu + 1)) * 4 + 3] && !D[(cv * sw + Math.min(sw - 1, cu + 1)) * 4 + 3] && !D[(Math.min(sh - 1, cv + 1) * sw + cu) * 4 + 3]) continue;
      const a = Math.round((u - iu) * Q) * 6, e = Math.round((v - iv) * Q) * 6; let r = 0, g = 0, z = 0, al = 0;
      for (let y = 0; y < 6; y++) { const yy = iv + y - 2; if (yy < 0 || yy >= sh) continue; const wy = K[e + y]; for (let x = 0, p = (yy * sw + iu - 2) * 4; x < 6; x++, p += 4) { const xx = iu + x - 2; if (xx < 0 || xx >= sw) continue; const m = D[p + 3]; if (!m) continue; const f = wy * K[a + x] * m; r += D[p] * f; g += D[p + 1] * f; z += D[p + 2] * f; al += f; } }
      if (al < .5) continue; O[o] = r / al; O[o + 1] = g / al; O[o + 2] = z / al; O[o + 3] = al;
    }
  }
  x0.canvas.width = W; x0.canvas.height = H; x0.putImageData(out, 0, 0); return x0.canvas.transferToImageBitmap();
}
/* Lớp nền dưới hình: tô đặc nét cắt và vùng in rồi nới ra lay.nen mm, cắt lệch không lộ gỗ. Vẽ từ rộng vào hẹp nên 2 nền cạnh nhau chia đôi khe */
function underlay(lay, sh, fl) {
  const e = lay.nen, paths = new Map(), n = Math.ceil(e / .25), FX = (x, w) => fl ? lay.w - x - w : x, c = .5; if (!e) return null;
  const pa = (R) => { const q = new Path2D(); for (const r of R) { r.forEach((v, i) => i ? q.lineTo(v[0], v[1]) : q.moveTo(v[0], v[1])); q.closePath(); } return q; };
  const I = sh.items.map(p => { const it = lay.items[p.key], t = turn(p.k, it.w, it.h), s = fl ? -1 : 1; if (!paths.has(p.key)) { let o = 0; for (const r of it.cuts) for (const [x, y] of r) o = Math.max(o, -x, -y, x - it.w, y - it.h); paths.set(p.key, [pa(it.cuts), pa(it.print), pa([...it.cuts, ...it.print]), o + e + 1]); } const q = paths.get(p.key); return { q, col: it.nen, m: [t.c * PX * s, t.s * PX, -t.s * PX * s, t.c * PX, FX(p.x + t.tx, 0) * PX, (p.y + t.ty) * PX], a: (p.y - q[3]) * PX, b: (p.y + t.h + q[3]) * PX }; });
  const off = [...[0, lay.w - MARK].flatMap(x => [0, sh.h - MARK].map(y => [x, y, MARK, MARK])), ...[...sh.labels, sh.tag, sh.tam].filter(Boolean).map(t => [FX(t.x, t.w), t.y, t.w, t.h])];     // chừa ô đen ở góc và chữ
  return (cx, y0, h) => {
    const V = I.filter(q => q.a < y0 + h && q.b > y0); if (!V.length) return; cx.save(); cx.setTransform(1, 0, 0, 1, 0, -y0); const k = new Path2D(); k.rect(-9, y0 - 9, lay.w * PX + 18, h + 18); for (const [x, y, w, z] of off) k.rect((x - c) * PX, (y - c) * PX, (w + 2 * c) * PX, (z + 2 * c) * PX); cx.clip(k, 'evenodd'); cx.lineJoin = 'round';
    for (let i = n; i >= 0; i--) for (const { q, col, m } of V) { cx.setTransform(m[0], m[1], m[2], m[3], m[4], m[5] - y0); if (i) { cx.strokeStyle = col; cx.lineWidth = 2 * e * i / n; cx.stroke(q[2]); } else { cx.fillStyle = col; cx.fill(q[0], 'evenodd'); cx.fill(q[1], 'evenodd'); } }
    cx.restore();
  };
}
async function buildTif(sink, lay, sh, mat, useLzw, getArt, tick) {
  const W = Math.round(lay.w * PX), H = Math.round(sh.h * PX), ch = mat.white ? 5 : 4, fl = mat.mirror, BH = 512;
  const art = new Map(); let n = 0; const keys = [...new Set(sh.items.map(p => p.key))];
  for (const k of keys) { const it = lay.items[k]; art.set(k, clipArt(await getArt(it, Math.max(1, Math.round(it.w * PX)), Math.max(1, Math.round(it.h * PX))), it)); tick(.15 * ++n / keys.length); }
  const cv = new OffscreenCanvas(W, BH), cx = cv.getContext('2d', { willReadFrequently: true }); if (!cx) throw Error('Trình duyệt hết bộ nhớ, hãy đóng bớt tab.');
  const P = sh.items.map(p => {
    const it = lay.items[p.key], rw = turn(p.k, it.w, it.h).w; let b = art.get(p.key);
    if (!Number.isInteger(p.k)) { const n = p.key + '@' + p.k; if (!art.has(n)) art.set(n, rotArt(b, it, p.k, fl)); b = art.get(n); return { b, k: -1, x: Math.round((fl ? lay.w - p.x - rw : p.x) * PX), y: Math.round(p.y * PX), w: b.width, h: b.height }; }
    return { b, k: p.k, x: Math.round((fl ? lay.w - p.x - rw : p.x) * PX), y: Math.round(p.y * PX), w: p.k % 2 ? b.height : b.width, h: p.k % 2 ? b.width : b.height };
  });
  const under = underlay(lay, sh, fl), FX = (x) => fl ? lay.w - x : x, mk = Math.round(MARK * PX), offs = [], cnts = [], ly = Math.max(W, H) <= 30000 ? new Layer(W, H) : null; let at = 8, ps = null;   // Photoshop chỉ nhận layer tới 30000 điểm ảnh
  await sink.write(new Uint8Array(8));
  for (let y0 = 0; y0 < H; y0 += BH) {
    const h = Math.min(BH, H - y0); cx.setTransform(1, 0, 0, 1, 0, 0); cx.clearRect(0, 0, W, BH); cx.imageSmoothingEnabled = false; under?.(cx, y0, h);
    for (const q of P) {
      if (q.y >= y0 + h || q.y + q.h <= y0) continue; const m = [[1, 0, 0, 1, 0, 0], [0, 1, -1, 0, q.w, 0], [-1, 0, 0, -1, q.w, q.h], [0, -1, 1, 0, 0, q.h]][q.k];
      cx.setTransform(1, 0, 0, 1, q.x, q.y - y0); if (q.k < 0) { cx.drawImage(q.b, 0, 0); continue; } if (fl) cx.transform(-1, 0, 0, 1, q.w, 0); cx.transform(...m); cx.drawImage(q.b, 0, 0);
    }
    cx.setTransform(1, 0, 0, 1, 0, -y0); 
    cx.strokeStyle = '#f00'; cx.lineWidth = 5; cx.lineJoin = 'round'; for (const l of sh.lines) { cx.beginPath(); l.forEach(([x, y], i) => cx[i ? 'lineTo' : 'moveTo'](FX(x) * PX, y * PX)); cx.stroke(); }
    cx.fillStyle = '#000'; for (const x of [0, W - mk]) for (const y of [0, H - mk]) cx.fillRect(x, y, mk, mk);
    cx.textBaseline = 'alphabetic'; for (const t of [...sh.labels, sh.tag, sh.tam].filter(Boolean)) { const x = fl ? lay.w - t.x - t.w : t.x, z = t.size * .905;     // chân chữ Arial
      cx.font = Math.round(t.size * PX) + 'px Arial, sans-serif'; if (t.rot) cx.setTransform(0, -1, 1, 0, Math.round((x + z) * PX), Math.round((t.y + t.h) * PX) - y0); else cx.setTransform(1, 0, 0, 1, Math.round(x * PX), Math.round((t.y + z) * PX) - y0); cx.fillText(t.text, 0, 0); }
    const o = new Uint8Array(W * h * ch); const D = cx.getImageData(0, 0, W, h).data; toCMYK(D, o, ch); if (ly) ly.add(D, o, ch, h);
    if (useLzw) for (let y = 0; y < h; y += 64) { const z = lzw(o.subarray(y * W * ch, Math.min(h, y + 64) * W * ch)); offs.push(at); cnts.push(z.length); await sink.write(z); at += z.length; }
    else { await sink.write(o); at += o.length; } tick(.15 + .85 * (y0 + h) / H);
  }
  for (const b of art.values()) b.close();
  if (at & 1) { await sink.write(new Uint8Array(1)); at++; }
  if (ly) { const n = await ly.write(sink); ps = [at, n]; at += n; if (at & 1) { await sink.write(new Uint8Array(1)); at++; } }
  if (at > 4e9) throw Error('Tấm quá lớn cho định dạng TIF.');
  await sink.write(ifd(at, W, H, ch, useLzw ? 5 : 1, useLzw ? 64 : H, useLzw ? offs : [8], useLzw ? cnts : [W * H * ch], ps));
  await sink.head(new Uint8Array([73, 73, 42, 0, at & 255, at >>> 8 & 255, at >>> 16 & 255, at >>> 24 & 255])); await sink.close();
}
/* ---- đọc TIF (CMYK, CMYK + Spot, RGB, xám; không nén, LZW, ZIP) ---- */
async function readTif(buf) {
  const u = new Uint8Array(buf), d = new DataView(buf), L = u[0] === 73, g2 = (p) => d.getUint16(p, L), g4 = (p) => d.getUint32(p, L), T = {}; if (g2(2) !== 42) throw Error('Không hỗ trợ kiểu TIF này.');
  const o = g4(4), n = g2(o), SZ = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 7: 1 };
  for (let i = 0; i < n; i++) { const p = o + 2 + i * 12, id = g2(p), t = g2(p + 2), c = g4(p + 4), s = SZ[t] || 1; if (id > 340) continue; const q = c * s <= 4 ? p + 8 : g4(p + 8), v = []; for (let k = 0; k < Math.min(c, 1e6); k++) v.push(t === 3 ? g2(q + k * 2) : t === 4 ? g4(q + k * 4) : t === 5 ? g4(q + k * 8) / (g4(q + k * 8 + 4) || 1) : u[q + k]); T[id] = v; }
  const W = T[256][0], H = T[257][0], ch = (T[277] || [1])[0], comp = (T[259] || [1])[0], ph = (T[262] || [2])[0], pl = (T[284] || [1])[0], pred = (T[317] || [1])[0], rps = Math.min(H, (T[278] || [H])[0]);
  if (![1, 5, 8, 32946].includes(comp) || (T[258] || [8]).some(b => b !== 8) || ![0, 1, 2, 5].includes(ph) || !T[273] || W * H > 268e6) throw Error('Kiểu TIF này chưa hỗ trợ. Hãy lưu lại dạng 8 bit, nén LZW hoặc không nén.');
  const pc = pl === 2 ? 1 : ch, planes = pl === 2 ? ch : 1, A = new Uint8Array(W * H * ch), per = Math.ceil(H / rps);
  for (let s = 0; s < T[273].length; s++) {
    const pn = pl === 2 ? (s / per) | 0 : 0, y0 = (s % per) * rps, h = Math.min(rps, H - y0), len = W * h * pc; if (pn >= planes) break; let z = u.subarray(T[273][s], T[273][s] + T[279][s]);
    if (comp === 5) z = unlzw(z, len); else if (comp !== 1) z = new Uint8Array(await new Response(new Blob([z]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer());
    if (pred === 2) { z = Uint8Array.from(z); for (let y = 0; y < h; y++) for (let x = pc; x < W * pc; x++) z[y * W * pc + x] += z[y * W * pc + x - pc]; }
    if (pl === 2) for (let k = 0, b = (y0 * W) * ch + pn; k < len; k++, b += ch) A[b] = z[k]; else A.set(z.subarray(0, len), y0 * W * ch);
  }
  const im = new ImageData(W, H), D = im.data, ex = T[338] || []; let m = -1, r = [0, 0, 0];
  for (let i = 0, a = 0, b = 0; i < W * H; i++, a += ch, b += 4) {
    if (ph === 5) { const id = A[a] << 24 | A[a + 1] << 16 | A[a + 2] << 8 | A[a + 3]; if (id !== m || !i) { m = id; cmykToRGB(A[a], A[a + 1], A[a + 2], A[a + 3], r, 0); } D[b] = r[0]; D[b + 1] = r[1]; D[b + 2] = r[2]; D[b + 3] = ch > 4 ? 255 - A[a + 4] : 255; }
    else if (ph === 2) { D[b] = A[a]; D[b + 1] = A[a + 1]; D[b + 2] = A[a + 2]; const al = ch > 3 ? A[a + 3] : 255; D[b + 3] = al; if (ex[0] === 1 && al) for (let k = 0; k < 3; k++) D[b + k] = D[b + k] * 255 / al; }
    else { D[b] = D[b + 1] = D[b + 2] = ph ? A[a] : 255 - A[a]; D[b + 3] = 255; }
  }
  const dpi = T[282] ? T[282][0] * ((T[296] || [2])[0] === 3 ? 2.54 : 1) : null; return { im, dpi };
}
/* ---- DXF: mọi tấm cạnh nhau, gốc (0,0) là góc trên trái tấm 1, đơn vị mm ---- */
function buildDxf(lay, mat) {
  const o = []; let hd = 0x1000, X = 0; const f = (v) => String(+v.toFixed(4)), W = lay.w, FX = (x) => mat.mirror ? W - x : x;
  const ent = (t, layer, extra, sub) => o.push('0', t, '5', (hd++).toString(16).toUpperCase(), '330', '17', '100', 'AcDbEntity', '8', layer, ...extra, '100', sub);
  const poly = (P, layer, close) => { ent('LWPOLYLINE', layer, [], 'AcDbPolyline'); o.push('90', String(P.length), '70', close ? '1' : '0'); for (const [x, y] of P) o.push('10', f(X + x), '20', f(-y)); };
  const bz = new Map(), spline = (B, p, it) => {     // nét cong bậc 3, đúng kiểu SPLINE trong file xưởng
    const q = B.flatMap(c => c.slice(0, 3)); q.push(q[0]); const n = B.length, P = q.map(([x, y]) => rotPt(x, y, p.k, it.w, it.h)).map(([x, y]) => [FX(x + p.x), y + p.y]), K = [0, 0, 0, 0]; for (let i = 1; i < n; i++) K.push(i, i, i); K.push(n, n, n, n);
    ent('SPLINE', 'CAT', [], 'AcDbSpline'); o.push('210', '0', '220', '0', '230', '1', '70', '9', '71', '3', '72', String(K.length), '73', String(P.length), '74', '0', '42', '0.0000000001', '43', '0.0000000001'); for (const v of K) o.push('40', f(v)); for (const [x, y] of P) o.push('10', f(X + x), '20', f(-y), '30', '0');
  };
  const rect = (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
  const esc = (t) => [...t].map(c => c.charCodeAt(0) < 32 ? ' ' : c).join('');
  lay.sheets.forEach((sh, i) => {
    poly(rect(0, 0, W, sh.h), 'KHUNG_TAM', 1);
    for (const x of [0, W - MARK]) for (const y of [0, sh.h - MARK]) { const r = rect(x, y, MARK, MARK); poly(r, 'DAU_GOC', 1); ent('HATCH', 'DAU_GOC', ['62', '7'], 'AcDbHatch'); o.push('10', '0', '20', '0', '30', '0', '210', '0', '220', '0', '230', '1', '2', 'SOLID', '70', '1', '71', '0', '91', '1', '92', '3', '72', '0', '73', '1', '93', '4'); for (const [a, b] of r) o.push('10', f(X + a), '20', f(-b)); o.push('97', '0', '75', '0', '76', '1', '98', '0'); }
    for (const p of sh.items) { const it = lay.items[p.key]; if (!bz.has(p.key)) bz.set(p.key, it.cuts.map(curveOf)); for (const B of bz.get(p.key)) spline(B, p, it); }
    for (const t of [sh.tag, sh.tam]) if (t) { const x = mat.mirror ? W - t.x - t.w : t.x; ent('TEXT', 'CHU', [], 'AcDbText'); o.push('10', f(X + x + (t.rot ? t.size * .9 : 0)), '20', f(-t.y - (t.rot ? t.h : t.size * .9)), '30', '0', '40', f(t.size * .72), '1', esc(t.text), ...(t.rot ? ['50', '90'] : []), '100', 'AcDbText'); }     // vạch chia đơn và mã đơn chỉ nằm trong file in
    X += W + 100;
  });
  return DXF.replace('@@ENT@@', () => o.join('\n'));
}
/* ---- ZIP: nén bằng bộ nén có sẵn của trình duyệt (gzip cho sẵn cả CRC32), ghi thẳng ra nơi lưu ---- */
class Zip {
  constructor(sink) { this.sink = sink; this.at = 0; this.dir = []; }
  async put(b) { await this.sink.write(b); this.at += b.length; }
  async add(name, blob, tick = () => { }) {
    const le = (v, n) => Array.from({ length: n }, (_, i) => Math.floor(v / 2 ** (8 * i)) & 255), nm = [...new TextEncoder().encode(name)], d = new Date(), tm = d.getHours() << 11 | d.getMinutes() << 5 | d.getSeconds() >> 1, dt = d.getFullYear() - 1980 << 9 | d.getMonth() + 1 << 5 | d.getDate(), at = this.at;
    const head = [...le(0x0808, 2), ...le(8, 2), ...le(tm, 2), ...le(dt, 2)]; await this.put(new Uint8Array([80, 75, 3, 4, 20, 0, ...head, ...Array(12).fill(0), ...le(nm.length, 2), 0, 0, ...nm]));
    let done = 0; const a0 = this.at, rd = blob.stream().pipeThrough(new TransformStream({ transform(c, k) { done += c.length; tick(done / blob.size); k.enqueue(c); } })).pipeThrough(new CompressionStream('gzip')).getReader(); let skip = 10, tail = new Uint8Array(0);
    for (; ;) { const { done: end, value } = await rd.read(); if (end) break; let v = value; if (skip) { const k = Math.min(skip, v.length); skip -= k; v = v.subarray(k); if (!v.length) continue; } const j = new Uint8Array(tail.length + v.length); j.set(tail); j.set(v, tail.length); const k = Math.max(0, j.length - 8); if (k) await this.put(j.slice(0, k)); tail = j.slice(k); }
    const z = this.at - a0, crc = [...tail.subarray(0, 4)], sz = [...crc, ...le(z, 4), ...le(blob.size, 4)]; await this.put(new Uint8Array([80, 75, 7, 8, ...sz]));
    if (z > 0xfffffffe || blob.size > 0xfffffffe) throw Error('File in quá lớn để nén zip.'); this.dir.push({ at, nm, mid: [...head, ...sz] });
  }
  async end() {
    const le = (v, n) => Array.from({ length: n }, (_, i) => Math.floor(v / 2 ** (8 * i)) & 255), a0 = this.at, B = 0xffffffff;
    for (const e of this.dir) { const big = e.at >= B, x = big ? [1, 0, 8, 0, ...le(e.at, 8)] : []; await this.put(new Uint8Array([80, 75, 1, 2, big ? 45 : 20, 0, big ? 45 : 20, 0, ...e.mid, ...le(e.nm.length, 2), ...le(x.length, 2), ...Array(10).fill(0), ...le(big ? B : e.at, 4), ...e.nm, ...x])); }
    const n = this.dir.length, sz = this.at - a0, z64 = this.at; if (a0 >= B) await this.put(new Uint8Array([80, 75, 6, 6, ...le(44, 8), 45, 0, 45, 0, ...Array(8).fill(0), ...le(n, 8), ...le(n, 8), ...le(sz, 8), ...le(a0, 8), 80, 75, 6, 7, 0, 0, 0, 0, ...le(z64, 8), 1, 0, 0, 0]));
    await this.put(new Uint8Array([80, 75, 5, 6, 0, 0, 0, 0, ...le(n, 2), ...le(n, 2), ...le(sz, 4), ...le(Math.min(B, a0), 4), 0, 0])); await this.sink.close();
  }
}
