import sizes from './asset-sizes.json';
import { SHOP_THEME_PACKS } from '../shop/shopThemes';
import { UI_FEATURE_KEYS } from './features';
import { DENSITIES, MAX_VEIL } from './resolveTheme';
import { SUBJECT_ICONS } from './subjectIcons';
import type { ColorToken, ShopThemePack, SubjectThemeConfig, ThemePack, UiFeatureKey } from './types';

/** Allowlist = mọi path có trong assets-manifest.json. */
export const ALLOWED_ASSETS = Object.keys(sizes);
const COLOR_KEYS: ColorToken[] = ['primary', 'secondary', 'card', 'text', 'accent', 'border', 'surface'];
const ASSET_KEYS = ['background', 'bannerRight', 'bannerMascot', 'sidebarMascot', 'shopMascot', 'logo', 'defaultAvatar'] as const;
const HEX = /^#[0-9a-fA-F]{6}$/;
/** Loại ảnh hợp lệ theo vị trí: nền/banner là ảnh cảnh (webp/jpg), mascot/logo/avatar là PNG trong suốt hoặc webp. */
const ASSET_KIND: Record<(typeof ASSET_KEYS)[number], RegExp> = {
  background: /\/(backgrounds|illustrations)\/[\w-]+\.(webp|jpe?g)$/,
  bannerRight: /\/(banners|backgrounds)\/[\w-]+\.(webp|jpe?g)$/,
  bannerMascot: /\/mascots\/[\w-]+\.(png|webp)$/,
  sidebarMascot: /\/mascots\/[\w-]+\.(png|webp)$/,
  shopMascot: /\/mascots\/[\w-]+\.(png|webp)$/,
  logo: /\/icons\/[\w/-]+\.(png|webp)$/,
  defaultAvatar: /\/avatars\/[\w-]+\.(png|webp)$/,
};
const TOP_KEYS = new Set(['subjectId', 'themeId', 'shopThemeId', 'override', 'customEnabled', 'features', 'density', 'backgroundVeil', 'subjectIcon', 'version', 'publishedAt', 'publishedBy', 'note']);

/**
 * Validation dùng chung cho client và (bản port sang) server.
 * Chỉ nhận màu hex và asset trong allowlist; không nhận JS/HTML/URL tuỳ ý.
 */
export function validateThemeConfig(input: unknown, packs: ThemePack[], shopPacks: ShopThemePack[] = SHOP_THEME_PACKS): { ok: true; value: SubjectThemeConfig } | { ok: false; errors: string[] } {
  const errors: string[] = [];
  const c = input as Partial<SubjectThemeConfig> | null;
  if (!c || typeof c !== 'object') return { ok: false, errors: ['Cấu hình không hợp lệ'] };
  if (typeof c.subjectId !== 'string' || !c.subjectId) errors.push('Thiếu subjectId');
  if (c.themeId !== null && !packs.some((p) => p.id === c.themeId)) errors.push(`Theme không tồn tại: ${String(c.themeId)}`);
  if (c.shopThemeId != null && !shopPacks.some((p) => p.id === c.shopThemeId)) errors.push(`Theme cửa hàng không tồn tại: ${String(c.shopThemeId)}`);

  const ov = c.override ?? {};
  for (const [k, v] of Object.entries(ov.tokens ?? {})) {
    if (!COLOR_KEYS.includes(k as ColorToken)) errors.push(`Token không được phép: ${k}`);
    else if (typeof v !== 'string' || !HEX.test(v)) errors.push(`Màu không hợp lệ cho ${k}`);
  }
  for (const [k, v] of Object.entries(ov.assets ?? {})) {
    if (!(ASSET_KEYS as readonly string[]).includes(k)) errors.push(`Khoá asset không được phép: ${k}`);
    else if (v !== undefined && !ALLOWED_ASSETS.includes(v as string)) errors.push(`Asset không nằm trong manifest: ${String(v)}`);
    else if (v !== undefined && !ASSET_KIND[k as (typeof ASSET_KEYS)[number]].test('/' + String(v))) errors.push(`Loại ảnh không phù hợp cho ${k}: ${String(v)}`);
  }
  for (const k of Object.keys(ov)) if (k !== 'tokens' && k !== 'assets') errors.push(`Trường không được phép: ${k}`);
  for (const k of Object.keys(c)) if (!TOP_KEYS.has(k)) errors.push(`Trường không được phép: ${k}`);

  if (c.customEnabled !== undefined && typeof c.customEnabled !== 'boolean') errors.push('customEnabled phải là boolean');
  if (c.density !== undefined && !DENSITIES.includes(c.density)) errors.push(`Mật độ không hợp lệ: ${String(c.density)}`);
  if (c.backgroundVeil !== undefined && (typeof c.backgroundVeil !== 'number' || !Number.isInteger(c.backgroundVeil) || c.backgroundVeil < 0 || c.backgroundVeil > MAX_VEIL)) errors.push(`Độ phủ nền phải là số nguyên 0–${MAX_VEIL}`);
  if (c.subjectIcon !== undefined && (typeof c.subjectIcon !== 'string' || !Object.hasOwn(SUBJECT_ICONS, c.subjectIcon))) errors.push(`Icon môn không hợp lệ: ${String(c.subjectIcon)}`);
  if (c.features !== undefined) {
    if (!c.features || typeof c.features !== 'object') errors.push('features không hợp lệ');
    else for (const [k, v] of Object.entries(c.features)) {
      if (!UI_FEATURE_KEYS.includes(k as UiFeatureKey)) errors.push(`Feature không có trong registry: ${k}`);
      else if (typeof v !== 'boolean') errors.push(`Feature ${k} phải là boolean`);
    }
  }

  if (errors.length) return { ok: false, errors };
  return {
    ok: true,
    value: {
      subjectId: c.subjectId!,
      themeId: c.themeId ?? null,
      shopThemeId: c.shopThemeId ?? null,
      override: { tokens: { ...ov.tokens }, assets: { ...ov.assets } },
      ...(c.customEnabled !== undefined && { customEnabled: c.customEnabled }),
      ...(c.features && { features: { ...c.features } }),
      ...(c.density && { density: c.density }),
      ...(c.backgroundVeil !== undefined && { backgroundVeil: c.backgroundVeil }),
      ...(c.subjectIcon && { subjectIcon: c.subjectIcon }),
      version: c.version ?? 0,
      publishedAt: c.publishedAt ?? null,
    },
  };
}

export const OVERRIDABLE_ASSET_KEYS = ASSET_KEYS;
export const COLOR_TOKEN_KEYS = COLOR_KEYS;
export const ASSET_KIND_RULES = ASSET_KIND;
