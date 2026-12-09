import type { ThemeTokens } from '../theme/types';

/** Ảnh Admin được chọn cho màn hình làm bài + kết quả. */
export type AttemptAssetSlot = 'hero' | 'resultHero' | 'background' | 'sidebarMascot' | 'guideMascot' | 'resultMascot' | 'supportMascot';

/**
 * Tuỳ chọn hiển thị (Admin chỉ TẮT được; chức năng còn phụ thuộc policy backend, vd. gợi ý chỉ hiện khi mode cho phép).
 * decorativeCovers: ảnh chủ đề chỉ để trang trí màn hình chọn chế độ/kết quả, không chèn vào đề.
 */
export type AttemptModuleKey = 'hints' | 'topicIcons' | 'decorativeCovers' | 'rules' | 'focusSidebar';

/** Theme Pack scope "learning-attempt". Mọi path là ảnh trong public/ và có trong asset-sizes.json; ánh xạ theo KHOÁ. */
export interface AttemptThemePack {
  id: string;
  name: string;
  description?: string;
  group?: string;
  thumbnail?: string;
  scope: 'learning-attempt';
  assetRoot: string;
  tokens: Partial<ThemeTokens>;
  assets: {
    hero?: string;
    heroPosition?: string;
    resultHero?: string;
    background?: string;
    sidebarMascot?: string;
    guideMascot?: string;
    resultMascot?: string;
    /** Mascot hỗ trợ (chưa đạt / trống / đang tải). */
    supportMascot?: string;
    /** Icon UI: coins, timer, pause, checklist, book, difficulty, star, hint, notice, answered, unanswered, previous, next. */
    ui: Record<string, string>;
    /** Icon chủ đề theo topicKey. */
    topics: Record<string, string>;
    /** Ảnh chủ đề (trang trí) theo topicKey. */
    covers: Record<string, string>;
  };
}

export interface ProgramAttemptConfig {
  /** null = không dùng theme riêng (giữ giao diện môn, icon thư viện). */
  themeId: string | null;
  tokens?: Partial<Pick<ThemeTokens, 'primary' | 'secondary' | 'card' | 'text' | 'accent' | 'border'>>;
  assets?: Partial<Record<AttemptAssetSlot, string>> & { heroPosition?: string };
  modules?: Partial<Record<AttemptModuleKey, boolean>>;
}

export interface ResolvedAttemptTheme {
  pack: AttemptThemePack | null;
  source: 'attempt-override' | 'theme' | 'default';
  tokens: Partial<ThemeTokens>;
  assets: AttemptThemePack['assets'];
  modules: Record<AttemptModuleKey, boolean>;
}
