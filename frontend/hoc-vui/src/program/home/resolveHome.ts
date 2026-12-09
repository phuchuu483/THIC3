import type { FeatureFlags, Subject } from '../../api/types';
import type { ResolvedTheme, ThemeTokens } from '../../theme/types';
import { ALLOWED_ASSETS } from '../../theme/validate';
import type { ProgramThemeConfig } from '../types';
import { PROGRAM_HOME_THEMES } from './homeThemes';
import type { HomeAssetSlot, HomeWidgetKey, ProgramHomeConfig, ProgramHomeThemePack, ResolvedProgramHome } from './types';

/** Widget -> cờ module của môn (backend). Widget không bật được khi môn chưa có module. */
export const HOME_WIDGETS: { key: HomeWidgetKey; label: string; flag: keyof FeatureFlags }[] = [
  { key: 'lessons', label: 'Bài học', flag: 'lessons' },
  { key: 'pointsConversion', label: 'Điểm → Xu', flag: 'pointExchange' },
  { key: 'dailyMissions', label: 'Nhiệm vụ ngày', flag: 'missions' },
  { key: 'leaderboard', label: 'Bảng xếp hạng tuần', flag: 'leaderboard' },
  { key: 'badges', label: 'Thành tích & Huy hiệu', flag: 'badges' },
  { key: 'recentActivity', label: 'Hoạt động gần đây', flag: 'activity' },
  { key: 'shopPreview', label: 'Cửa hàng trò chơi', flag: 'shop' },
];
export const HOME_WIDGET_KEYS = HOME_WIDGETS.map((w) => w.key);

const POS = /^(100|[1-9]?\d)% (100|[1-9]?\d)%$/;
const HEX = /^#[0-9a-fA-F]{6}$/;
/** Loại ảnh hợp lệ theo vị trí (cùng quy ước validate.ts). */
export const HOME_ASSET_KIND: Record<HomeAssetSlot, RegExp> = {
  hero: /\/(banners|backgrounds)\/[\w-]+\.(webp|jpe?g)$/,
  background: /\/(backgrounds|illustrations)\/[\w-]+\.(webp|jpe?g)$/,
  sidebarMascot: /\/mascots\/[\w-]+\.(png|webp)$/,
  pointsDecoration: /\/(illustrations|mascots)\/[\w-]+\.(png|webp)$/,
  shopDecoration: /\/(illustrations|banners)\/[\w-]+\.(png|webp)$/,
};
export const HOME_ASSET_SLOTS = Object.keys(HOME_ASSET_KIND) as HomeAssetSlot[];

const clean = <T extends object>(o: T | undefined): Partial<T> =>
  o ? (Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== '')) as Partial<T>) : {};

/**
 * Theme Trang chủ ngành. Ưu tiên: mặc định (theme môn) < theme pack program-home < ghi đè Admin.
 * Thiếu cấu hình / themeId không còn trong registry -> mặc định (giữ nguyên giao diện của môn).
 */
export function resolveProgramHome(config: ProgramThemeConfig | null | undefined, packs: ProgramHomeThemePack[] = PROGRAM_HOME_THEMES): ResolvedProgramHome {
  const h = config?.home;
  const pack = h?.themeId ? packs.find((p) => p.id === h.themeId) ?? null : null;
  const ov = clean(h?.assets);
  const assets = { ...(pack?.assets ?? { lessons: {}, stats: {}, badges: {}, games: {} }), ...ov };
  return {
    enabled: !!h?.enabled,
    pack,
    source: Object.keys(ov).length ? 'home-override' : pack ? 'theme' : 'default',
    tokens: { ...pack?.tokens },
    assets,
    widgets: Object.fromEntries(HOME_WIDGET_KEYS.map((k) => [k, h?.widgets?.[k] ?? true])) as Record<HomeWidgetKey, boolean>,
  };
}

/** Widget hiển thị = module của môn có thật (backend) VÀ Admin không tắt. */
export function homeWidgetOn(home: Pick<ResolvedProgramHome, 'widgets'>, subject: Pick<Subject, 'features'>, key: HomeWidgetKey): boolean {
  const def = HOME_WIDGETS.find((w) => w.key === key)!;
  return !!subject.features[def.flag] && home.widgets[key];
}

/**
 * Áp theme Trang chủ ngành lên theme môn (Base Layout dùng chung): token, nền, mascot, logo, avatar
 * và các bảng icon. Khoá có trong pack thắng; khoá không có giữ ảnh của theme môn (fallback an toàn).
 */
export function applyHomeTheme(theme: ResolvedTheme, home: ResolvedProgramHome | null | undefined): ResolvedTheme {
  if (!home || home.source === 'default') return theme;
  const a = home.assets;
  const tokens = { ...theme.tokens } as ThemeTokens;
  for (const [k, v] of Object.entries(home.tokens)) if (v) tokens[k as keyof ThemeTokens] = v;
  return {
    ...theme,
    tokens,
    assets: {
      ...theme.assets,
      ...(a.background && { background: a.background }),
      ...(a.sidebarMascot && { sidebarMascot: a.sidebarMascot }),
      ...(a.logo && { logo: a.logo }),
      ...(a.defaultAvatar && { defaultAvatar: a.defaultAvatar }),
      ...(a.rankAvatars?.length && { rankAvatars: a.rankAvatars }),
      ...(a.emptyState && { emptyState: a.emptyState }),
      ...(a.lessonFallback && { lessonFallback: a.lessonFallback }),
      lessons: { ...theme.assets.lessons, ...a.lessons },
      stats: { ...theme.assets.stats, ...a.stats },
      badges: { ...theme.assets.badges, ...a.badges },
      games: { ...theme.assets.games, ...a.games },
    },
  };
}

/**
 * Validate phần `home` của cấu hình ngành (dùng chung client + bản port server).
 * Chỉ nhận khoá trong registry, ảnh trong allowlist manifest đúng loại theo vị trí, vị trí "x% y%".
 */
export function validateHomeConfig(h: unknown, packs: ProgramHomeThemePack[] = PROGRAM_HOME_THEMES): { errors: string[]; value?: ProgramHomeConfig } {
  const errors: string[] = [];
  if (!h || typeof h !== 'object') return { errors: ['home không hợp lệ'] };
  const c = h as Partial<ProgramHomeConfig>;
  for (const k of Object.keys(c)) if (!['enabled', 'themeId', 'assets', 'widgets'].includes(k)) errors.push(`Trường không được phép: home.${k}`);
  if (typeof c.enabled !== 'boolean') errors.push('home.enabled phải là boolean');
  if (c.themeId !== null && !packs.some((p) => p.id === c.themeId)) errors.push(`Theme trang chủ không tồn tại: ${String(c.themeId)}`);
  for (const [k, v] of Object.entries(c.assets ?? {})) {
    if (v === undefined) continue;
    if (k === 'heroPosition') { if (typeof v !== 'string' || !POS.test(v)) errors.push('Vị trí banner trang chủ phải dạng "x% y%"'); continue; }
    if (!(k in HOME_ASSET_KIND)) errors.push(`Khoá ảnh trang chủ không được phép: ${k}`);
    else if (typeof v !== 'string' || !ALLOWED_ASSETS.includes(v) || !HOME_ASSET_KIND[k as HomeAssetSlot].test('/' + v)) errors.push(`Ảnh không hợp lệ cho ${k}: ${String(v)}`);
  }
  for (const [k, v] of Object.entries(c.widgets ?? {})) {
    if (!HOME_WIDGET_KEYS.includes(k as HomeWidgetKey)) errors.push(`Widget không có trong registry: ${k}`);
    else if (typeof v !== 'boolean') errors.push(`Widget ${k} phải là boolean`);
  }
  if (errors.length) return { errors };
  const assets = clean(c.assets);
  const widgets = clean(c.widgets);
  return {
    errors,
    value: {
      enabled: c.enabled!,
      themeId: c.themeId ?? null,
      ...(Object.keys(assets).length && { assets }),
      ...(Object.keys(widgets).length && { widgets }),
    },
  };
}

/** Token hợp lệ (dùng trong test kiểm pack). */
export const isHex = (v: string) => HEX.test(v);
