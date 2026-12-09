import type { ThemeTokens } from './types';

/**
 * Bảng màu nhanh (Admin > Thiết lập nhanh). Ghi vào override.tokens của môn.
 * Màu chính (primary) giữ tông đậm để chữ trắng trên nút luôn đủ tương phản; preset chỉ đổi nền/nhấn/viền.
 */
export interface PalettePreset { id: string; label: string; swatch: string; tokens: Partial<ThemeTokens> }

export const PALETTES: PalettePreset[] = [
  { id: 'theme', label: 'Theo gói chủ đề', swatch: '#174C2D', tokens: {} },
  { id: 'meadow', label: 'Xanh lá nhạt', swatch: '#B9DCA4', tokens: { surface: '#EEF6E6', card: '#FBFEF7', border: '#D3E5C2' } },
  { id: 'cream', label: 'Kem ấm', swatch: '#EEEBD6', tokens: { surface: '#FBF5E8', card: '#FFFBF3', border: '#E6DFC8' } },
  { id: 'honey', label: 'Vàng mật ong', swatch: '#FFD966', tokens: { accent: '#FFC94D', surface: '#FFF6DD', border: '#F0E2B6' } },
  { id: 'peach', label: 'Cam đào', swatch: '#F6C49A', tokens: { accent: '#F4A261', surface: '#FFF1E6', border: '#F2D9C4' } },
];

const KEYS = ['surface', 'card', 'border', 'accent'] as const;

/** Preset đang khớp với override (so các token preset quản lý). Không khớp -> null (màu tùy chỉnh). */
export function activePalette(tokens: Partial<ThemeTokens> | undefined): string | null {
  const t = tokens ?? {};
  for (const p of PALETTES) {
    if (KEYS.every((k) => (t[k] ?? undefined) === (p.tokens[k] ?? undefined))) return p.id;
  }
  return null;
}

/** Áp preset: thay các token preset quản lý, giữ token khác (primary/secondary/text) admin đã chỉnh. */
export function applyPalette(tokens: Partial<ThemeTokens> | undefined, id: string): Partial<ThemeTokens> {
  const p = PALETTES.find((x) => x.id === id);
  const next: Partial<ThemeTokens> = { ...tokens };
  for (const k of KEYS) delete next[k];
  return p ? { ...next, ...p.tokens } : next;
}
