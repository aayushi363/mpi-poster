/* Minimal QR code encoder (byte mode, error correction level M, versions 1-10).
   Renders an SVG of a URL into any element marked data-qr. */
(function () {
  var TOTAL = [0, 26, 44, 70, 100, 134, 172, 196, 242, 292, 346];
  var ECC = [0, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26];
  var BLOCKS = [0, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5];
  var ALIGN = [null, [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50]];
  function mul(x, y) { var z = 0; for (var i = 7; i >= 0; i--) { z = (z << 1) ^ ((z >>> 7) * 0x11D); z ^= ((y >>> i) & 1) * x; } return z & 0xFF; }
  function divisor(deg) { var r = []; for (var i = 0; i < deg - 1; i++) r.push(0); r.push(1); var root = 1;
    for (var i = 0; i < deg; i++) { for (var j = 0; j < r.length; j++) { r[j] = mul(r[j], root); if (j + 1 < r.length) r[j] ^= r[j + 1]; } root = mul(root, 2); } return r; }
  function remainder(data, div) { var r = div.map(function () { return 0; });
    data.forEach(function (b) { var f = b ^ r.shift(); r.push(0); for (var i = 0; i < r.length; i++) r[i] ^= mul(div[i], f); }); return r; }
  function encode(text) {
    var bytes = Array.from(new TextEncoder().encode(text));
    var ver = 0, cap;
    for (var v = 1; v <= 10; v++) { cap = TOTAL[v] - BLOCKS[v] * ECC[v]; if (4 + (v < 10 ? 8 : 16) + bytes.length * 8 <= cap * 8) { ver = v; break; } }
    if (!ver) throw new Error('URL too long for QR');
    var bits = [];
    function put(val, n) { for (var i = n - 1; i >= 0; i--) bits.push((val >>> i) & 1); }
    put(4, 4); put(bytes.length, ver < 10 ? 8 : 16); bytes.forEach(function (b) { put(b, 8); });
    var capBits = cap * 8; put(0, Math.min(4, capBits - bits.length)); while (bits.length % 8) bits.push(0);
    var data = []; for (var i = 0; i < bits.length; i += 8) { var b = 0; for (var j = 0; j < 8; j++) b = (b << 1) | bits[i + j]; data.push(b); }
    for (var pad = 0xEC; data.length < cap; pad ^= 0xEC ^ 0x11) data.push(pad);
    // blocks and interleaving
    var nb = BLOCKS[ver], ecl = ECC[ver], total = TOTAL[ver], shortLen = Math.floor(total / nb), nShort = nb - total % nb;
    var div = divisor(ecl), blocks = [], k = 0;
    for (var i = 0; i < nb; i++) { var len = shortLen - ecl + (i < nShort ? 0 : 1); var dat = data.slice(k, k + len); k += len;
      var e = remainder(dat, div); if (i < nShort) dat.push(-1); blocks.push(dat.concat(e)); }
    var cw = []; for (var i = 0; i < blocks[0].length; i++) for (var j = 0; j < nb; j++) if (blocks[j][i] !== -1) cw.push(blocks[j][i]);
    // matrix
    var size = ver * 4 + 17, m = [], fn = [];
    for (var y = 0; y < size; y++) { m.push(new Array(size).fill(false)); fn.push(new Array(size).fill(false)); }
    function set(x, y, d) { m[y][x] = d; fn[y][x] = true; }
    for (var i = 0; i < size; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
    [[3, 3], [size - 4, 3], [3, size - 4]].forEach(function (c) {
      for (var dy = -4; dy <= 4; dy++) for (var dx = -4; dx <= 4; dx++) { var x = c[0] + dx, y = c[1] + dy, d = Math.max(Math.abs(dx), Math.abs(dy));
        if (x >= 0 && x < size && y >= 0 && y < size) set(x, y, d !== 2 && d !== 4); } });
    var al = ALIGN[ver], last = al.length - 1;
    for (var i = 0; i < al.length; i++) for (var j = 0; j < al.length; j++) {
      if ((i === 0 && j === 0) || (i === 0 && j === last) || (i === last && j === 0)) continue;
      for (var dy = -2; dy <= 2; dy++) for (var dx = -2; dx <= 2; dx++) set(al[i] + dx, al[j] + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1); }
    function drawFormat(mask) {
      var d = (0 << 3) | mask, r = d; for (var i = 0; i < 10; i++) r = (r << 1) ^ ((r >>> 9) * 0x537);
      var b = ((d << 10) | r) ^ 0x5412; function bit(i) { return ((b >>> i) & 1) === 1; }
      for (var i = 0; i <= 5; i++) set(8, i, bit(i));
      set(8, 7, bit(6)); set(8, 8, bit(7)); set(7, 8, bit(8));
      for (var i = 9; i < 15; i++) set(14 - i, 8, bit(i));
      for (var i = 0; i < 8; i++) set(size - 1 - i, 8, bit(i));
      for (var i = 8; i < 15; i++) set(8, size - 15 + i, bit(i));
      set(8, size - 8, true); }
    drawFormat(0);
    if (ver >= 7) { var r = ver; for (var i = 0; i < 12; i++) r = (r << 1) ^ ((r >>> 11) * 0x1F25); var vb = (ver << 12) | r;
      for (var i = 0; i < 18; i++) { var bt = ((vb >>> i) & 1) === 1, a = size - 11 + i % 3, c = Math.floor(i / 3); set(a, c, bt); set(c, a, bt); } }
    var idx = 0;
    for (var right = size - 1; right >= 1; right -= 2) { if (right === 6) right = 5;
      for (var vert = 0; vert < size; vert++) for (var j = 0; j < 2; j++) { var x = right - j, up = ((right + 1) & 2) === 0, y = up ? size - 1 - vert : vert;
        if (!fn[y][x] && idx < cw.length * 8) { m[y][x] = ((cw[idx >>> 3] >>> (7 - (idx & 7))) & 1) === 1; idx++; } } }
    for (var y = 0; y < size; y++) for (var x = 0; x < size; x++) if (!fn[y][x] && (x + y) % 2 === 0) m[y][x] = !m[y][x];
    drawFormat(0);
    return m;
  }
  function svg(text, px, fg) {
    var m = encode(text), n = m.length, q = 4, d = '';
    for (var y = 0; y < n; y++) for (var x = 0; x < n; x++) if (m[y][x]) d += 'M' + (x + q) + ' ' + (y + q) + 'h1v1h-1z';
    var w = n + 2 * q;
    return '<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="QR code linking to this poster" viewBox="0 0 ' + w + ' ' + w +
      '" width="' + px + '" height="' + px + '" shape-rendering="crispEdges" style="display:block;border-radius:8px"><rect width="' + w + '" height="' + w + '" fill="#FFFFFF"/><path d="' + d + '" fill="' + (fg || '#0E1A2B') + '"/></svg>';
  }
  window.PosterQR = { encode: encode, svg: svg };
})();
