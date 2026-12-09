import { describe, expect, it } from 'vitest';
import { resolveTheme } from './resolveTheme';
import { DEFAULT_THEME, IC3_SPARK_CINEMATIC, pickAsset, THEME_PACKS, WAREHOUSE_CINEMATIC_V3 } from './themePacks';
import { ALLOWED_ASSETS, validateThemeConfig } from './validate';

const base = { subjectId: 's1', version: 1, publishedAt: null };

describe('resolveTheme', () => {
  it('fallback về default khi môn chưa có cấu hình', () => {
    const t = resolveTheme(null, THEME_PACKS);
    expect(t.id).toBe(DEFAULT_THEME.id);
    expect(t.source).toBe('default');
  });

  it('fallback về default khi themeId không tồn tại', () => {
    const t = resolveTheme({ ...base, themeId: 'khong-co' }, THEME_PACKS);
    expect(t.id).toBe('default');
  });

  it('áp dụng theme pack', () => {
    const t = resolveTheme({ ...base, themeId: WAREHOUSE_CINEMATIC_V3.id }, THEME_PACKS);
    expect(t.tokens.primary).toBe('#174C2D');
    expect(t.assets.lessons.inbound).toBe('assets/icons/lessons/inbound.png');
    expect(t.source).toBe('theme');
  });

  it('subject override thắng theme', () => {
    const t = resolveTheme(
      { ...base, themeId: WAREHOUSE_CINEMATIC_V3.id, override: { tokens: { primary: '#000000' }, assets: { background: 'assets/backgrounds/warehouse.webp' } } },
      THEME_PACKS,
    );
    expect(t.tokens.primary).toBe('#000000');
    expect(t.tokens.accent).toBe('#FFC94D');
    expect(t.assets.background).toBe('assets/backgrounds/warehouse.webp');
    expect(t.source).toBe('subject-override');
  });
});

describe('validateThemeConfig', () => {
  it('nhận cấu hình hợp lệ', () => {
    const r = validateThemeConfig({ ...base, themeId: WAREHOUSE_CINEMATIC_V3.id, override: { tokens: { accent: '#FFAA00' } } }, THEME_PACKS);
    expect(r.ok).toBe(true);
  });

  it('chặn asset ngoài manifest, màu sai, trường lạ', () => {
    const r = validateThemeConfig(
      {
        ...base,
        themeId: WAREHOUSE_CINEMATIC_V3.id,
        override: { tokens: { primary: 'red;background:url(x)' }, assets: { background: 'https://evil/x.png' }, html: '<script>' },
      },
      THEME_PACKS,
    );
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors.length).toBe(3);
  });

  it('chặn theme không tồn tại', () => {
    expect(validateThemeConfig({ ...base, themeId: 'x' }, THEME_PACKS).ok).toBe(false);
  });
});

describe('IC3 Spark Cinematic', () => {
  it('đăng ký trong registry với key ic3-spark-cinematic', () => {
    expect(THEME_PACKS.some((p) => p.id === 'ic3-spark-cinematic')).toBe(true);
  });

  it('áp dụng theme khi môn được gán; Warehouse không bị ảnh hưởng', () => {
    const ic3 = resolveTheme({ ...base, themeId: IC3_SPARK_CINEMATIC.id }, THEME_PACKS);
    expect(ic3.assets.bannerRight).toBe('ic3-spark/assets/banners/ic3-header.webp');
    expect(ic3.assets.lessons['spreadsheets']).toBe('ic3-spark/assets/icons/lessons/spreadsheets.png');
    expect(ic3.assets.lessons.inbound).toBeUndefined();
    const wh = resolveTheme({ ...base, themeId: WAREHOUSE_CINEMATIC_V3.id }, THEME_PACKS);
    expect(wh.assets.bannerRight).toBe('assets/banners/warehouse-header.webp');
    expect(wh.assets.lessons['spreadsheets']).toBeUndefined();
  });

  it('icon bài học theo metadata, key lạ dùng icon chung', () => {
    const t = resolveTheme({ ...base, themeId: IC3_SPARK_CINEMATIC.id }, THEME_PACKS);
    expect(pickAsset(t.assets.lessons, 'file-management') ?? t.assets.lessonFallback).toBe('ic3-spark/assets/icons/stats/book.png');
    expect(pickAsset(t.assets.lessons, 'constructor')).toBeUndefined();
  });

  it('override asset IC3 hợp lệ qua validation', () => {
    const r = validateThemeConfig({ ...base, themeId: IC3_SPARK_CINEMATIC.id, override: { assets: { sidebarMascot: 'ic3-spark/assets/mascots/cat-laptop.png' } } }, THEME_PACKS);
    expect(r.ok).toBe(true);
  });
});

describe('asset của mọi theme pack có trong manifest (không 404)', () => {
  for (const p of THEME_PACKS) {
    it(p.id, () => {
      const { lessons, games, badges, stats, rankAvatars, ...rest } = p.assets;
      const all = [
        ...Object.values(rest), ...Object.values(lessons), ...Object.values(games), ...Object.values(badges), ...Object.values(stats), ...(rankAvatars ?? []),
      ].filter((v): v is string => typeof v === 'string');
      expect(all.filter((a) => !ALLOWED_ASSETS.includes(a))).toEqual([]);
    });
  }
});
