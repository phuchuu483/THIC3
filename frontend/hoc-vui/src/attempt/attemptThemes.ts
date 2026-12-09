import type { AttemptThemePack } from './types';

const AT = 'attempt-cinematic/assets';
const UI_KEYS = ['coins', 'timer', 'pause', 'checklist', 'book', 'difficulty', 'star', 'hint', 'notice', 'answered', 'unanswered', 'previous', 'next'] as const;

/**
 * "Logistics Attempt Cinematic" (gói hoc-vui-attempt-cinematic-assets, scope learning-attempt).
 * Token theo PROMPT mục 8 (green light #DDEBCB -> surface). Không ghi đè theme IC3/Warehouse/Khóa học/Trang chủ/Cửa hàng/Bài tập.
 * progress-*.png chỉ là mẫu tham chiếu (usage reference-only) -> không có trong pack, thanh tiến độ render bằng CSS.
 */
export const LOGISTICS_ATTEMPT_CINEMATIC: AttemptThemePack = {
  id: 'logistics-attempt-cinematic',
  name: 'Logistics Attempt Cinematic',
  description: 'Banner mèo kho cầm bảng kiểm, icon 3D đồng hồ/xu/gợi ý, mèo cúp ở màn hình kết quả.',
  group: 'Logistics',
  scope: 'learning-attempt',
  thumbnail: `${AT}/banners/attempt-hero.webp`,
  assetRoot: 'attempt-cinematic/',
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
    hero: `${AT}/banners/attempt-hero.webp`,
    // Mèo + bảng kiểm ở khoảng 55–60% ngang của ảnh 1587×387
    heroPosition: '60% 40%',
    resultHero: `${AT}/banners/result-hero.webp`,
    background: `${AT}/backgrounds/warehouse-clean.webp`,
    sidebarMascot: `${AT}/mascots/cat-headphones.png`,
    guideMascot: `${AT}/mascots/cat-checklist.png`,
    resultMascot: `${AT}/mascots/cat-trophy.png`,
    supportMascot: `${AT}/mascots/cat-thinking.png`,
    ui: Object.fromEntries(UI_KEYS.map((k) => [k, `${AT}/icons/ui/${k}.png`])),
    topics: {
      inbound: `${AT}/icons/topics/pallet.png`,
      outbound: `${AT}/icons/topics/forklift.png`,
      stocktake: `${AT}/icons/topics/stocktake.png`,
      sku: `${AT}/icons/topics/barcode-scanner.png`,
      racking: `${AT}/icons/topics/racking.png`,
      safety: `${AT}/icons/topics/safety-helmet.png`,
      tracking: `${AT}/icons/topics/supply-chain.png`,
      transport: `${AT}/icons/topics/truck.png`,
      shipping: `${AT}/icons/topics/cargo-ship.png`,
      port: `${AT}/icons/topics/port-crane.png`,
      'supply-chain': `${AT}/icons/topics/supply-chain.png`,
    },
    covers: {
      inbound: `${AT}/covers/inbound.webp`,
      racking: `${AT}/covers/inbound.webp`,
      safety: `${AT}/covers/inbound.webp`,
      outbound: `${AT}/covers/transport.webp`,
      transport: `${AT}/covers/transport.webp`,
      sku: `${AT}/covers/sku.webp`,
      stocktake: `${AT}/covers/sku.webp`,
      tracking: `${AT}/covers/forecasting.webp`,
      forecasting: `${AT}/covers/forecasting.webp`,
      'supply-chain': `${AT}/covers/supply-chain.webp`,
    },
  },
};

export const ATTEMPT_THEMES: AttemptThemePack[] = [LOGISTICS_ATTEMPT_CINEMATIC];
