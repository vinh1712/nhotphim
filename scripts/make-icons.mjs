// Tạo bộ icon cho thanh địa chỉ (favicon) + màn hình chính (PWA/iOS) từ một
// ảnh gốc vuông có nền trong suốt.
//
// Chạy: node scripts/make-icons.mjs [đường-dẫn-ảnh-gốc]
// Mặc định đọc public/brand/nhotphim-icon.png. Đổi logo thì thay ảnh gốc rồi
// chạy lại script này là xong, không cần sửa code.
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const ROOT = process.cwd();
const SRC = process.argv[2] ? path.resolve(process.argv[2]) : path.join(ROOT, "public/brand/nhotphim-icon.png");
const BG = "#0f111a"; // --color-bg-primary của site, dùng cho icon nền đặc

const out = (rel) => path.join(ROOT, rel);
for (const dir of ["public/icons"]) fs.mkdirSync(out(dir), { recursive: true });

/** Cắt viền trong suốt quanh logo để icon không bị "hụt" khi thu nhỏ. */
const art = await sharp(SRC).trim({ threshold: 10 }).toBuffer();
const artMeta = await sharp(art).metadata();

/** Vẽ logo vào giữa khung vuông size x size, chừa `pad` (tỉ lệ cạnh) mỗi bên.
 *  background = null -> giữ nền trong suốt. */
async function square(size, pad, background = null) {
  const box = Math.max(1, Math.round(size * (1 - pad * 2)));
  const scale = Math.min(box / artMeta.width, box / artMeta.height);
  const w = Math.max(1, Math.round(artMeta.width * scale));
  const h = Math.max(1, Math.round(artMeta.height * scale));
  const resized = await sharp(art).resize(w, h, { fit: "inside", kernel: "lanczos3" }).png().toBuffer();
  const canvas = sharp({
    create: {
      width: size,
      height: size,
      channels: 4,
      background: background ?? { r: 0, g: 0, b: 0, alpha: 0 },
    },
  });
  return canvas
    .composite([{ input: resized, left: Math.round((size - w) / 2), top: Math.round((size - h) / 2) }])
    .png({ compressionLevel: 9 })
    .toBuffer();
}

/** Đóng gói nhiều ảnh PNG thành 1 file .ico (định dạng ICO nhúng PNG). */
function ico(images) {
  const count = images.length;
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // 1 = icon
  header.writeUInt16LE(count, 4);
  const entries = [];
  let offset = 6 + count * 16;
  for (const { size, data } of images) {
    const e = Buffer.alloc(16);
    e.writeUInt8(size >= 256 ? 0 : size, 0); // 0 nghĩa là 256
    e.writeUInt8(size >= 256 ? 0 : size, 1);
    e.writeUInt8(0, 2); // color count
    e.writeUInt8(0, 3); // reserved
    e.writeUInt16LE(1, 4); // color planes
    e.writeUInt16LE(32, 6); // bits per pixel
    e.writeUInt32LE(data.length, 8);
    e.writeUInt32LE(offset, 12);
    offset += data.length;
    entries.push(e);
  }
  return Buffer.concat([header, ...entries, ...images.map((i) => i.data)]);
}

// Favicon: logo sát mép cho dễ nhận ra ở 16px.
const fav16 = await square(16, 0.02);
const fav32 = await square(32, 0.02);
const fav48 = await square(48, 0.02);
fs.writeFileSync(out("public/favicon-16.png"), fav16);
fs.writeFileSync(out("public/favicon-32.png"), fav32);
fs.writeFileSync(
  out("public/favicon.ico"),
  ico([
    { size: 16, data: fav16 },
    { size: 32, data: fav32 },
    { size: 48, data: fav48 },
  ])
);

// PWA / Android: nền trong suốt cho "any", nền đặc + chừa safe zone cho "maskable".
fs.writeFileSync(out("public/icons/icon-192.png"), await square(192, 0.04));
fs.writeFileSync(out("public/icons/icon-512.png"), await square(512, 0.04));
fs.writeFileSync(out("public/icons/icon-maskable-512.png"), await square(512, 0.12, BG));

// iOS không hỗ trợ nền trong suốt -> luôn dùng nền đặc.
fs.writeFileSync(out("public/apple-touch-icon.png"), await square(180, 0.1, BG));

console.log("Đã tạo icon từ", path.relative(ROOT, SRC));
