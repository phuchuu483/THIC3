import type { ThemeTokens } from '../theme/types';

/** Ảnh Admin được chọn cho trang Bài tập & Kiểm tra. */
export type AssignmentsAssetSlot = 'hero' | 'background' | 'sidebarMascot' | 'encouragement' | 'heroIcon' | 'emptyState';

/**
 * Khu vực/lối vào của trang. Admin chỉ TẮT được; khu vực còn phụ thuộc dữ liệu/khả năng backend
 * (vd. "Bài sắp đến hạn" chỉ hiện khi hệ thống có cơ chế hạn nộp).
 */
export type AssignmentsModuleKey = 'exercises' | 'tests' | 'mockExam' | 'wrongAnswers' | 'history' | 'upcoming' | 'recentResults' | 'encouragement';

/**
 * Theme Pack scope "program-assignments" (trang Bài tập & Kiểm tra cấp ngành).
 * Mọi path là ảnh đã phục vụ trong public/ và có trong asset-sizes.json. Ánh xạ ảnh theo KHOÁ (coverKey, topicKey), không theo tên/ID.
 */
export interface AssignmentsThemePack {
  id: string;
  name: string;
  description?: string;
  group?: string;
  thumbnail?: string;
  scope: 'program-assignments';
  assetRoot: string;
  tokens: Partial<ThemeTokens>;
  assets: {
    hero?: string;
    /** object-position của banner: giữ vùng mặt mascot khi cover. */
    heroPosition?: string;
    background?: string;
    sidebarMascot?: string;
    encouragement?: string;
    /** Mascot khích lệ dự phòng (nền xanh) khi không có ảnh encouragement. */
    encouragementMascot?: string;
    heroIcon?: string;
    emptyState?: string;
    defaultAvatar?: string;
    defaultCover?: string;
    calendar?: string;
    /** Icon KPI: assignments, tests, completed, passRate, coins, progress, clock, trophy. */
    stats: Record<string, string>;
    /** Ảnh bìa theo coverKey (vd. "warehouse-management"). */
    covers: Record<string, string>;
    /** Ảnh bìa theo chủ đề: topicKey -> coverKey (vd. transport -> transport-forwarding). Ưu tiên hơn coverKey của môn. */
    topicCovers?: Record<string, string>;
    /** Icon chủ đề theo topicKey (inbound, outbound…). */
    topics: Record<string, string>;
  };
}

/** Cấu hình trang Bài tập & Kiểm tra trong cấu hình giao diện ngành (dùng chung nháp/xuất bản/lịch sử/rollback). */
export interface ProgramAssignmentsConfig {
  /** null = không dùng theme riêng (giữ giao diện của môn). */
  themeId: string | null;
  tokens?: Partial<Pick<ThemeTokens, 'primary' | 'secondary' | 'card' | 'text' | 'accent' | 'border'>>;
  assets?: Partial<Record<AssignmentsAssetSlot, string>> & { heroPosition?: string };
  /** Ghi đè ảnh bìa theo coverKey. */
  covers?: Record<string, string>;
  modules?: Partial<Record<AssignmentsModuleKey, boolean>>;
}

export interface ResolvedAssignmentsTheme {
  pack: AssignmentsThemePack | null;
  source: 'assignments-override' | 'theme' | 'default';
  tokens: Partial<ThemeTokens>;
  assets: AssignmentsThemePack['assets'];
  /** Admin cho phép (true = không bị tắt). */
  modules: Record<AssignmentsModuleKey, boolean>;
}
