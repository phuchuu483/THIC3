import type { ThemeAssets, ThemeTokens } from '../../theme/types';

/**
 * Widget của Trang chủ ngành. Admin chỉ TẮT được widget; widget chỉ hiện khi module tương ứng
 * của môn đang chọn có thật (Subject.features do backend trả).
 */
export type HomeWidgetKey = 'lessons' | 'pointsConversion' | 'dailyMissions' | 'leaderboard' | 'badges' | 'recentActivity' | 'shopPreview';

/** Ảnh Admin được chọn cho Trang chủ ngành. */
export type HomeAssetSlot = 'hero' | 'background' | 'sidebarMascot' | 'pointsDecoration' | 'shopDecoration';

/**
 * Theme Pack cấp "program-home" (Trang chủ ngành). Mọi path là ảnh đã phục vụ trong public/ và có trong asset-sizes.json.
 * Ánh xạ icon (bài học / thống kê / huy hiệu / trò chơi) theo KHOÁ do backend trả; khoá không có -> dùng ảnh của theme môn.
 */
export interface ProgramHomeThemePack {
  id: string;
  name: string;
  description?: string;
  group?: string;
  thumbnail?: string;
  /** Phạm vi áp dụng (theme.example.json: "program-home"). */
  scope: 'program-home';
  assetRoot: string;
  tokens: Partial<ThemeTokens>;
  assets: {
    hero?: string;
    /** object-position của banner (ảnh tập trung phía phải, chữ HTML ở trái). */
    heroPosition?: string;
    background?: string;
    sidebarMascot?: string;
    pointsDecoration?: string;
    pointsReward?: string;
    shopDecoration?: string;
    logo?: string;
    defaultAvatar?: string;
    rankAvatars?: string[];
    emptyState?: string;
    lessonFallback?: string;
    lessons: Record<string, string>;
    stats: ThemeAssets['stats'];
    badges: Record<string, string>;
    games: Record<string, string>;
  };
}

/** Cấu hình Trang chủ ngành – nằm trong cấu hình giao diện ngành (dùng chung nháp/xuất bản/lịch sử/rollback). */
export interface ProgramHomeConfig {
  /** Bật Trang chủ ngành: menu "Trang chủ" của môn thuộc ngành mở trang này. false/thiếu = giữ trang chủ môn như cũ. */
  enabled: boolean;
  /** null = không dùng theme riêng (giữ giao diện của môn). */
  themeId: string | null;
  assets?: Partial<Record<HomeAssetSlot, string>> & { heroPosition?: string };
  widgets?: Partial<Record<HomeWidgetKey, boolean>>;
}

export interface ResolvedProgramHome {
  enabled: boolean;
  pack: ProgramHomeThemePack | null;
  source: 'home-override' | 'theme' | 'default';
  tokens: Partial<ThemeTokens>;
  assets: ProgramHomeThemePack['assets'];
  /** Admin cho phép (true = không bị tắt). Hiển thị thật còn phụ thuộc module của môn. */
  widgets: Record<HomeWidgetKey, boolean>;
}
