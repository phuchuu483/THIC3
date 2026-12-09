import type { ProgramHomeThemePack } from './types';
import { BRAND_LOGO } from '../../theme/assets';

const LH = 'logistics-home/assets';

/**
 * "Logistics Home Cinematic" (gói hoc-vui-logistics-home-assets / theme.example.json, scope program-home).
 * Token theo PROMPT mục 2. Khoá icon theo theme.example.json; khoá backend không có trong map -> ảnh của theme môn.
 */
export const LOGISTICS_HOME_CINEMATIC: ProgramHomeThemePack = {
  id: 'logistics-home-cinematic',
  name: 'Logistics Home Cinematic',
  description: 'Trang chủ ngành: banner như trang Khóa học, nền kho sáng, KPI/huy hiệu/trò chơi kho vận.',
  group: 'Logistics',
  scope: 'program-home',
  thumbnail: `${LH}/banners/logistics-home-wide.webp`,
  assetRoot: 'logistics-home/',
  tokens: {
    primary: '#174C2D',
    secondary: '#367C35',
    card: '#FFFBF3',
    border: '#E1E5D6',
    accent: '#FFC94D',
    text: '#153B2B',
    surface: '#E4F0ED',
  },
  assets: {
    // Banner: dùng chung banner trang Khóa học của ngành (cùng kiểu hero). Admin có thể chọn banner riêng
    // (logistics-home-wide.webp / logistics-home-hero.webp) ở mục Trang chủ ngành.
    background: `${LH}/backgrounds/warehouse-clean.webp`,
    sidebarMascot: `${LH}/mascots/cat-safety.png`,
    pointsDecoration: `${LH}/illustrations/pallet-jack.png`,
    pointsReward: `${LH}/illustrations/coin-reward.png`,
    shopDecoration: `${LH}/illustrations/warehouse-shop.webp`,
    logo: BRAND_LOGO,
    defaultAvatar: `${LH}/avatars/student.png`,
    rankAvatars: [`${LH}/avatars/rank-1.png`, `${LH}/avatars/rank-2.png`, `${LH}/avatars/rank-3.png`],
    emptyState: `${LH}/illustrations/pallet-stack.png`,
    lessonFallback: `${LH}/icons/common/book.png`,
    lessons: {
      inbound: `${LH}/icons/lessons/inbound.png`,
      outbound: `${LH}/icons/lessons/outbound.png`,
      stocktake: `${LH}/icons/lessons/stocktake.png`,
      sku: `${LH}/icons/lessons/sku.png`,
      racking: `${LH}/icons/lessons/racking.png`,
      safety: `${LH}/icons/lessons/safety.png`,
      tracking: `${LH}/icons/lessons/tracking.png`,
      transport: `${LH}/icons/lessons/transport.png`,
    },
    stats: {
      coins: `${LH}/icons/stats/coins.png`,
      points: `${LH}/icons/stats/points.png`,
      exchange: `${LH}/icons/stats/exchange.png`,
      streak: `${LH}/icons/stats/streak.png`,
      clock: `${LH}/icons/stats/clock.png`,
      mission: `${LH}/icons/stats/mission.png`,
      leaderboard: `${LH}/icons/stats/leaderboard.png`,
      progress: `${LH}/icons/common/progress.png`,
      shop: `${LH}/icons/common/shop.png`,
      games: `${LH}/icons/common/controller.png`,
    },
    badges: {
      'warehouse-expert': `${LH}/badges/warehouse-expert.png`,
      'transport-efficient': `${LH}/badges/transport-efficient.png`,
      'smart-supply-chain': `${LH}/badges/smart-supply-chain.png`,
      'safety-compliance': `${LH}/badges/safety-compliance.png`,
    },
    games: {
      puzzle: `${LH}/games/puzzle.webp`,
      wheel: `${LH}/games/wheel.webp`,
      memory: `${LH}/games/memory-logistics.png`,
      'avatar-unlock': `${LH}/games/avatar-unlock.png`,
    },
  },
};

export const PROGRAM_HOME_THEMES: ProgramHomeThemePack[] = [LOGISTICS_HOME_CINEMATIC];
