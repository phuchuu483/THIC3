import sizes from './asset-sizes.json';

const SIZES = sizes as unknown as Record<string, [number, number]>;
/** Ảnh của các gói tài nguyên nằm ở public/hoc-vui của THIC3 (giao diện chạy ở gốc /). */
const BASE = '/hoc-vui';

export function assetUrl(path?: string): string | undefined {
  if (!path) return undefined;
  if (/^https?:\/\//.test(path) || path.startsWith('/')) return path;
  return `${BASE}/${path}`;
}

export function assetSize(path?: string): [number, number] | undefined {
  return path ? SIZES[path] : undefined;
}

/** Logo Học vui dùng chung cho mọi trang (giống logo sidebar trang admin THIC3). */
export const BRAND_LOGO = 'brand/assets/icons/brand/hoc-vui-logo.png';
