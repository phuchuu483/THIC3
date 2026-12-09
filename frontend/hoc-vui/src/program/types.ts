import type { ProgramModuleKey } from '../api/types';
import type { ThemeTokens } from '../theme/types';
import type { ProgramAssignmentsConfig } from '../assignments/types';
import type { ProgramAttemptConfig } from '../attempt/types';
import type { ProgramHomeConfig } from './home/types';

/** Ảnh bìa + icon cho một khoá môn (assetKey) trong theme ngành. */
export interface ProgramSubjectArt {
  cover?: string;
  icon?: string;
}

/** Vị trí ảnh (object-position) dạng "x% y%" – chỉ nhận số phần trăm, không nhận CSS tuỳ ý. */
export type ImagePosition = string;

/**
 * Theme Pack cấp NGÀNH cho trang Khóa học. Mọi path là ảnh đã phục vụ trong public/ và có trong asset-sizes.json.
 * Thêm ngành mới chỉ cần thêm pack + gán qua Admin, không sửa component.
 */
export interface ProgramThemePack {
  id: string;
  name: string;
  description?: string;
  group?: string;
  thumbnail?: string;
  assetRoot: string;
  /** Token ghi đè lên theme môn khi ở trang Khóa học. */
  tokens: Partial<ThemeTokens>;
  assets: {
    hero?: string;
    heroPosition?: ImagePosition;
    background?: string;
    sidebarMascot?: string;
    programIcon?: string;
    certificateArt?: string;
    certificateMascot?: string;
    defaultCover?: string;
    defaultIcon?: string;
    /** Ảnh theo assetKey của môn (vd. "warehouse-management"). */
    subjects: Record<string, ProgramSubjectArt>;
    /** Icon thống kê: subjects, lessons, practices, tests, projects, progress, clock, achievements, missions, coins, certificate. */
    stats: Record<string, string>;
    /** Icon thành tích theo iconKey do backend trả. */
    badges: Record<string, string>;
  };
  defaults?: { modules?: Partial<Record<ProgramModuleKey, boolean>>; coverPosition?: ImagePosition };
}

/** Ghi đè theo môn trong trang Khóa học (chỉ UI, không đổi tên/ID/dữ liệu học tập của môn). */
export interface ProgramSubjectOverride {
  /** Dùng ảnh của assetKey khác trong pack (vd. môn mới dùng bộ ảnh có sẵn). */
  assetKey?: string;
  cover?: string;
  icon?: string;
  coverPosition?: ImagePosition;
  /** Ẩn khỏi trang Khóa học (chỉ ẩn hiển thị; quyền truy cập vẫn do backend). */
  hidden?: boolean;
}

export type ProgramAssetSlot = 'hero' | 'background' | 'sidebarMascot' | 'programIcon' | 'certificateArt' | 'certificateMascot';

export interface ProgramThemeConfig {
  programId: string;
  /** null = theme mặc định (không ảnh, dùng màu của môn). */
  themeId: string | null;
  override?: {
    tokens?: Partial<ThemeTokens>;
    assets?: Partial<Record<ProgramAssetSlot, string>> & { heroPosition?: ImagePosition };
  };
  /** Thứ tự môn (danh sách subjectId). Môn không có trong danh sách xếp sau theo thứ tự dữ liệu. */
  subjectOrder?: string[];
  subjects?: Record<string, ProgramSubjectOverride>;
  /** Tắt module (chỉ tắt được module backend đã hỗ trợ). */
  modules?: Partial<Record<ProgramModuleKey, boolean>>;
  /** Trang chủ ngành (theme scope program-home, ảnh, widget). Thiếu = không bật, trang chủ môn giữ nguyên. */
  home?: ProgramHomeConfig;
  /** Trang Bài tập & Kiểm tra cấp ngành (theme scope program-assignments, ảnh, module). Thiếu = giao diện môn. */
  assignments?: ProgramAssignmentsConfig;
  /** Màn hình làm bài + kết quả (theme scope learning-attempt). Thiếu = giao diện môn. */
  attempt?: ProgramAttemptConfig;
  version: number;
  publishedAt: string | null;
  publishedBy?: string;
  note?: string;
}

export interface ProgramThemeDraft {
  config: ProgramThemeConfig;
  revision: number;
  baseVersion: number;
  savedAt: string;
  savedBy?: string;
}

export interface ResolvedProgramTheme extends Omit<ProgramThemePack, 'defaults'> {
  source: 'program-override' | 'theme' | 'default';
  /** Token hiệu lực (pack + override). Rỗng = giữ màu theme môn. */
  tokens: Partial<ThemeTokens>;
  coverPosition: ImagePosition;
  /** Module Admin cho phép (true = không bị tắt). */
  moduleEnabled: Record<ProgramModuleKey, boolean>;
  subjectOrder: string[];
  subjectOverrides: Record<string, ProgramSubjectOverride>;
}
