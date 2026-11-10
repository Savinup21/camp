// Placeholder app icon + splash mark. Dependency-free: draws shapes with 4×4 supersampling, writes PNG via zlib.
// Usage: node scripts/make-icon.js   → assets/icon.png (1024², opaque) + assets/splash-icon.png (512², transparent)
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const BG_TOP = [0x16, 0x16, 0x1a];
const BG_BOTTOM = [0x0b, 0x0b, 0x0d];
const ACCENT = [0xff, 0x5b, 0x35];
const BAR = [0xf4, 0xf3, 0xef];

// Shapes in a 1024-unit space, centred at (512, 512). Rounded rects: [cx, cy, w, h, r, color].
const SHAPES = [
  [512, 512, 700, 52, 26, BAR],            // bar
  [512 - 250, 512, 92, 430, 30, ACCENT],   // inner plates
  [512 + 250, 512, 92, 430, 30, ACCENT],
  [512 - 345, 512, 62, 300, 24, ACCENT],   // outer plates
  [512 + 345, 512, 62, 300, 24, ACCENT],
  [512 - 190, 512, 22, 120, 8, BAR],       // collars
  [512 + 190, 512, 22, 120, 8, BAR],
];

function inRoundRect(x, y, [cx, cy, w, h, r]) {
  const dx = Math.max(Math.abs(x - cx) - (w / 2 - r), 0);
  const dy = Math.max(Math.abs(y - cy) - (h / 2 - r), 0);
  return dx * dx + dy * dy <= r * r;
}

function render(size, opaque) {
  const scale = 1024 / size;
  const ch = opaque ? 3 : 4;
  const rows = Buffer.alloc((size * ch + 1) * size);
  const S = 4;
  for (let py = 0; py < size; py++) {
    const row = py * (size * ch + 1);
    rows[row] = 0; // filter: none
    const t = py / (size - 1);
    const bg = BG_TOP.map((c, i) => c + (BG_BOTTOM[i] - c) * t);
    for (let px = 0; px < size; px++) {
      const acc = [0, 0, 0];
      let cover = 0;
      for (let sy = 0; sy < S; sy++) for (let sx = 0; sx < S; sx++) {
        const x = (px + (sx + 0.5) / S) * scale;
        const y = (py + (sy + 0.5) / S) * scale;
        let col = null;
        for (const s of SHAPES) if (inRoundRect(x, y, s)) col = s[5]; // later shapes on top
        if (col) { cover++; acc[0] += col[0]; acc[1] += col[1]; acc[2] += col[2]; }
        else if (opaque) { acc[0] += bg[0]; acc[1] += bg[1]; acc[2] += bg[2]; }
      }
      const o = row + 1 + px * ch;
      if (opaque) {
        for (let i = 0; i < 3; i++) rows[o + i] = Math.round(acc[i] / (S * S));
      } else {
        const a = cover / (S * S);
        for (let i = 0; i < 3; i++) rows[o + i] = cover ? Math.round(acc[i] / cover) : 0;
        rows[o + 3] = Math.round(a * 255);
      }
    }
  }
  return png(size, size, opaque ? 2 : 6, rows);
}

const CRC = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
  return (buf) => { let c = 0xffffffff; for (const b of buf) c = t[(c ^ b) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
})();

function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(CRC(td));
  return Buffer.concat([len, td, crc]);
}

function png(w, h, colorType, raw) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; ihdr[9] = colorType; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0)),
  ]);
}

const out = path.join(__dirname, '..', 'assets');
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, 'icon.png'), render(1024, true));
fs.writeFileSync(path.join(out, 'splash-icon.png'), render(512, false));
console.log('wrote assets/icon.png and assets/splash-icon.png');
