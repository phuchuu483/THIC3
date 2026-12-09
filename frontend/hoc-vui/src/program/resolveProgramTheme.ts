import type { ProgramModuleKey, ProgramOverview, ProgramSubject } from '../api/types';
import type { ResolvedTheme } from '../theme/types';
import { DEFAULT_PROGRAM_THEME } from './programThemes';
import type { ImagePosition, ProgramThemeConfig, ProgramThemePack, ResolvedProgramTheme } from './types';

export const PROGRAM_MODULE_KEYS: ProgramModuleKey[] = ['subjects', 'roadmap', 'practice', 'assessment', 'resources', 'achievements', 'missions', 'certificate'];
export const DEFAULT_COVER_POSITION = '50% 50%';

const clean = <T extends object>(o: T | undefined): Partial<T> =>
  o ? (Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== '')) as Partial<T>) : {};

/**
 * Theme trang Khóa học. Ưu tiên: override ngành > theme ngành > mặc định.
 * Không đụng tới theme IC3/Warehouse/Shop của môn: chỉ ghi đè token/nền/mascot khi đang ở trang Khóa học.
 */
export function resolveProgramTheme(config: ProgramThemeConfig | null | undefined, packs: ProgramThemePack[], fallback: ProgramThemePack = DEFAULT_PROGRAM_THEME): ResolvedProgramTheme {
  const pack = config?.themeId ? packs.find((p) => p.id === config.themeId) : undefined;
  const base = pack ?? fallback;
  const ov = config?.override;
  const ovAssets = clean(ov?.assets);
  const ovTokens = clean(ov?.tokens);
  const hasOverride = Object.keys(ovAssets).length > 0 || Object.keys(ovTokens).length > 0;
  const moduleEnabled = Object.fromEntries(
    PROGRAM_MODULE_KEYS.map((k) => [k, config?.modules?.[k] ?? base.defaults?.modules?.[k] ?? true]),
  ) as Record<ProgramModuleKey, boolean>;
  return {
    ...base,
    tokens: { ...base.tokens, ...ovTokens },
    assets: { ...base.assets, ...ovAssets },
    coverPosition: base.defaults?.coverPosition ?? DEFAULT_COVER_POSITION,
    moduleEnabled,
    subjectOrder: config?.subjectOrder ?? [],
    subjectOverrides: config?.subjects ?? {},
    source: hasOverride ? 'program-override' : pack ? 'theme' : 'default',
  };
}

/** Áp theme ngành lên theme môn (Base Layout dùng chung): màu, ảnh nền, mascot sidebar. Ngành mặc định -> giữ nguyên. */
export function applyProgramTheme(theme: ResolvedTheme, pt: ResolvedProgramTheme | null | undefined): ResolvedTheme {
  if (!pt || pt.source === 'default') return theme;
  return {
    ...theme,
    tokens: { ...theme.tokens, ...pt.tokens },
    assets: {
      ...theme.assets,
      ...(pt.assets.background && { background: pt.assets.background }),
      ...(pt.assets.sidebarMascot && { sidebarMascot: pt.assets.sidebarMascot }),
    },
  };
}

/**
 * Ảnh bìa/icon của một môn. Ưu tiên: ghi đè môn (cover/icon) > ảnh theo assetKey (ghi đè hoặc của môn) > ảnh mặc định của pack.
 * Không suy ra từ tên/ID môn.
 */
export function subjectArt(pt: ResolvedProgramTheme, s: Pick<ProgramSubject, 'id' | 'assetKey'>): { cover?: string; icon?: string; position: ImagePosition } {
  const ov = pt.subjectOverrides[s.id] ?? {};
  const key = ov.assetKey || s.assetKey;
  const byKey = key ? pt.assets.subjects[key] : undefined;
  return {
    cover: ov.cover || byKey?.cover || pt.assets.defaultCover,
    icon: ov.icon || byKey?.icon || pt.assets.defaultIcon,
    position: ov.coverPosition || pt.coverPosition,
  };
}

/** Môn hiển thị: bỏ môn Admin ẩn, sắp theo thứ tự Admin rồi theo thứ tự dữ liệu. */
export function arrangeSubjects<T extends Pick<ProgramSubject, 'id' | 'order'>>(subjects: T[], pt: Pick<ResolvedProgramTheme, 'subjectOrder' | 'subjectOverrides'>): T[] {
  const rank = new Map(pt.subjectOrder.map((id, i) => [id, i]));
  return subjects
    .filter((s) => !pt.subjectOverrides[s.id]?.hidden)
    .map((s, i) => ({ s, i }))
    .sort((a, b) => (rank.get(a.s.id) ?? Infinity) - (rank.get(b.s.id) ?? Infinity) || a.s.order - b.s.order || a.i - b.i)
    .map(({ s }) => s);
}

export type ModuleState = 'on' | 'unsupported' | 'off';

/** on: hiển thị; unsupported: hệ thống chưa có (UI ghi rõ); off: Admin tắt (ẩn hẳn). */
export function moduleState(o: Pick<ProgramOverview, 'modules'>, pt: Pick<ResolvedProgramTheme, 'moduleEnabled'>, key: ProgramModuleKey): ModuleState {
  if (!pt.moduleEnabled[key]) return 'off';
  return o.modules[key] ? 'on' : 'unsupported';
}

/**
 * Tiến độ ngành dùng chung client/server (mock): tổng bài đã hoàn thành / tổng bài, KHÔNG lấy trung bình % môn.
 * Môn hoàn thành = mọi bài đều "done" (quy tắc hiện có của hệ thống: status do server chấm).
 */
export function programPercent(done: number, total: number): number {
  return total > 0 ? Math.round((done / total) * 100) : 0;
}

export function programCssVars(pt: ResolvedProgramTheme): React.CSSProperties {
  const t = pt.tokens;
  return {
    ...(t.primary && { '--c-primary': t.primary }),
    ...(t.secondary && { '--c-secondary': t.secondary }),
    ...(t.card && { '--c-card': t.card }),
    ...(t.text && { '--c-text': t.text }),
    ...(t.accent && { '--c-accent': t.accent }),
    ...(t.border && { '--c-border': t.border }),
  } as React.CSSProperties;
}
