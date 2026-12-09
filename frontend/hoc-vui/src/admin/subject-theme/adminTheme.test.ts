import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../api/types';
import { createMockClient } from '../../api/mock';
import { applyUiFeatures, UI_FEATURES } from '../../theme/features';
import { activePalette, applyPalette } from '../../theme/palettes';
import { effectiveUiFlags, resolveTheme } from '../../theme/resolveTheme';
import { subjectIconPath } from '../../theme/subjectIcons';
import { LOGISTICS_CINEMATIC_PACKS, registerThemePacks, THEME_PACKS } from '../../theme/themePacks';
import type { SubjectThemeConfig } from '../../theme/types';
import { ALLOWED_ASSETS, validateThemeConfig } from '../../theme/validate';
import { configKey, previewOf, statusOf } from './useSubjectThemeEditor';

const store = new Map<string, string>();
vi.stubGlobal('localStorage', {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, v),
  removeItem: (k: string) => void store.delete(k),
});
const api = () => createMockClient({ delayMs: 0 });
const code = async (p: Promise<unknown>) => p.then(() => 'ok', (e) => (e instanceof ApiError ? `${e.status}:${e.code}` : `other:${e}`));
const WH = 'sub_wh', IC3 = 'sub_ic3s_1', MATH = 'sub_math';
const cfg = (subjectId: string, extra: Partial<SubjectThemeConfig> = {}): SubjectThemeConfig => ({ subjectId, themeId: 'modern-warehouse', override: {}, version: 0, publishedAt: null, ...extra });

beforeEach(() => store.clear());

describe('gói Admin cinematic', () => {
  it('mọi asset dùng trong 4 gói Logistics + icon có trong allowlist (manifest)', () => {
    for (const p of LOGISTICS_CINEMATIC_PACKS) {
      for (const v of [p.thumbnail, p.assets.background, p.assets.bannerRight, p.assets.sidebarMascot]) expect(ALLOWED_ASSETS).toContain(v);
    }
    for (const f of UI_FEATURES) expect(ALLOWED_ASSETS).toContain(f.icon);
    for (const k of ['computer', 'warehouse', 'english', 'math', 'science', 'geography', 'literature', 'other']) expect(ALLOWED_ASSETS).toContain(subjectIconPath(k));
    expect(ALLOWED_ASSETS).toContain('admin-cinematic/assets/banners/admin-header.webp');
  });
  it('đăng ký theme theo key ổn định, idempotent, không ghi đè', () => {
    const again = registerThemePacks(THEME_PACKS, [...LOGISTICS_CINEMATIC_PACKS, { ...LOGISTICS_CINEMATIC_PACKS[0], name: 'đè' }]);
    expect(again).toHaveLength(THEME_PACKS.length);
    expect(again.find((p) => p.id === 'modern-warehouse')!.name).toBe('Kho vận hiện đại');
  });
  it('icon môn theo khoá, khoá lạ -> other', () => {
    expect(subjectIconPath('constructor')).toContain('other.png');
    expect(subjectIconPath(undefined)).toContain('other.png');
  });
});

describe('theme engine: base < theme < override, công tắc tuỳ chỉnh, feature flag', () => {
  it('override môn thắng theme, mật độ theo gói nếu không ghi đè', () => {
    const t = resolveTheme(cfg(WH, { override: { tokens: { accent: '#F4A261' } } }), THEME_PACKS);
    expect(t.tokens.accent).toBe('#F4A261');
    expect(t.assets.background).toBe('admin-cinematic/assets/backgrounds/modern-warehouse.webp');
    expect(t.density).toBe('comfortable');
    expect(resolveTheme(cfg(WH, { density: 'compact' }), THEME_PACKS).density).toBe('compact');
  });
  it('tắt tuỳ chỉnh -> giao diện chuẩn, cấu hình vẫn giữ', () => {
    const c = cfg(WH, { customEnabled: false, override: { tokens: { accent: '#F4A261' } } });
    expect(resolveTheme(c, THEME_PACKS).id).toBe('default');
    expect(c.override?.tokens?.accent).toBe('#F4A261');
    expect(effectiveUiFlags(c, THEME_PACKS)).toEqual({});
  });
  it('feature flag chỉ tắt, không bật module chưa có', () => {
    const sub = { id: 's', slug: 's', name: 'S', tagline: '', features: { lessons: true, leaderboard: true, pointExchange: true, missions: true, badges: true, activity: true, shop: false } };
    const r = applyUiFeatures(sub, { shop: true, leaderboard: false });
    expect(r.features.shop).toBe(false);
    expect(r.features.leaderboard).toBe(false);
    expect(r.features.pointExchange).toBe(true);
    const withMods = applyUiFeatures({ ...sub, modules: [{ key: 'training', label: 'Training', href: '/t' }, { key: 'x', label: 'X', href: '/x' }] }, { trainingTesting: false });
    expect(withMods.modules?.map((m) => m.key)).toEqual(['x']);
  });
  it('bảng màu nhanh giữ token khác', () => {
    const t = applyPalette({ primary: '#000000' }, 'peach');
    expect(t.primary).toBe('#000000');
    expect(activePalette(t)).toBe('peach');
    expect(activePalette(applyPalette(t, 'theme'))).toBe('theme');
  });
});

describe('validate cấu hình UI', () => {
  it('nhận cấu hình đầy đủ hợp lệ', () => {
    const r = validateThemeConfig(cfg(WH, { customEnabled: true, density: 'balanced', subjectIcon: 'warehouse', features: { shop: false }, override: { assets: { sidebarMascot: 'admin-cinematic/assets/mascots/cat-forklift.png' } } }), THEME_PACKS);
    expect(r.ok).toBe(true);
  });
  it('từ chối loại ảnh sai vị trí, feature lạ, mật độ lạ, icon lạ, trường lạ, URL ngoài', () => {
    const bad = [
      cfg(WH, { override: { assets: { background: 'admin-cinematic/assets/mascots/cat-clipboard.png' } } }),
      cfg(WH, { override: { assets: { background: 'https://evil.example/x.webp' } } }),
      cfg(WH, { override: { assets: { background: '../../etc/passwd' } } }),
      cfg(WH, { features: { hack: true } as never }),
      cfg(WH, { features: { shop: 'yes' } as never }),
      cfg(WH, { density: 'tiny' as never }),
      cfg(WH, { subjectIcon: '<img onerror=x>' }),
      { ...cfg(WH), script: 'alert(1)' },
    ];
    for (const b of bad) expect(validateThemeConfig(b, THEME_PACKS).ok).toBe(false);
  });
});

describe('mock API Admin: nháp / xuất bản / xung đột / rollback / nhân bản', () => {
  it('bản nháp không ảnh hưởng học sinh; xuất bản chỉ đúng môn', async () => {
    const a = api();
    const before = await a.getPublishedTheme(WH);
    const d = await a.saveThemeDraft(cfg(WH, { themeId: 'supply-chain' }), null);
    expect(d.revision).toBe(1);
    expect(await a.getPublishedTheme(WH)).toEqual(before);
    expect(statusOf(await a.getAdminThemeState(WH))).toBe('draft');

    const icBefore = await a.getPublishedTheme(IC3);
    const v = await a.publishTheme(cfg(WH, { themeId: 'supply-chain' }), before?.version ?? 0);
    expect(v.version).toBe((before?.version ?? 0) + 1);
    expect((await a.getPublishedTheme(WH))?.themeId).toBe('supply-chain');
    expect(await a.getPublishedTheme(IC3)).toEqual(icBefore);
    expect((await a.getAdminThemeState(WH)).draft).toBeNull();
  });
  it('xung đột phiên bản và bản nháp trả 409', async () => {
    const a = api();
    const cur = (await a.getPublishedTheme(WH))?.version ?? 0;
    await a.publishTheme(cfg(WH), cur);
    expect(await code(a.publishTheme(cfg(WH, { themeId: 'smart-warehouse' }), cur))).toBe('409:version_conflict');
    await a.saveThemeDraft(cfg(WH), null);
    expect(await code(a.saveThemeDraft(cfg(WH), null))).toBe('409:draft_conflict');
    expect(await code(a.saveThemeDraft(cfg(WH, { themeId: 'khong-co' }), 1))).toBe('422:invalid_config');
  });
  it('rollback tạo phiên bản mới, giữ lịch sử', async () => {
    const a = api();
    const v1 = (await a.getPublishedTheme(WH))!;
    const v2 = await a.publishTheme(cfg(WH, { themeId: 'smart-warehouse' }), v1.version);
    const v3 = await a.rollbackTheme(WH, v1.version, v2.version);
    expect(v3.version).toBe(v2.version + 1);
    expect(v3.themeId).toBe(v1.themeId);
    expect(v3.note).toContain(`v${v1.version}`);
    expect((await a.listThemeVersions(WH)).map((v) => v.version)).toEqual([v3.version, v2.version, v1.version]);
    expect(await code(a.rollbackTheme(WH, v1.version, v2.version))).toBe('409:version_conflict');
  });
  it('nhân bản chỉ ghi bản nháp môn đích, giữ icon môn đích', async () => {
    const a = api();
    await a.saveThemeDraft(cfg(WH, { themeId: 'inventory-analytics', density: 'compact', subjectIcon: 'warehouse' }), null);
    const pubMath = await a.getPublishedTheme(MATH);
    const r = await a.cloneThemeConfig(WH, [MATH, WH]);
    expect(r.cloned).toEqual([MATH]);
    const st = await a.getAdminThemeState(MATH);
    expect(st.draft?.config.themeId).toBe('inventory-analytics');
    expect(st.draft?.config.density).toBe('compact');
    expect(st.draft?.config.subjectIcon).toBeUndefined();
    expect(await a.getPublishedTheme(MATH)).toEqual(pubMath);
  });
  it('môn chưa cấu hình dùng mặc định; tắt Cửa hàng bằng flag -> backend chặn', async () => {
    const a = api();
    expect(statusOf(await a.getAdminThemeState(MATH))).toBe('default');
    expect(resolveTheme(await a.getPublishedTheme(MATH), THEME_PACKS).id).toBe('default');
    const cur = (await a.getPublishedTheme(IC3))!;
    expect(await code(a.getShopCatalog(IC3))).toBe('ok');
    await a.publishTheme({ ...cur, features: { shop: false } }, cur.version);
    expect(await code(a.getShopCatalog(IC3))).toBe('403:shop_disabled');
    expect(await code(a.redeem(IC3, { kind: 'item', id: 'g_puzzle', expectedPriceCoins: 1 }, 'k1'))).toBe('403:shop_disabled');
    // Tắt tuỳ chỉnh -> flag không còn hiệu lực, Cửa hàng mở lại theo môn
    const now = (await a.getPublishedTheme(IC3))!;
    await a.publishTheme({ ...now, customEnabled: false }, now.version);
    expect(await code(a.getShopCatalog(IC3))).toBe('ok');
  });
  it('preview dùng cùng logic với học sinh', () => {
    const sub = { id: WH, slug: 'x', name: 'Kho', tagline: '', features: { lessons: true, leaderboard: true, pointExchange: true, missions: true, badges: true, activity: true, shop: true } };
    const p = previewOf(sub, cfg(WH, { features: { leaderboard: false } }));
    expect(p.subject.features.leaderboard).toBe(false);
    expect(p.theme.id).toBe('modern-warehouse');
    expect(configKey(cfg(WH, { override: { tokens: {} } }))).toBe(configKey(cfg(WH)));
  });
});

describe('độ phủ ảnh nền', () => {
  it('mặc định 30%, override môn thắng, kẹp 0–90, validate từ chối giá trị lạ', async () => {
    const { DEFAULT_VEIL, themeToCssVars } = await import('../../theme/resolveTheme');
    expect(resolveTheme(cfg(WH), THEME_PACKS).backgroundVeil).toBe(DEFAULT_VEIL);
    const t = resolveTheme(cfg(WH, { backgroundVeil: 0 }), THEME_PACKS);
    expect(t.backgroundVeil).toBe(0);
    expect((themeToCssVars(t, (p) => p) as Record<string, string>)['--bg-veil']).toBe('0%');
    expect(validateThemeConfig(cfg(WH, { backgroundVeil: 40 }), THEME_PACKS).ok).toBe(true);
    for (const v of [-1, 95, 12.5, '20' as never]) expect(validateThemeConfig(cfg(WH, { backgroundVeil: v }), THEME_PACKS).ok).toBe(false);
  });
});
