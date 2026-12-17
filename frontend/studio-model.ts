import type { SubjectUI } from './types';
export interface Asset {
  duplicate?: boolean;
  id: number;
  name: string;
  url: string;
}
export interface Pack {
  id: number;
  name: string;
  description: string;
  thumbnail: string;
  config: Partial<SubjectUI>;
}
export interface Saved {
  major: number;
  revision: number;
  version: number;
  draft: SubjectUI | null;
  published: SubjectUI | null;
  history: { version: number; created: number }[];
}
export interface Catalog {
  base: SubjectUI;
  assets: Asset[];
  packs: Pack[];
  records: Saved[];
}
export type Api = <T>(path: string, method?: string, data?: unknown) => Promise<T>;
export const features: Record<string, string> = {
  training: 'Training',
  testing: 'Testing',
  mock: 'Thi thử',
  review: 'Ôn câu sai',
  stats: 'Thống kê học tập',
  calendar: 'Lịch luyện tập',
  points: 'Điểm và quy đổi xu',
  wallet: 'Kho xu',
  shop: 'Cửa hàng',
  games: 'Trò chơi',
  arena: 'Đấu trường',
  contest: 'Cuộc thi',
  duel: 'Đấu nhanh 1v1',
  teams: 'Thi đấu đồng đội',
  ranking: 'Bảng xếp hạng',
  badges: 'Thành tích và huy hiệu',
  daily: 'Nhiệm vụ ngày',
  streak: 'Chuỗi ngày học',
  assistant: 'Trợ lý hướng dẫn',
};
export const available = ['training', 'testing', 'mock', 'review', 'stats', 'calendar', 'ranking'];
export const widgets: Record<string, string> = {
  stats: 'Thẻ thống kê',
  lessons: 'Danh sách bài học',
  extras: 'Tiện ích học tập',
  ranking: 'Bảng xếp hạng',
};
export function initial(c: Catalog, s?: Saved) {
  return (
    s?.draft ?? s?.published ?? { ...c.base, ...c.packs[0].config, pack: c.packs[0].id, enabled: false }
  );
}
async function rasterSource(file: File): Promise<ImageBitmap | HTMLImageElement> {
  if (file.type !== 'image/svg+xml') return createImageBitmap(file);
  if (file.size > 200000) throw Error('SVG vượt giới hạn 200 KB.');
  const xml = new DOMParser().parseFromString(await file.text(), 'image/svg+xml');
  const root = xml.documentElement;
  const shapes = new Set([
    'svg',
    'g',
    'path',
    'circle',
    'ellipse',
    'rect',
    'line',
    'polygon',
    'polyline',
    'title',
    'desc',
  ]);
  const geometry = new Set([
    'width',
    'height',
    'viewBox',
    'd',
    'points',
    'x',
    'y',
    'x1',
    'x2',
    'y1',
    'y2',
    'cx',
    'cy',
    'rx',
    'ry',
    'r',
    'stroke-width',
    'opacity',
    'fill-opacity',
    'stroke-opacity',
    'transform',
    'fill-rule',
    'stroke-linecap',
    'stroke-linejoin',
  ]);
  const nodes = [root, ...Array.from(root.querySelectorAll('*'))];
  if (root.localName !== 'svg' || xml.doctype || nodes.length > 1500) throw Error('SVG không hợp lệ.');
  for (const node of nodes) {
    if (node.namespaceURI !== 'http://www.w3.org/2000/svg' || !shapes.has(node.localName))
      throw Error('SVG chỉ hỗ trợ hình vector tĩnh.');
    for (const attr of Array.from(node.attributes)) {
      if (attr.name === 'xmlns' && node === root && attr.value === 'http://www.w3.org/2000/svg')
        continue;
      if (
        ['fill', 'stroke'].includes(attr.name) &&
        /^(none|transparent|[a-z]{1,24}|#[0-9a-f]{3,8})$/i.test(attr.value)
      )
        continue;
      if (geometry.has(attr.name) && /^[a-zA-Z0-9.,+%()\s-]+$/.test(attr.value)) continue;
      throw Error('Thuộc tính SVG không được hỗ trợ.');
    }
  }
  const box = root
    .getAttribute('viewBox')
    ?.trim()
    .split(/[\s,]+/)
    .map(Number);
  const ratio =
    box?.length === 4 && box[2] > 0 && box[3] > 0
      ? box[2] / box[3]
      : parseFloat(root.getAttribute('width') || '1') / parseFloat(root.getAttribute('height') || '1');
  if (!Number.isFinite(ratio) || ratio <= 0) throw Error('Kích thước SVG không hợp lệ.');
  root.setAttribute('width', String(Math.max(1, Math.round(Math.min(1, ratio) * 1200))));
  root.setAttribute('height', String(Math.max(1, Math.round(Math.min(1, 1 / ratio) * 1200))));
  const image = new Image();
  image.src =
    'data:image/svg+xml;charset=utf-8,' +
    encodeURIComponent(new XMLSerializer().serializeToString(root));
  await image.decode();
  return image;
}
export async function uploadImage(file: File, api: Api) {
  if (
    !['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/svg+xml'].includes(file.type) ||
    file.size > 5 * 1024 * 1024
  )
    throw Error('Chọn PNG, JPG, WebP, GIF hoặc SVG tĩnh, tối đa 5 MB.');
  const image = await rasterSource(file);
  try {
    let scale = Math.min(1, 1440 / Math.max(image.width, image.height));
    const canvas = document.createElement('canvas');
    for (let i = 0; i < 12; i++, scale *= 0.77) {
      canvas.width = Math.max(1, Math.round(image.width * scale));
      canvas.height = Math.max(1, Math.round(image.height * scale));
      const ctx = canvas.getContext('2d');
      if (!ctx) throw Error('Không thể đọc ảnh.');
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
      const data = canvas.toDataURL('image/png').split(',')[1];
      if (data.length <= 96000)
        return await api<Asset>('/admin/ui/assets', 'POST', {
          name: file.name.slice(0, 100),
          image: data,
        });
    }
    throw Error('Ảnh quá lớn sau khi thu nhỏ.');
  } finally {
    if ('close' in image) image.close();
  }
}
