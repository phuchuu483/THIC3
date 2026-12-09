import { DEFAULT_THEME } from './themePacks';
import type { Density, ResolvedTheme, SubjectThemeConfig, ThemePack } from './types';

/**
 * Thứ tự ưu tiên: subject override > theme pack > default.
 * Môn chưa có cấu hình, hoặc themeId không còn tồn tại (vd. theme bị gỡ khỏi registry), tự fallback về default.
 * customEnabled === false: bỏ qua toàn bộ cấu hình (giữ nguyên dữ liệu đã lưu) -> giao diện chuẩn.
 */
export function resolveTheme(
  config: SubjectThemeConfig | null | undefined,
  packs: ThemePack[],
  fallback: ThemePack = DEFAULT_THEME,
): ResolvedTheme {
  if (config && !isCustomEnabled(config)) config = null;
  const pack = config?.themeId ? packs.find((p) => p.id === config.themeId) : undefined;
  const base: ThemePack = pack ?? fallback;
  const ov = pack ? config?.override : undefined;
  const hasOverride = !!ov && (Object.keys(ov.tokens ?? {}).length > 0 || Object.keys(ov.assets ?? {}).length > 0);
  const density = (config?.density && DENSITIES.includes(config.density) ? config.density : undefined) ?? base.defaults?.density ?? 'comfortable';

  return {
    ...base,
    tokens: { ...fallback.tokens, ...base.tokens, ...stripUndefined(ov?.tokens) },
    assets: {
      ...fallback.assets,
      ...base.assets,
      ...stripUndefined(ov?.assets),
      lessons: { ...fallback.assets.lessons, ...base.assets.lessons },
      games: { ...fallback.assets.games, ...base.assets.games },
      badges: { ...fallback.assets.badges, ...base.assets.badges },
      stats: { ...fallback.assets.stats, ...base.assets.stats },
    },
    density,
    backgroundVeil: clampVeil(config?.backgroundVeil ?? base.defaults?.backgroundVeil ?? DEFAULT_VEIL),
    source: hasOverride ? 'subject-override' : pack ? 'theme' : 'default',
  };
}

/** Độ phủ mặc định: đủ nhẹ để ảnh nền theme hiện rõ, thẻ nội dung vẫn nền đặc nên chữ dễ đọc. */
export const DEFAULT_VEIL = 30;
export const MAX_VEIL = 90;
const clampVeil = (v: number) => (Number.isFinite(v) ? Math.min(MAX_VEIL, Math.max(0, Math.round(v))) : DEFAULT_VEIL);

export const DENSITIES: Density[] = ['comfortable', 'balanced', 'compact'];
export const isCustomEnabled = (c: Pick<SubjectThemeConfig, 'customEnabled'> | null | undefined) => !!c && c.customEnabled !== false;

/** Feature flag hiệu lực của cấu hình (đã tính công tắc tuỳ chỉnh và mặc định của gói). */
export function effectiveUiFlags(config: SubjectThemeConfig | null | undefined, packs: ThemePack[]): { flags?: SubjectThemeConfig['features']; defaults?: SubjectThemeConfig['features'] } {
  if (!config || !isCustomEnabled(config)) return {};
  const pack = config.themeId ? packs.find((p) => p.id === config.themeId) : undefined;
  return { flags: config.features, defaults: pack?.defaults?.features };
}

function stripUndefined<T extends object>(o: T | undefined): Partial<T> {
  if (!o) return {};
  return Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== '')) as Partial<T>;
}

export function themeToCssVars(theme: ResolvedTheme, assetUrl: (p?: string) => string | undefined) {
  const t = theme.tokens;
  const bg = assetUrl(theme.assets.background);
  return {
    '--c-primary': t.primary,
    '--c-secondary': t.secondary,
    '--c-card': t.card,
    '--c-text': t.text,
    '--c-accent': t.accent,
    '--c-border': t.border,
    '--c-surface': t.surface,
    '--bg-image': bg ? `url("${bg}")` : 'none',
    '--bg-veil': `${theme.backgroundVeil ?? DEFAULT_VEIL}%`,
  } as React.CSSProperties;
}
