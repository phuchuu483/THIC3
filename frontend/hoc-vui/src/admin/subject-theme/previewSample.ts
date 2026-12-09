import type { Dashboard, Game, ShopCatalog, User } from '../../api';
import type { ResolvedTheme } from '../../theme/types';

/**
 * Dữ liệu MINH HOẠ cho Live Preview (gắn nhãn trong UI). Không gọi API, không đọc dữ liệu học sinh thật,
 * không ghi gì. Icon lấy theo khoá có trong theme đang xem để admin thấy đúng bộ ảnh.
 */
export const SAMPLE_USER: User = { id: 'preview', name: 'Học sinh mẫu', role: 'student', roleLabel: 'Học sinh (minh họa)', avatarUrl: null, level: 5, levelProgress: 0.6 };

export function sampleDashboard(theme: ResolvedTheme): Dashboard {
  const lessonKeys = Object.keys(theme.assets.lessons);
  const keys = lessonKeys.length ? lessonKeys.slice(0, 6) : ['l1', 'l2', 'l3', 'l4'];
  const badgeKeys = Object.keys(theme.assets.badges).slice(0, 4);
  const gameKeys = Object.keys(theme.assets.games).slice(0, 4);
  const statuses = ['done', 'in_progress', 'not_started'] as const;
  return {
    coins: 1250,
    points: 2480,
    exchange: { points: 10, coins: 1 },
    lastExchange: { label: 'Bài kiểm tra mẫu', score: '95/100 điểm', coins: 9 },
    streakDays: 7,
    studyMinutesToday: 36,
    lessons: keys.map((k, i) => ({
      id: `p_l${i + 1}`, order: i + 1, title: `Bài học mẫu ${i + 1}`, iconKey: k, questionCount: 20,
      status: statuses[Math.min(i, 2)], progress: i === 0 ? 100 : i === 1 ? 60 : 0, href: '#',
    })),
    leaderboard: {
      top: [
        { userId: 'p1', name: 'Bạn A', rank: 1, coins: 3920 },
        { userId: 'p2', name: 'Bạn B', rank: 2, coins: 3450 },
        { userId: 'p3', name: 'Bạn C', rank: 3, coins: 3210 },
      ],
      me: { rank: 5, coins: 2480 },
    },
    missions: [
      { id: 'pm1', title: 'Làm ít nhất 1 bài tập', rewardCoins: 5, done: true },
      { id: 'pm2', title: 'Hoàn thành 1 bài kiểm tra', rewardCoins: 10, done: false },
    ],
    badges: badgeKeys.map((k, i) => ({ id: `pb${i}`, title: `Huy hiệu mẫu ${i + 1}`, iconKey: k, earned: i < 2 })),
    activity: [
      { id: 'pa1', kind: 'test', title: 'Hoàn thành bài kiểm tra mẫu', at: '2026-12-08T10:00:00+07:00', coins: 7 },
      { id: 'pa2', kind: 'exercise', title: 'Hoàn thành bài tập mẫu', at: '2026-12-07T20:00:00+07:00', coins: 3 },
    ],
    shopPreview: gameKeys.map((k, i) => sampleGame(k, i, 'games')),
  };
}

function sampleGame(iconKey: string, i: number, category: string): Game {
  return { id: `pg_${iconKey}`, iconKey, title: `Vật phẩm mẫu ${i + 1}`, description: 'Mô tả minh họa.', priceCoins: 300 + i * 100, owned: i === 0, category };
}

export function sampleCatalog(theme: ResolvedTheme): ShopCatalog {
  const products = Object.keys(theme.shop?.assets.products ?? theme.assets.games).slice(0, 6);
  return {
    categories: [{ key: 'games', label: 'Trò chơi học tập', iconKey: 'games' }, { key: 'avatar', label: 'Avatar & Trang trí', iconKey: 'avatar' }],
    items: products.map((k, i) => sampleGame(k, i, i % 3 === 2 ? 'avatar' : 'games')),
    offers: [],
  };
}
