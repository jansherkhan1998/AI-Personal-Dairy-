// Generates the PWA PNG icons with zero dependencies (pure Node).
// Runs automatically before `npm run dev` and `npm run build`.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const outDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'public');
fs.mkdirSync(outDir, { recursive: true });

const crcTable = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

const crc32 = (buf) => {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = crcTable[(c ^ buf[i]) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};

const chunk = (type, data) => {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
};

function encodePng(w, h, rgba) {
  const stride = w * 4 + 1;
  const raw = Buffer.alloc(stride * h);
  for (let y = 0; y < h; y++) {
    raw[y * stride] = 0;
    rgba.copy(raw, y * stride + 1, y * w * 4, (y + 1) * w * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

// Signed distance to a rounded rectangle (negative inside).
const sd = (px, py, cx, cy, hw, hh, r) => {
  const dx = Math.abs(px - cx) - (hw - r);
  const dy = Math.abs(py - cy) - (hh - r);
  return Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0) - r;
};
const cov = (d) => Math.min(1, Math.max(0, 0.5 - d));

function render(size, fullBleed) {
  const buf = Buffer.alloc(size * size * 4);
  const s = size;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const px = x + 0.5;
      const py = y + 0.5;
      let r = 0, g = 0, b = 0, a = 0;
      const over = (cr, cg, cb, ca) => {
        if (ca <= 0) return;
        const na = ca + a * (1 - ca);
        r = (cr * ca + r * a * (1 - ca)) / na;
        g = (cg * ca + g * a * (1 - ca)) / na;
        b = (cb * ca + b * a * (1 - ca)) / na;
        a = na;
      };
      // background (emerald gradient)
      const t = (x + y) / (2 * size);
      const bgCov = fullBleed ? 1 : cov(sd(px, py, s / 2, s / 2, s / 2, s / 2, 0.22 * s));
      over(16 + (4 - 16) * t, 185 + (120 - 185) * t, 129 + (87 - 129) * t, bgCov);
      // book
      over(255, 255, 255, cov(sd(px, py, 0.5 * s, 0.5 * s, 0.21 * s, 0.27 * s, 0.05 * s)));
      // lines
      const lines = [
        [0.37, 0.12],
        [0.5, 0.12],
        [0.63, 0.07],
      ];
      for (const [cy, hw] of lines) {
        over(5, 150, 105, cov(sd(px, py, (0.38 + hw) * s, cy * s, hw * s, 0.016 * s, 0.016 * s)));
      }
      const i = (y * size + x) * 4;
      buf[i] = Math.round(r);
      buf[i + 1] = Math.round(g);
      buf[i + 2] = Math.round(b);
      buf[i + 3] = Math.round(a * 255);
    }
  }
  return encodePng(size, size, buf);
}

const jobs = [
  ['pwa-192x192.png', 192, false],
  ['pwa-512x512.png', 512, false],
  ['maskable-512x512.png', 512, true],
  ['apple-touch-icon.png', 180, true],
];

for (const [name, size, full] of jobs) {
  fs.writeFileSync(path.join(outDir, name), render(size, full));
}
console.log('PWA icons generated in public/');
