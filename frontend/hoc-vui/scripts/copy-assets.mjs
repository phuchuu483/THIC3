// Copy các gói asset (khai báo trong scripts/asset-packs.json) vào public/ và
// kiểm tra mọi path trong assets-manifest.json của từng gói có file thật.
// Chỉ copy file có trong manifest (không đưa reference/, mockup hay tài liệu vào bundle). Giữ nguyên tên file.
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const publicDir = join(root, '..', '..', 'public', 'hoc-vui');
const { packs } = JSON.parse(readFileSync(join(root, 'scripts', 'asset-packs.json'), 'utf8'));

const sizes = {};
const errors = [];
const plans = [];
let skipped = 0;

for (const p of packs) {
  const dir = resolve(root, (p.env && process.env[p.env]) || p.dir);
  const manifestPath = join(dir, 'assets-manifest.json');
  if (!existsSync(manifestPath)) {
    errors.push(`[${p.id}] Không thấy gói asset tại ${dir}.${p.env ? ` Đặt ${p.env}=<đường dẫn> nếu gói nằm chỗ khác.` : ''}`);
    continue;
  }
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
  // Ba định dạng manifest: { assets: [{ path, width, height }] } (gói cũ), { "assets/...": { width, height } } (gói Admin)
  // hoặc { assets: { "assets/...": { width, height } } } (gói Khóa học Logistics)
  const fromMap = (m) => Object.entries(m).filter(([k, v]) => k.startsWith('assets/') && v && typeof v === 'object').map(([path, v]) => ({ path, width: v.width, height: v.height }));
  const list = Array.isArray(manifest.assets)
    ? manifest.assets
    : manifest.assets && typeof manifest.assets === 'object' ? fromMap(manifest.assets) : fromMap(manifest);
  const prefix = p.prefix ? `${p.prefix.replace(/\/+$/, '')}/` : '';
  for (const a of list) {
    // Ảnh chỉ để đối chiếu thiết kế (usage: "reference-only", vd. mẫu thanh tiến độ tĩnh) không đưa vào bundle
    if (typeof a.usage === 'string' && a.usage.startsWith('reference')) { skipped++; continue; }
    if (!/^assets\/[\w\-/.]+$/.test(a.path) || a.path.includes('..')) { errors.push(`[${p.id}] Path không hợp lệ: ${a.path}`); continue; }
    const src = join(dir, a.path);
    if (!existsSync(src)) { errors.push(`[${p.id}] Thiếu file so với manifest: ${a.path}`); continue; }
    const served = prefix + a.path;
    if (sizes[served]) { errors.push(`[${p.id}] Trùng đường dẫn với gói khác: ${served} (đặt prefix riêng)`); continue; }
    sizes[served] = [a.width, a.height];
    plans.push([src, join(publicDir, served)]);
  }
  p._count = list.length;
  p._prefix = prefix;
}

if (errors.length) {
  console.error('[assets] Lỗi:\n  ' + errors.join('\n  '));
  process.exit(1);
}

// Dọn bản copy cũ của từng gói rồi copy lại (tránh file thừa từ lần trước)
for (const p of packs) rmSync(join(publicDir, p._prefix ? p._prefix : 'assets'), { recursive: true, force: true });
for (const [src, dest] of plans) {
  mkdirSync(dirname(dest), { recursive: true });
  copyFileSync(src, dest);
}

// Kích thước thật theo manifest để component đặt width/height (chống layout shift). Đồng thời là allowlist asset.
writeFileSync(join(root, 'src', 'theme', 'asset-sizes.json'), JSON.stringify(sizes, null, 2) + '\n');
for (const p of packs) console.log(`[assets] OK ${p.id}: ${p._count} file -> public/${p._prefix || ''}assets`);
if (skipped) console.log(`[assets] Bỏ qua ${skipped} ảnh chỉ để tham chiếu (usage reference-only).`);
