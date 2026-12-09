import type { ThemePack } from './types';
import { BRAND_LOGO } from './assets';

/** Theme mặc định cho môn chưa gán theme. Không cần ảnh để hoạt động (icon thư viện). */
export const DEFAULT_THEME: ThemePack = {
  id: 'default',
  name: 'Mặc định',
  description: 'Giao diện chuẩn Học Vui, không dùng ảnh nền.',
  baseLayout: 'student-default',
  assetRoot: '',
  tokens: {
    primary: '#1D3F72',
    secondary: '#2F6FB5',
    card: '#FFFFFF',
    text: '#1B2A41',
    accent: '#FFC94D',
    border: '#DCE3EE',
    surface: '#F4F7FB',
  },
  assets: {
    logo: BRAND_LOGO,
    lessons: {},
    games: {},
    badges: {},
    stats: {},
  },
};

/** Theme pack từ hoc-vui-warehouse-assets-v3 (môn Logistics / Quản trị kho). */
export const WAREHOUSE_CINEMATIC_V3: ThemePack = {
  id: 'warehouse-cinematic-v3',
  name: 'Warehouse Cinematic V3',
  description: 'Bộ kho vận cinematic V3 (nền kho HD, mascot máy quét).',
  thumbnail: 'assets/backgrounds/warehouse-clean-hd.webp',
  group: 'Logistics',
  baseLayout: 'student-default',
  assetRoot: '',
  tokens: {
    primary: '#174C2D',
    secondary: '#367C35',
    card: '#FFFBF3',
    text: '#153B2B',
    accent: '#FFC94D',
    border: '#E1E5D6',
    surface: '#FBF5E8',
  },
  assets: {
    background: 'assets/backgrounds/warehouse-clean-hd.webp',
    bannerRight: 'assets/banners/warehouse-header.webp',
    sidebarMascot: 'assets/mascots/cat-scanner.png',
    shopMascot: 'assets/mascots/cat-clipboard.png',
    logo: BRAND_LOGO,
    defaultAvatar: 'assets/avatars/student.png',
    rankAvatars: ['assets/avatars/rank-1.png', 'assets/avatars/rank-2.png', 'assets/avatars/rank-3.png'],
    emptyState: 'assets/illustrations/pallet-stack.png',
    lessons: {
      inbound: 'assets/icons/lessons/inbound.png',
      outbound: 'assets/icons/lessons/outbound.png',
      stocktake: 'assets/icons/lessons/stocktake.png',
      sku: 'assets/icons/lessons/sku.png',
      racking: 'assets/icons/lessons/racking.png',
      safety: 'assets/icons/lessons/safety.png',
      tracking: 'assets/icons/lessons/tracking.png',
      transport: 'assets/icons/lessons/transport.png',
    },
    games: {
      'warehouse-sort': 'assets/icons/games/warehouse-sort.png',
      inventory: 'assets/icons/games/inventory.png',
      'barcode-scan': 'assets/icons/games/barcode-scan.png',
      'inbound-outbound': 'assets/icons/games/inbound-outbound.png',
      'delivery-route': 'assets/icons/games/delivery-route.png',
    },
    badges: {
      inbound: 'assets/icons/badges/inbound.png',
      stocktake: 'assets/icons/badges/stocktake.png',
      racking: 'assets/icons/badges/racking.png',
      inventory: 'assets/icons/badges/inventory.png',
    },
    stats: {
      coins: 'assets/icons/stats/coins.png',
      points: 'assets/icons/stats/points.png',
      exchange: 'assets/icons/stats/exchange.png',
      streak: 'assets/icons/stats/streak.png',
      clock: 'assets/icons/stats/clock.png',
      progress: 'assets/icons/stats/progress.png',
      mission: 'assets/icons/stats/mission.png',
      calendar: 'assets/icons/stats/calendar.png',
      leaderboard: 'assets/icons/stats/leaderboard.png',
    },
  },
};

/**
 * Theme pack từ hoc-vui-ic3-cinematic-assets (theme.example.json + manifest), key `ic3-spark-cinematic`.
 * Ảnh được copy vào public/ic3-spark/ (xem scripts/asset-packs.json) để không đè file trùng tên của gói warehouse.
 * Logo dùng logo sẵn có của hệ thống. Không chứa ID/tên môn: gán theme cho môn trong Admin.
 */
const IC3 = 'ic3-spark/assets';
export const IC3_SPARK_CINEMATIC: ThemePack = {
  id: 'ic3-spark-cinematic',
  name: 'IC3 Spark – 3D Realistic Cinematic',
  description: 'Phòng máy tính ấm áp cho Tin học quốc tế IC3.',
  thumbnail: `${IC3}/backgrounds/computer-lab.webp`,
  group: 'IC3',
  baseLayout: 'student-default',
  assetRoot: 'ic3-spark/',
  tokens: {
    primary: '#174C2D',
    secondary: '#367C35',
    card: '#FFFBF3',
    text: '#153B2B',
    accent: '#FFC94D',
    border: '#E1E5D6',
    // lightGreen (#DDEBCB) của theme.example.json được dùng qua --c-primary-soft; nền trang giữ tông kem ấm
    surface: '#FBF6EA',
  },
  assets: {
    background: `${IC3}/backgrounds/computer-lab.webp`,
    bannerRight: `${IC3}/banners/ic3-header.webp`,
    bannerMascot: `${IC3}/mascots/cat-laptop.png`,
    sidebarMascot: `${IC3}/mascots/cat-headphones.png`,
    shopMascot: `${IC3}/mascots/cat-puzzle.png`,
    logo: BRAND_LOGO,
    defaultAvatar: `${IC3}/avatars/cat-classic.png`,
    rankAvatars: [`${IC3}/avatars/cat-champion.png`, `${IC3}/avatars/cat-tech.png`, `${IC3}/avatars/cat-goggles.png`],
    emptyState: `${IC3}/illustrations/cat-study.webp`,
    lessonFallback: `${IC3}/icons/stats/book.png`,
    // Ánh xạ theo lesson.iconKey (metadata chủ đề do backend trả), không theo thứ tự bài
    lessons: {
      'computer-basics': `${IC3}/icons/lessons/computer-basics.png`,
      'word-processing': `${IC3}/icons/lessons/word-processing.png`,
      spreadsheets: `${IC3}/icons/lessons/spreadsheets.png`,
      presentations: `${IC3}/icons/lessons/presentations.png`,
      'internet-safety': `${IC3}/icons/lessons/internet-safety.png`,
    },
    // Chỉ là hình; trò chơi chỉ hiện khi có trong danh mục backend trả về (wheel cần duyệt cơ chế thưởng miễn phí)
    games: {
      puzzle: `${IC3}/icons/games/puzzle.png`,
      wheel: `${IC3}/icons/games/wheel.png`,
      memory: `${IC3}/icons/games/memory.png`,
      'avatar-unlock': `${IC3}/icons/games/avatar-unlock.png`,
    },
    badges: {
      streak: `${IC3}/icons/badges/streak.png`,
      effort: `${IC3}/icons/badges/effort.png`,
      excellent: `${IC3}/icons/badges/excellent.png`,
      'coin-collector': `${IC3}/icons/badges/coin-collector.png`,
    },
    stats: {
      coins: `${IC3}/icons/stats/coins.png`,
      points: `${IC3}/icons/badges/effort.png`,
      exchange: `${IC3}/icons/stats/conversion.png`,
      streak: `${IC3}/icons/stats/streak.png`,
      clock: `${IC3}/icons/stats/clock.png`,
      progress: `${IC3}/icons/common/progress.png`,
      mission: `${IC3}/icons/common/checklist.png`,
      leaderboard: `${IC3}/icons/common/trophy.png`,
      shop: `${IC3}/icons/common/shop.png`,
      games: `${IC3}/icons/common/controller.png`,
    },
  },
};

/**
 * Bốn gói Logistics từ hoc-vui-admin-cinematic-assets/theme.example.json (key ổn định = id).
 * Ảnh ở public/admin-cinematic/ (scripts/asset-packs.json). Icon bài học/trò chơi/huy hiệu/thống kê dùng lại
 * bộ Warehouse V3 vì gói Admin không kèm các icon này. Đăng ký idempotent: chỉ thêm key chưa có trong registry.
 */
const ADM = 'admin-cinematic/assets';
type LogisticsSeed = { key: string; name: string; description: string; mascot: string };
const LOGISTICS_SEEDS: LogisticsSeed[] = [
  { key: 'modern-warehouse', name: 'Kho vận hiện đại', description: 'Không gian kho thân thiện, ánh sáng ấm.', mascot: 'cat-clipboard' },
  { key: 'smart-warehouse', name: 'Kho thông minh & Tự động hóa', description: 'Robot vận chuyển và tự động hóa.', mascot: 'cat-safety' },
  { key: 'supply-chain', name: 'Chuỗi cung ứng & Vận tải', description: 'Cảng, xe tải và luồng hàng hóa.', mascot: 'cat-carry-box' },
  { key: 'inventory-analytics', name: 'Quản trị tồn kho & Phân tích', description: 'Dữ liệu, biểu đồ và quản lý tồn kho.', mascot: 'cat-laptop' },
];
const ALL_FEATURES_ON = { pointsToCoins: true, leaderboard: true, shop: true, contests: true, trainingTesting: true, practiceCalendar: true };

export const LOGISTICS_CINEMATIC_PACKS: ThemePack[] = LOGISTICS_SEEDS.map((t) => ({
  id: t.key,
  name: t.name,
  description: t.description,
  thumbnail: `${ADM}/previews/${t.key}.webp`,
  group: 'Logistics',
  defaults: { density: 'comfortable', features: ALL_FEATURES_ON },
  baseLayout: 'student-default',
  assetRoot: 'admin-cinematic/',
  tokens: { ...WAREHOUSE_CINEMATIC_V3.tokens, primary: '#174C2D', secondary: '#367C35', card: '#FFFBF3', accent: '#FFC94D', border: '#E1E5D6' },
  assets: {
    ...WAREHOUSE_CINEMATIC_V3.assets,
    background: `${ADM}/backgrounds/${t.key}.webp`,
    bannerRight: `${ADM}/banners/${t.key}.webp`,
    sidebarMascot: `${ADM}/mascots/${t.mascot}.png`,
  },
}));

/** Thêm gói vào registry theo key ổn định; key đã có thì giữ bản cũ (không ghi đè). */
export function registerThemePacks(registry: ThemePack[], packs: ThemePack[]): ThemePack[] {
  const out = [...registry];
  for (const p of packs) if (!out.some((x) => x.id === p.id)) out.push(p);
  return out;
}

/** Đăng ký theme pack tại đây (registry); component không cần sửa. */
export const THEME_PACKS: ThemePack[] = registerThemePacks([DEFAULT_THEME, WAREHOUSE_CINEMATIC_V3, IC3_SPARK_CINEMATIC], LOGISTICS_CINEMATIC_PACKS);

/** Tra icon theo key do backend trả, an toàn với key lạ ("constructor", "__proto__"...). */
export function pickAsset(map: Record<string, string> | undefined, key: string | undefined): string | undefined {
  return map && key && Object.hasOwn(map, key) ? map[key] : undefined;
}
