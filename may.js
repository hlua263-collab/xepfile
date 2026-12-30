/* Luồng xử lý nền: thêm hình, xếp, đo, xuất. Không gửi gì ra mạng. */
'use strict';
importScripts(...['hinh.js', 'xep.js', 'chen.js', 'cong.js', 'xuat.js'].map(f => f + self.location.search));
/* ---- kho hình trong trình duyệt ---- */
let DB; const db = () => DB ??= new Promise((ok, no) => { const r = indexedDB.open('xepfile', 1); r.onupgradeneeded = () => { r.result.createObjectStore('hinh'); r.result.createObjectStore('khac'); }; r.onsuccess = () => ok(r.result); r.onerror = () => no(Error('Trình duyệt chặn lưu trữ. Hãy tắt chế độ ẩn danh.')); });
const st = async (n, m, fn) => { const t = (await db()).transaction(n, m); return new Promise((ok, no) => { const r = fn(t.objectStore(n)); t.oncomplete = () => ok(r.result); t.onerror = t.onabort = () => no(Error('Hết chỗ lưu trong trình duyệt. Hãy bỏ bớt hình.')); }); };
const getItem = async (id) => { const r = await st('hinh', 'readonly', s => s.get(id)); if (!r) throw Error('Có hình không còn trong trình duyệt này. Hãy bỏ hình đó và thêm lại.'); return r; };

function parseName(n) {
  const o = { qty: 1 }; let m = n.match(/_SL\s*(\d+)/i); if (m) o.qty = Math.max(1, +m[1]);
  for (const [k, t] of [['h', 'KTDOC'], ['w', 'KTNGANG']]) { m = n.match(new RegExp(`_${t}\\s*(\\d+(?:[.,]\\d+)?)\\s*(mm|cm)?`, 'i')); if (m) o[k] = +m[1].replace(',', '.') * ((m[2] || 'cm').toLowerCase() === 'mm' ? 1 : 10); } return o;
}
async function readDpi(f) {              // PNG pHYs, JPEG JFIF
  const u = new Uint8Array(await f.slice(0, 1 << 17).arrayBuffer()), d = new DataView(u.buffer); let r = null;
  if (u[0] === 137) for (let p = 8; p + 12 < u.length;) { const n = d.getUint32(p), t = String.fromCharCode(...u.subarray(p + 4, p + 8)); if (t === 'pHYs' && u[p + 16] === 1) r = d.getUint32(p + 8) * .0254; if (t === 'IDAT') break; p += 12 + n; }
  else if (u[0] === 255 && u[1] === 216 && u[3] === 224 && u[6] === 74) r = u[13] === 1 ? d.getUint16(14) : u[13] === 2 ? d.getUint16(14) * 2.54 : null;
  return r && r >= 60 ? r : null;
}
function dropBg(im, tol = 22) {          // xoá nền một màu nối liền mép ảnh
  const { data: D, width: W, height: H } = im, E = [[], [], []], ed = []; for (let x = 0; x < W; x++) ed.push(x, (H - 1) * W + x); for (let y = 0; y < H; y++) ed.push(y * W, y * W + W - 1);
  for (const k of ed) for (let c = 0; c < 3; c++) E[c].push(D[k * 4 + c]); const bg = E.map(v => Uint8Array.from(v).sort()[v.length >> 1]);
  const like = (k) => Math.abs(D[k * 4] - bg[0]) <= tol && Math.abs(D[k * 4 + 1] - bg[1]) <= tol && Math.abs(D[k * 4 + 2] - bg[2]) <= tol; if (ed.filter(like).length < ed.length * .85) return false;
  const out = new Uint8Array(W * H), S = new Int32Array(W * H); let n = 0, c = 0; for (const k of ed) if (!out[k] && like(k)) { out[k] = 1; S[n++] = k; }
  while (n) { const k = S[--n], x = k % W; c++; if (x && !out[k - 1] && like(k - 1)) { out[k - 1] = 1; S[n++] = k - 1; } if (x < W - 1 && !out[k + 1] && like(k + 1)) { out[k + 1] = 1; S[n++] = k + 1; } if (k >= W && !out[k - W] && like(k - W)) { out[k - W] = 1; S[n++] = k - W; } if (k + W < out.length && !out[k + W] && like(k + W)) { out[k + W] = 1; S[n++] = k + W; } }
  if (c > W * H * .995) return false;
  for (let y = 0, k = 0; y < H; y++) for (let x = 0; x < W; x++, k++) { let v = 0; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const X = x + i, Y = y + j; if (X < 0 || Y < 0 || X >= W || Y >= H || out[Y * W + X]) v++; } D[k * 4 + 3] = out[k] ? 0 : v ? Math.max(0, 200 - v * 40) : 255; }
  return true;
}
async function addItem({ file, name, keepBg, dpi: given }) {
  const warn = [], ext = name.split('.').pop().toLowerCase(); let blob = file, dpi = given || null, bm;
  if (/^tiff?$/.test(ext)) { if (file.size > 1.6e9) throw Error('File TIF quá lớn để mở trong trình duyệt.'); await loadData(); const r = await readTif(await file.arrayBuffer()); dpi = r.dpi; const c = new OffscreenCanvas(r.im.width, r.im.height); c.getContext('2d').putImageData(r.im, 0, 0); blob = await c.convertToBlob(); }
  else if (!dpi) dpi = await readDpi(file);
  try { bm = await createImageBitmap(blob); } catch { throw Error('Không đọc được ảnh, file có thể hỏng.'); }
  const W = bm.width, H = bm.height; let x0 = W, y0 = H, x1 = -1, y1 = -1, op = 0;
  const scan = (D, w, h, oy) => { for (let y = 0, k = 3; y < h; y++) for (let x = 0; x < w; x++, k += 4) { const v = D[k]; if (v > 250) op++; if (v >= 24) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y + oy < y0) y0 = y + oy; if (y + oy > y1) y1 = y + oy; } } };
  const c = new OffscreenCanvas(W, Math.min(H, 1024)), cx = c.getContext('2d', { willReadFrequently: true });
  for (let y = 0; y < H; y += 1024) { const h = Math.min(1024, H - y); cx.clearRect(0, 0, W, 1024); cx.drawImage(bm, 0, -y); scan(cx.getImageData(0, 0, W, h).data, W, h, y); }
  if (op > W * H * .995 && !keepBg) {
    let ok = false; if (W * H <= 9e7) { const c2 = new OffscreenCanvas(W, H), q = c2.getContext('2d', { willReadFrequently: true }); q.drawImage(bm, 0, 0); const im = q.getImageData(0, 0, W, H); ok = dropBg(im); if (ok) { q.putImageData(im, 0, 0); blob = await c2.convertToBlob(); bm.close(); bm = await createImageBitmap(blob); x0 = W; y0 = H; x1 = y1 = -1; op = 0; scan(im.data, W, H, 0); } }
    warn.push(ok ? 'Ảnh không trong suốt, đã tự xoá nền một màu. Hãy xem kỹ viền.' : 'Ảnh không trong suốt và nền không phẳng: cắt theo khung chữ nhật. Nên dùng PNG đã tách nền.');
  }
  if (x1 < 0) throw Error('Hình trống (trong suốt hoàn toàn).');
  const crop = [x0, y0, x1 - x0 + 1, y1 - y0 + 1], [, , pw, ph] = crop, s = Math.min(1, 700 / Math.max(pw, ph)), t = new OffscreenCanvas(Math.max(1, Math.round(pw * s)), Math.max(1, Math.round(ph * s))), tx = t.getContext('2d'); tx.imageSmoothingQuality = 'high'; tx.drawImage(bm, ...crop, 0, 0, t.width, t.height); bm.close();
  const u = dpi || 300, g = parseName(name); let w = pw / u * 25.4, h = ph / u * 25.4; if (g.h) { w *= g.h / h; h = g.h; } else if (g.w) { h *= g.w / w; w = g.w; } else if (!dpi) warn.push('File không ghi DPI, đang tính theo 300 DPI. Hãy kiểm tra kích thước.');
  const id = [...crypto.getRandomValues(new Uint8Array(6))].map(v => v.toString(16).padStart(2, '0')).join('');
  const rec = { blob, crop, thumb: await t.convertToBlob() }; await st('hinh', 'readwrite', q => q.put(rec, id));
  return { id, name: name.normalize('NFC'), px: [pw, ph], w_mm: +w.toFixed(2), h_mm: +h.toFixed(2), qty: g.qty, warn };
}
const bitmap = async (id, w, h) => { const r = await getItem(id); return createImageBitmap(r.blob, ...r.crop, { resizeWidth: w, resizeHeight: h, resizeQuality: 'high' }); };

/* Thu phóng Lanczos như Photoshop/PIL: bộ thu nhỏ có sẵn của trình duyệt làm hình in bị mềm */
function taps(n, m) {                    // n điểm nguồn -> m điểm đích
  const sc = n / m, f = Math.max(1, sc), R = 3 * f, sinc = (x) => x ? Math.sin(Math.PI * x) / (Math.PI * x) : 1, out = [];
  for (let i = 0; i < m; i++) {
    const c = (i + .5) * sc, a = Math.max(0, Math.floor(c - R + .5)), b = Math.min(Math.ceil(n), Math.floor(c + R + .5)), k = new Float32Array(b - a); let s = 0;
    for (let q = a; q < b; q++) { const x = (q + .5 - c) / f, v = Math.abs(x) < 3 ? sinc(x) * sinc(x / 3) : 0; k[q - a] = v; s += v; } for (let q = 0; q < k.length; q++) k[q] /= s; out.push([a, k]);
  }
  return out;
}
async function printArt(id, w, h) {
  const r = await getItem(id), [cx0, cy0, pw, ph] = r.crop; if (pw === w && ph === h) return createImageBitmap(r.blob, ...r.crop);
  const bm = await createImageBitmap(r.blob), B = Math.max(1, Math.floor(Math.min(pw / w, ph / h) / 4)), sw = Math.ceil(pw / B), sh = Math.ceil(ph / B), SH = Math.max(B, Math.floor(256 / B) * B);
  const X = taps(pw / B, w), Y = taps(ph / B, h), c = new OffscreenCanvas(pw, SH), g = c.getContext('2d', { willReadFrequently: true }), out = new ImageData(w, h), O = out.data, row = new Float32Array(sw * 4), buf = new Map(); let oy = 0;
  const emit = (last) => {
    const acc = new Float32Array(w * 4);
    for (; oy < h; oy++) {
      const [a, k] = Y[oy]; if (a + k.length - 1 > last && last < sh - 1) return; acc.fill(0);
      for (let q = 0; q < k.length; q++) { const z = buf.get(Math.min(sh - 1, a + q)), v = k[q]; if (v) for (let i = 0; i < acc.length; i++) acc[i] += z[i] * v; }
      for (let i = 0, o = oy * w * 4; i < acc.length; i += 4, o += 4) { const al = Math.min(255, acc[i + 3]); if (al < .5) continue; const f = 255 / al; O[o] = acc[i] * f; O[o + 1] = acc[i + 1] * f; O[o + 2] = acc[i + 2] * f; O[o + 3] = al; }
      for (const y of buf.keys()) if (y < (Y[oy + 1]?.[0] ?? 0)) buf.delete(y);
    }
  };
  for (let y0 = 0; y0 < ph; y0 += SH) {
    const n = Math.min(SH, ph - y0); g.clearRect(0, 0, pw, SH); g.drawImage(bm, -cx0, -cy0 - y0); const D = g.getImageData(0, 0, pw, n).data;
    for (let y = 0; y < n; y += B) {
      row.fill(0); const e = Math.min(n, y + B);
      for (let j = y; j < e; j++) for (let x = 0, p = j * pw * 4; x < pw; x++, p += 4) { const al = D[p + 3]; if (!al) continue; const o = (B === 1 ? x : (x / B) | 0) * 4, m = al / 255; row[o] += D[p] * m; row[o + 1] += D[p + 1] * m; row[o + 2] += D[p + 2] * m; row[o + 3] += al; }
      if (B > 1) for (let x = 0; x < sw; x++) { const v = 1 / ((e - y) * Math.min(B, pw - x * B)); for (let k = 0; k < 4; k++) row[x * 4 + k] *= v; }
      const z = new Float32Array(w * 4); for (let i = 0; i < w; i++) { const [a, k] = X[i]; let r0 = 0, g0 = 0, b0 = 0, a0 = 0; for (let q = 0, p = a * 4; q < k.length; q++, p += 4) { const v = k[q]; r0 += row[p] * v; g0 += row[p + 1] * v; b0 += row[p + 2] * v; a0 += row[p + 3] * v; } const o = i * 4; z[o] = r0; z[o + 1] = g0; z[o + 2] = b0; z[o + 3] = a0; }
      const Yr = (y0 + y) / B; buf.set(Yr, z); emit(Yr);
    }
  }
  bm.close(); return createImageBitmap(out);
}
/* ---- dựng bản xếp ---- */
const GEO = new Map(); let L = null;
const mcx = new OffscreenCanvas(8, 8).getContext('2d'); const textW = (t) => { mcx.font = '200px Arial, sans-serif'; return mcx.measureText(t).width / 200 * TEXT; };
async function shapeOf(q, s, off, items, cache) {
  const w = +(+q.w_mm).toFixed(2), h = +(w * q.px[1] / q.px[0]).toFixed(2), key = `${q.id}|${w}|${q.hk || 0}`, hd = Math.max(1, Math.min(50, +q.hd || 3)), ring = Math.max(0, Math.min(20, +q.hr || 0)), holes = (q.holes || []).slice(0, 50).map(([x, y]) => [+(x * w).toFixed(3), +(y * h).toFixed(3)]); if (!(w >= 3 && w <= 3000)) throw Error(`Kích thước của ${q.name} không hợp lệ.`); if (cache[key]) return cache[key];
  const o = { offset: off, smooth: s.smooth_mm, join: s.join_mm, minHole: s.min_hole_mm, holes, hd, ring, name: holes.length ? q.name : '', pad: holes.reduce((m, [x, y]) => Math.max(m, hd / 2 + ring + Math.max(-x, -y, x - w, y - h)), 0), gap: s.gap_mm, pgap: s.print_gap_mm }, gk = key + JSON.stringify(o); let G = GEO.get(gk);
  if (!G) {
    const g = gridFor(w, h, o), c = new OffscreenCanvas(g.W, g.H), x = c.getContext('2d', { willReadFrequently: true }), tw = Math.max(1, Math.round(w / g.r)), th = Math.max(1, Math.round(h / g.r)), b = await bitmap(q.id, tw, th); x.imageSmoothingQuality = 'high'; x.drawImage(b, g.P, g.P, w / g.r, h / g.r); b.close();
    const D = x.getImageData(0, 0, g.W, g.H).data, a = new Uint8Array(g.W * g.H); for (let k = 0; k < a.length; k++) a[k] = D[k * 4 + 3]; G = makeGeometry(a, w, h, g, o); if (GEO.size > 200) GEO.clear(); GEO.set(gk, G);
  }
  const dpi = q.px[0] / w * 25.4, warn = [...G.warn]; if (G.parts > 1) warn.push(`Hình có ${G.parts} mảnh rời, mỗi mảnh cắt riêng. Muốn dính liền thì tăng "Nối mảnh rời" trong Thông số.`); if (dpi < 150) warn.push(`Ảnh chỉ đạt ${dpi.toFixed(0)} DPI ở cỡ này, in ra có thể mờ.`);
  items[key] = { id: q.id, name: q.name, w, h, holes, hd, ring, cuts: G.cuts, print: G.print, area: G.area, warn }; return cache[key] = { key, w, h, area: G.area, outer: G.outer, T: new Map() };
}
async function build({ req, mat, s }, tick) {
  const t0 = Date.now(), off = s.offsets[req.material], w = +req.w, h = +req.h, m = s.margin_mm; if (!(w >= 100 && w <= 1300 && h >= 100 && h <= 3000)) throw Error('Khổ ngang phải từ 100 đến 1300 mm, khổ dọc từ 100 đến 3000 mm.');
  NFP = new Map(); TT.clear(); RES = .5; const items = {}, cache = {}, notes = [], all = req.mode === 'bulk' ? req.items : req.orders.flatMap(o => o.items); let n = 0;
  for (const q of all) { tick(.5 * n++ / all.length, 'Đang dò viền'); await shapeOf(q, s, off, items, cache); }
  const big = Object.values(items).reduce((a, i) => Math.max(a, Math.hypot(i.w, i.h)), 0); RES = big <= 160 ? .25 : .5;
  const c = MARK + 1, tw = textW('goc   tam 99 (in 999 tam)') + 4, B = [[0, 0, c, c], [w - c, 0, c, c], [0, h - c, c, c], [w - c, h - c, c, c], [mat.mirror ? w - c - tw : c, 0, tw, c - 1]];
  const unit = (q) => Array(Math.max(0, Math.round(q.qty))).fill(cache[`${q.id}|${+(+q.w_mm).toFixed(2)}|${q.hk || 0}`]), tooBig = 'Có hình lớn hơn khổ tấm. Hãy giảm kích thước hoặc đổi khổ.', MAXU = 6000; let out, orders = [], sets = null, name; tick(.5, 'Đang xếp');
  if (req.mode === 'bulk') {
    const one = req.items.flatMap(unit); if (!one.length) throw Error('Chưa có hình nào để xếp.'); const by = req.by === 'sheets', want = Math.max(1, Math.round(req.count) || 1);
    const lim = by ? 1e6 : want, find = 'Đang tìm cách xếp nhiều hình nhất'; const room = (w - 2 * m) * (h - 2 * m), over = sumArea(one) >= room; let [k, full] = over ? [0, null] : maxSets(one, w, h, m, B, s.rotate, lim, q => tick(.5 + Math.min(1, q) * .1, find), w * h / one.reduce((a, u) => a + u.area, 0) * one.length < 250 ? 6000 : 12000);
    const many = (n) => Array(n).fill(one).flat(), tidyUp = (n, x, slack) => { const z = neat(many(n), w, h, m, B, s.rotate, 8000); return z && (slack || z.bottom() <= x.bottom() * 1.02 + 2) ? z : x; };
    for (let z; k && k < lim && one.length * (k + 1) <= 300 && (z = neat(many(k + 1), w, h, m, B, s.rotate, 2500, true)); k++) full = z;
    if (!over) [k, full] = await moreSets(one, k, full, w, h, m, B, s.rotate, lim, 28000, q => tick(.6 + Math.min(1, q) * .2, find)); if (k) full = tidyUp(k, full, true); const sat = q => tick(.8 + Math.min(1, q) * .15, 'Đang xếp sát lại'); out = [];
    if (!k) { if (want * one.length > MAXU) throw Error('Một bộ không vừa 1 tấm và số lượng quá lớn. Hãy giảm số bộ.'); const us = []; for (let i = 0; i < want; i++) us.push(...one); 
      let z = neatSheets(us, w, h, m, B, s.rotate, q => tick(.55 + q * .3, 'Đang xếp từng mẫu')); const nz = z ? z.reduce((a, q) => a + q[1], 0) : 1e6;
      if (nz > Math.ceil(sumArea(us) / room / .9)) { const [sh, lost] = bestPack([{ units: us }], w, h, m, B, s.rotate, 9000, sat); if (lost) throw Error(tooBig); if (sh.length < nz) { const same = new Map(); for (const x of sh) { const k = x.items.map(p => p.key).sort().join(); same.has(k) ? same.get(k)[1]++ : same.set(k, [x, 1]); } z = [...same.values()]; if (nz < 1e6) notes.push(`Xếp thẳng hàng từng mẫu phải dùng ${nz} tấm, nên đã xếp lồng nhau để còn ${sh.length} tấm.`); } }     // còn khả năng bớt được tấm: thử thêm cách lồng nhau
      out = z; sets = want; notes.push('Một bộ lớn hơn 1 tấm nên các bộ được xếp nối qua nhiều tấm.'); }
    else {
      const last = async (n) => { const us = Array(n).fill(one).flat(), [r, lost] = bestPack([{ units: us }], w, h, m, B, s.rotate, 9000, sat), z = thin(full, us, pressKinds(us, s.rotate), w, h, m, B); let x = r; if (lost || r.length > 1 || z.bottom() < r[0].bottom()) x = [z]; return [[tidyUp(n, await shorter(x[0], us, w, h, m, B, s.rotate, 14000, sat)), 1]]; };
      const copies = by ? want : Math.floor(want / k), rest = by ? 0 : want % k; sets = k * copies + rest; if (want === k && !by) out = await last(k); else if (copies) out.push([full, copies]); if (rest) out.push(...await last(rest)); if (by || want > k) notes.push(`Mỗi tấm đầy chứa ${k} bộ.`); }
    name = 'san xuat';
  } else {
    const todo = []; for (const o of req.orders) { const us = o.items.flatMap(unit); if (!us.length) continue; const code = String(o.code || '').trim().slice(0, 40); orders.push({ code, count: us.length }); todo.push({ units: us, label: code ? [code, textW(code) + 1, TEXT * 1.2] : null }); }
    if (!todo.length) throw Error('Chưa có hình nào để xếp.'); if (todo.reduce((a, o) => a + o.units.length, 0) > MAXU) throw Error(`Quá ${MAXU} hình trong một lần xếp. Hãy tách bớt đơn.`);
    const [sh, lost] = bestPack(todo, w, h, m, B, s.rotate, 9000, q => tick(.6 + Math.min(1, q) * .35, 'Đang xếp sát lại')); if (lost) throw Error(tooBig); if (todo.length === 1 && sh.length === 1) { const us = todo[0].units, x = await shorter(sh[0], us, w, h, m, B, s.rotate, 14000, q => tick(.95, 'Đang xếp sát lại')), z = neat(us, w, h, m, B.concat(x.labels.map(q => [q.x - 1, q.y - 1, q.w + 2, q.h + 2])), s.rotate), ok = z && z.bottom() <= x.bottom() * 1.02 + 2; if (ok) z.labels = x.labels; sh[0] = ok ? z : x; } out = sh.map(x => [x, 1]); name = orders.filter(o => o.code).map(o => orders.length > 1 && /^[\d .]{8,}$/.test(o.code) ? o.code.slice(-4) : o.code).join(',') || 'don le';
  }
  tick(.96, 'Đang tính số hình từng mẫu'); for (const [key, n] of await caps(Object.values(cache), w, h, m, B, s.rotate)) items[key].cap = n;
  NFP = new Map(); TT.clear(); L = finish({ id: Date.now().toString(36), material: req.material, mode: req.mode, name, w, h, set: { margin_mm: m, trim: s.trim }, items, orders, sets, notes, sheets: out.map(([x, copies]) => ({ copies, items: x.items, labels: x.labels, lines: x.lines })) });
  L.seconds = +((Date.now() - t0) / 1000).toFixed(1); return L;
}
function update({ id, sheets }) { if (!L || L.id !== id) throw Error('Bản xếp đã cũ, hãy bấm Xếp file lại.'); sheets.forEach((q, i) => L.sheets[i].items = q.map(p => ({ ...p, k: ((p.k % 4) + 4) % 4 }))); return { sheets: finish(L).sheets }; }

/* ---- xuất ---- */
const safe = (t) => t.replace(/đ/g, 'd').replace(/Đ/g, 'D').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[\\/:*?"<>|\x00-\x1f]/g, ' ').replace(/\s+/g, ' ').replace(/^[ .]+|[ .]+$/g, '').slice(0, 90) || 'don hang';
async function sinkOf(dir, name) {
  if (dir) { const f = await dir.getFileHandle(name, { create: true }), w = await f.createWritable(); let n = 0; return { write: (d) => { n += d.length; return w.write(d); }, head: (d) => w.write({ type: 'write', position: 0, data: d }), close: () => w.close(), abort: () => w.abort().catch(() => { }), size: () => n }; }
  const P = []; let n = 0, blob = null; return { write: async (d) => { n += d.length; P.push(new Blob([d])); }, head: async (d) => { P[0] = new Blob([d]); }, close: async () => { blob = new Blob(P, { type: 'application/octet-stream' }); }, abort() { }, size: () => n, blob: () => blob };
}
async function exportAll({ id, sheets, name, mat, lzw: z, dir }, tick) {
  await loadData(); if (!L || L.id !== id) throw Error('Bản xếp đã cũ, hãy bấm Xếp file lại.'); if (L.sheets.some(s => s.bad.length)) throw Error('Có hình đang chạm nhau hoặc ra ngoài khổ (viền đỏ). Hãy sửa trước khi xuất.');
  const base = `${safe(name || L.name)} - ${mat.file}`, n = L.sheets.length, tags = L.sheets.map((s, i) => 'goc' + (n > 1 ? `   tam ${i + 1}` : '') + (s.copies > 1 ? ` (in ${s.copies} tam)` : '')); let folder = '', d = dir;
  const names = []; let zn = base + '.zip';
  if (dir) { const t = new Date(), p = (v) => String(v).padStart(2, '0'); d = await dir.getDirectoryHandle(`${t.getFullYear()}-${p(t.getMonth() + 1)}-${p(t.getDate())}`, { create: true }); try { await d.getFileHandle(zn); zn = `${base} (${p(t.getHours())}h${p(t.getMinutes())}.${p(t.getSeconds())}).zip`; } catch { } folder = `${dir.name}\\${d.name}`; }
  const s = await sinkOf(d, zn), Z = new Zip(s);     // file cắt và file in chung một file zip
  const one = async (nm, tk, fn) => { const q = await sinkOf(null, nm); await fn(q); await Z.add(nm, q.blob(), tk); names.push(nm); };
  try {
    await one(`${base} - file cat.dxf`, undefined, async q => { await q.write(new TextEncoder().encode(buildDxf(L, mat, tags))); await q.close(); });
    for (let i = 0; i < n; i++) { const sh = L.sheets[i]; await one(`${base} - file in${n > 1 ? '-' + String(i + 1).padStart(2, '0') : ''}${sh.copies > 1 ? ` (in ${sh.copies} tam)` : ''}.tif`, q => tick((i + .6 + .4 * q) / n, `Đang nén file in ${i + 1}/${n}`), t => buildTif(t, L, sh, mat, tags[i], z, (it, w, h) => printArt(it.id, w, h), q => tick((i + .6 * q) / n, `Đang tạo file in ${i + 1}/${n}`))); }
    await Z.end();
  } catch (e) { s.abort(); if (d) await d.removeEntry(zn).catch(() => { }); throw e?.name === 'QuotaExceededError' ? Error('Ổ đĩa không đủ chỗ trống.') : e; }
  return { folder, base: zn.replace(/\.zip$/, ''), tif: n, names, files: [{ name: zn, mb: +(s.size() / 1e6).toFixed(1), blob: s.blob?.() }] };
}
async function prune({ keep }) { const ks = await st('hinh', 'readonly', s => s.getAllKeys()), K = new Set(keep), del = ks.filter(k => !K.has(k)); if (del.length) await st('hinh', 'readwrite', s => { let r; for (const k of del) r = s.delete(k); return r; }); return ks.filter(k => K.has(k)); }
const CMD = { addItem, build, update, exportAll, prune, thumb: async ({ id }) => (await getItem(id)).thumb };
let Q = Promise.resolve();
onmessage = ({ data: { n, cmd, arg } }) => { Q = Q.then(async () => { try { postMessage({ n, ok: await CMD[cmd](arg, (p, m) => postMessage({ n, p, m })) }); } catch (e) { console.error(e); postMessage({ n, err: /[À-ỹ]/.test(e?.message || '') ? e.message : 'Lỗi: ' + (e?.message || e) }); } }); };
