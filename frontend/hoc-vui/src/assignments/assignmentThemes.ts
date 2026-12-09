import type { AssignmentsThemePack } from './types';

const AC = 'assignments-cinematic/assets';

/** Khoá ảnh bìa theo theme.example.json (assets.covers). */
const COVER_KEYS = [
  'warehouse-management',
  'transport-forwarding',
  'supply-chain-management',
  'demand-forecasting',
  'procurement-suppliers',
  'logistics-technology',
  'sku-management',
] as const;
const TOPIC_KEYS = ['inbound', 'outbound', 'stocktake', 'sku', 'racking', 'safety', 'tracking', 'transport'] as const;

/**
 * "Logistics Assignments Cinematic" (gói hoc-vui-assignments-cinematic-assets, scope program-assignments).
 * Token theo theme.example.json (background #F4F5EC -> surface). Không ghi đè theme IC3/Warehouse/Khóa học/Trang chủ/Cửa hàng.
 */
export const LOGISTICS_ASSIGNMENTS_CINEMATIC: AssignmentsThemePack = {
  id: 'logistics-assignments-cinematic',
  name: 'Logistics Assignments Cinematic',
  description: 'Banner mèo kho – cảng, ảnh bìa theo chủ đề, KPI 3D, banner khích lệ.',
  group: 'Logistics',
  scope: 'program-assignments',
  thumbnail: `${AC}/banners/assignments-hero.webp`,
  assetRoot: 'assignments-cinematic/',
  tokens: {
    primary: '#174C2D',
    secondary: '#367C35',
    card: '#FFFBF3',
    border: '#E1E5D6',
    accent: '#FFC94D',
    text: '#153B2B',
    surface: '#F4F5EC',
  },
  assets: {
    hero: `${AC}/banners/assignments-hero.webp`,
    // Mặt mèo ở khoảng 62% ngang / 40% dọc của ảnh 1916×821
    heroPosition: '62% 38%',
    background: `${AC}/backgrounds/warehouse-clean.webp`,
    sidebarMascot: `${AC}/mascots/cat-radio.png`,
    encouragement: `${AC}/banners/encouragement.webp`,
    encouragementMascot: `${AC}/mascots/cat-trophy.png`,
    heroIcon: `${AC}/icons/stats/checklist.png`,
    emptyState: `${AC}/mascots/cat-checklist.png`,
    defaultAvatar: `${AC}/avatars/student-cat.png`,
    defaultCover: `${AC}/covers/warehouse-management.webp`,
    calendar: `${AC}/icons/common/calendar.png`,
    stats: {
      assignments: `${AC}/icons/stats/book.png`,
      tests: `${AC}/icons/stats/checklist.png`,
      completed: `${AC}/icons/stats/certificate.png`,
      passRate: `${AC}/icons/stats/progress.png`,
      coins: `${AC}/icons/stats/coins.png`,
      progress: `${AC}/icons/stats/target.png`,
      clock: `${AC}/icons/stats/clock.png`,
      trophy: `${AC}/icons/stats/trophy.png`,
    },
    // Theo PROMPT mục 3: kho/nhập kho -> warehouse-management, vận tải -> transport-forwarding, mã SKU -> sku-management
    topicCovers: {
      inbound: 'warehouse-management', outbound: 'warehouse-management', stocktake: 'warehouse-management', racking: 'warehouse-management',
      safety: 'warehouse-management', tracking: 'supply-chain-management', transport: 'transport-forwarding', sku: 'sku-management',
    },
    covers: Object.fromEntries(COVER_KEYS.map((k) => [k, `${AC}/covers/${k}.webp`])),
    topics: Object.fromEntries(TOPIC_KEYS.map((k) => [k, `${AC}/icons/topics/${k}.png`])),
  },
};

export const ASSIGNMENTS_THEMES: AssignmentsThemePack[] = [LOGISTICS_ASSIGNMENTS_CINEMATIC];
