// Tạo ảnh PNG 3 viên xúc xắc bằng Node.js thuần (zlib), không cần thư viện ngoài
const fs = require('fs');
const zlib = require('zlib');

const CRC_TABLE = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  CRC_TABLE[n] = c >>> 0;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([len, body, crc]);
}

function encodePNG(width, height, rgba) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA

  const stride = width * 4 + 1;
  const raw = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) {
    raw[y * stride] = 0; // filter None
    rgba.copy(raw, y * stride + 1, y * width * 4, (y + 1) * width * 4);
  }

  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const PIP_POS = {
  1: [[0.5, 0.5]],
  2: [[0.27, 0.27], [0.73, 0.73]],
  3: [[0.27, 0.27], [0.5, 0.5], [0.73, 0.73]],
  4: [[0.27, 0.27], [0.73, 0.27], [0.27, 0.73], [0.73, 0.73]],
  5: [[0.27, 0.27], [0.73, 0.27], [0.5, 0.5], [0.27, 0.73], [0.73, 0.73]],
  6: [[0.27, 0.23], [0.73, 0.23], [0.27, 0.5], [0.73, 0.5], [0.27, 0.77], [0.73, 0.77]],
};

function blendPixel(buf, width, height, x, y, r, g, b, a = 1) {
  if (x < 0 || y < 0 || x >= width || y >= height || a <= 0) return;
  const i = (y * width + x) * 4;
  const inv = 1 - a;
  buf[i] = Math.round(buf[i] * inv + r * a);
  buf[i + 1] = Math.round(buf[i + 1] * inv + g * a);
  buf[i + 2] = Math.round(buf[i + 2] * inv + b * a);
  buf[i + 3] = 255;
}

function drawRoundedRect(buf, w, h, rx, ry, rw, rh, rad, color) {
  const [r, g, b] = color;
  for (let y = ry; y < ry + rh; y++) {
    for (let x = rx; x < rx + rw; x++) {
      const cx = Math.max(rx + rad, Math.min(x, rx + rw - 1 - rad));
      const cy = Math.max(ry + rad, Math.min(y, ry + rh - 1 - rad));
      const dist = Math.hypot(x - cx, y - cy);
      if (dist <= rad + 0.5) {
        const alpha = dist <= rad - 0.5 ? 1 : Math.max(0, rad + 0.5 - dist);
        blendPixel(buf, w, h, x, y, r, g, b, alpha);
      }
    }
  }
}

function drawCircle(buf, w, h, cx, cy, rad, color) {
  const [r, g, b] = color;
  const x0 = Math.floor(cx - rad - 1), x1 = Math.ceil(cx + rad + 1);
  const y0 = Math.floor(cy - rad - 1), y1 = Math.ceil(cy + rad + 1);
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const dist = Math.hypot(x - cx, y - cy);
      if (dist <= rad + 0.6) {
        const alpha = dist <= rad - 0.6 ? 1 : Math.max(0, (rad + 0.6 - dist) / 1.2);
        blendPixel(buf, w, h, x, y, r, g, b, alpha);
      }
    }
  }
}

function createDiceImage(dice, destPath, resultType = 'tai') {
  const W = 340, H = 128;
  const buf = Buffer.alloc(W * H * 4);
  // Nền tối
  for (let i = 0; i < W * H; i++) {
    buf[i * 4] = 22;
    buf[i * 4 + 1] = 24;
    buf[i * 4 + 2] = 36;
    buf[i * 4 + 3] = 255;
  }

  // Viền màu nhẹ theo kết quả (Tài = đỏ cam, Xỉu = xanh dương, Bộ ba = vàng)
  const border = resultType === 'tai' ? [235, 77, 75] : resultType === 'xiu' ? [72, 169, 248] : [249, 202, 36];
  drawRoundedRect(buf, W, H, 4, 4, W - 8, H - 8, 16, border);
  drawRoundedRect(buf, W, H, 7, 7, W - 14, H - 14, 14, [24, 27, 42]);

  const size = 86;
  const gap = 20;
  const startX = Math.floor((W - (size * 3 + gap * 2)) / 2);
  const startY = Math.floor((H - size) / 2);

  dice.forEach((val, idx) => {
    const dx = startX + idx * (size + gap);
    const dy = startY;
    // Bóng đổ nhẹ
    drawRoundedRect(buf, W, H, dx + 2, dy + 4, size, size, 15, [10, 12, 20]);
    // Thân xúc xắc trắng ngà
    drawRoundedRect(buf, W, H, dx, dy, size, size, 15, [248, 249, 252]);

    const pipColor = val === 1 || val === 4 ? [220, 45, 45] : [30, 35, 48];
    const pipRadius = val === 1 ? 11 : 7.8;
    for (const [px, py] of PIP_POS[val] || []) {
      drawCircle(buf, W, H, dx + px * size, dy + py * size, pipRadius, pipColor);
    }
  });

  fs.writeFileSync(destPath, encodePNG(W, H, buf));
  return destPath;
}

module.exports = { createDiceImage };
