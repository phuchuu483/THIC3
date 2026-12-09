export type ColorToken = 'primary' | 'secondary' | 'card' | 'text' | 'accent' | 'border' | 'surface';
export type ThemeTokens = Record<ColorToken, string>;

export type StatKey =
  | 'coins' | 'points' | 'exchange' | 'streak' | 'clock'
  | 'progress' | 'mission' | 'calendar' | 'leaderboard' | 'shop' | 'games';

/**
 * Mọi giá trị là path đã phục vụ trong public/ (vd. "assets/icons/stats/coins.png" cho gói gốc,
 * "ic3-spark/assets/icons/stats/coins.png" cho gói IC3). Danh sách hợp lệ = src/theme/asset-sizes.json.
 */
export interface ThemeAssets {
  background?: string;
  bannerRight?: string;
  /** Dùng khi theme/môn không có banner: mascot đặt bên phải header (contain). */
  bannerMascot?: string;
  sidebarMascot?: string;
  shopMascot?: string;
  logo?: string;
  defaultAvatar?: string;
  rankAvatars?: string[];
  emptyState?: string;
  /** Icon bài học chung khi iconKey của bài không có trong `lessons`. */
  lessonFallback?: string;
  lessons: Record<string, string>;
  games: Record<string, string>;
  badges: Record<string, string>;
  stats: Partial<Record<StatKey, string>>;
}

/** Mật độ bố cục học sinh: rộng thoáng / cân bằng / gọn. */
export type Density = 'comfortable' | 'balanced' | 'compact';

/**
 * Khoá feature flag giao diện (registry ở theme/features.ts). Flag chỉ TẮT được module đã có;
 * không bật được module mà backend/môn chưa triển khai.
 */
export type UiFeatureKey = 'pointsToCoins' | 'leaderboard' | 'shop' | 'contests' | 'trainingTesting' | 'practiceCalendar';
export type UiFeatureFlags = Partial<Record<UiFeatureKey, boolean>>;

export interface ThemePack {
  id: string;
  name: string;
  /** Mô tả ngắn hiển thị trên thẻ chọn theme (Admin). */
  description?: string;
  /** Ảnh thumbnail cho thẻ chọn theme. Chỉ là ảnh minh hoạ, không thay Live Preview. */
  thumbnail?: string;
  /** Nhóm hiển thị trong Admin (Logistics, IC3...). */
  group?: string;
  /** Giá trị mặc định của gói (theme.example.json). Override môn thắng giá trị này. */
  defaults?: { density?: Density; features?: UiFeatureFlags; backgroundVeil?: number };
  baseLayout: 'student-default';
  /** Thư mục gốc của gói trong public/ ("" = gói gốc, "ic3-spark/" ...). Admin dùng để lọc asset ghi đè. */
  assetRoot: string;
  tokens: ThemeTokens;
  assets: ThemeAssets;
}

/** Ghi đè riêng cho một môn. Chỉ nhận key/asset trong allowlist. */
export interface SubjectOverride {
  tokens?: Partial<ThemeTokens>;
  assets?: Partial<Pick<ThemeAssets, 'background' | 'bannerRight' | 'bannerMascot' | 'sidebarMascot' | 'shopMascot' | 'logo' | 'defaultAvatar'>>;
}

export interface SubjectThemeConfig {
  subjectId: string;
  themeId: string | null;
  /** Theme riêng cho module Cửa hàng (registry SHOP_THEME_PACKS). null/thiếu = Cửa hàng dùng theme của môn. */
  shopThemeId?: string | null;
  override?: SubjectOverride;
  /**
   * Công tắc "giao diện tùy chỉnh" của môn. false = học sinh thấy giao diện chuẩn (default) và module theo môn,
   * cấu hình đã lưu được GIỮ NGUYÊN để bật lại. Thiếu = true (tương thích cấu hình cũ).
   */
  customEnabled?: boolean;
  /** Tắt module theo môn (chỉ tắt được, không bật module chưa có). Thiếu key = theo theme/môn. */
  features?: UiFeatureFlags;
  density?: Density;
  /** Độ phủ lớp kem lên ảnh nền trang (0–90 %). 0 = ảnh nền rõ như ảnh gốc. Thiếu = theo gói (mặc định 30). */
  backgroundVeil?: number;
  /** Khoá icon môn trong registry SUBJECT_ICONS (theme/subjectIcons.ts). Thiếu = Subject.iconKey. */
  subjectIcon?: string;
  version: number;
  publishedAt: string | null;
  publishedBy?: string;
  /** Ghi chú phiên bản (vd. "Khôi phục từ v3"). */
  note?: string;
}

/** Bản nháp cấu hình UI của môn: tách khỏi bản đã xuất bản, học sinh không đọc bản này. */
export interface SubjectThemeDraft {
  config: SubjectThemeConfig;
  /** Tăng mỗi lần lưu nháp; dùng cho optimistic concurrency giữa các admin. */
  revision: number;
  /** Phiên bản xuất bản mà bản nháp dựa trên. */
  baseVersion: number;
  savedAt: string;
  savedBy?: string;
}

export interface ResolvedTheme extends ThemePack {
  source: 'subject-override' | 'theme' | 'default';
  /** Mật độ hiệu lực: override môn > mặc định gói > comfortable. */
  density?: Density;
  /** Độ phủ lớp kem lên ảnh nền (%). */
  backgroundVeil?: number;
  /** Theme Cửa hàng đã gán cho môn (nếu có). Chỉ áp dụng trong trang Cửa hàng, không đổi theme môn. */
  shop?: ShopThemePack | null;
}

/** Ảnh dùng trong module Cửa hàng. Mọi path phải có trong asset-sizes.json (allowlist). */
export interface ShopThemeAssets {
  /** Nền trang khi ở Cửa hàng (cover). */
  background?: string;
  /** Banner tiêu đề, không chữ (cover). */
  header?: string;
  sidebarMascot?: string;
  walletMascot?: string;
  promoMascot?: string;
  /** Minh hoạ quà bên phải thanh số dư (cover). */
  gifts?: string;
  coins?: string;
  coin?: string;
  bundle?: string;
  discount?: string;
  redeem?: string;
  /** Icon tab theo category.iconKey do backend trả. */
  categories: Record<string, string>;
  /** Thumbnail sản phẩm theo item.iconKey. */
  products: Record<string, string>;
}

export interface ShopThemePack {
  id: string;
  name: string;
  assetRoot: string;
  /** Token ghi đè lên theme môn khi ở trang Cửa hàng. */
  tokens: Partial<ThemeTokens>;
  /** Màu khung thumbnail, trùng nền kem gốc của ảnh sản phẩm (ảnh không trong suốt). */
  thumbBackground?: string;
  assets: ShopThemeAssets;
}
