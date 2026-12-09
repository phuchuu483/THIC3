import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BRAND_LOGO } from '../../theme/assets';
import { createMockClient } from '../../api/mock';
import { ApiError, type Subject } from '../../api/types';
import { resolveTheme } from '../../theme/resolveTheme';
import { THEME_PACKS } from '../../theme/themePacks';
import { ALLOWED_ASSETS } from '../../theme/validate';
import type { ProgramThemeConfig } from '../types';
import { validateProgramThemeConfig } from '../validateProgramTheme';
import { LOGISTICS_HOME_CINEMATIC, PROGRAM_HOME_THEMES } from './homeThemes';
import { homeLessonWindow } from './ProgramHomeView';
import { applyHomeTheme, HOME_WIDGET_KEYS, homeWidgetOn, isHex, resolveProgramHome } from './resolveHome';

const store = new Map<string, string>();
vi.stubGlobal('localStorage', {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, v),
  removeItem: (k: string) => void store.delete(k),
});
beforeEach(() => store.clear());
const api = () => createMockClient({ delayMs: 0 });
const code = async (p: Promise<unknown>) => p.then(() => 'ok', (e) => (e instanceof ApiError ? `${e.status}:${e.code}` : `other:${e}`));
const cfg = (home?: ProgramThemeConfig['home']): ProgramThemeConfig => ({ programId: 'prog_logistics', themeId: 'logistics-course-cinematic', override: {}, ...(home && { home }), version: 0, publishedAt: null });
const subject = (features: Partial<Subject['features']> = {}): Pick<Subject, 'features'> => ({
  features: { lessons: true, leaderboard: true, pointExchange: true, missions: true, badges: true, activity: true, shop: true, ...features },
});
const warehouse = () => resolveTheme({ subjectId: 'sub_wh', themeId: 'warehouse-cinematic-v3', version: 1, publishedAt: null }, THEME_PACKS);

describe('theme logistics-home-cinematic', () => {
  it('mọi ảnh của pack có trong manifest (asset-sizes.json), không dùng reference/', () => {
    const a = LOGISTICS_HOME_CINEMATIC.assets;
    const paths = [a.hero, a.background, a.sidebarMascot, a.pointsDecoration, a.pointsReward, a.shopDecoration, a.logo, a.defaultAvatar, a.emptyState, a.lessonFallback,
      ...(a.rankAvatars ?? []), ...Object.values(a.lessons), ...Object.values(a.stats), ...Object.values(a.badges), ...Object.values(a.games)].filter(Boolean) as string[];
    for (const p of paths) {
      expect(ALLOWED_ASSETS, p).toContain(p);
      // Logo Học vui dùng chung (gói brand) là ngoại lệ duy nhất ngoài thư mục của pack
      expect(p.startsWith('logistics-home/assets/') || p === BRAND_LOGO).toBe(true);
    }
    expect(ALLOWED_ASSETS.some((p) => p.includes('reference/'))).toBe(false);
  });
  it('token theo PROMPT, đủ 8 icon bài học, 5 KPI, 4 huy hiệu, 4 trò chơi', () => {
    expect(LOGISTICS_HOME_CINEMATIC.scope).toBe('program-home');
    expect(LOGISTICS_HOME_CINEMATIC.tokens).toMatchObject({ primary: '#174C2D', secondary: '#367C35', card: '#FFFBF3', border: '#E1E5D6', accent: '#FFC94D', text: '#153B2B', surface: '#E4F0ED' });
    for (const v of Object.values(LOGISTICS_HOME_CINEMATIC.tokens)) expect(isHex(v!)).toBe(true);
    expect(Object.keys(LOGISTICS_HOME_CINEMATIC.assets.lessons).sort()).toEqual(['inbound', 'outbound', 'racking', 'safety', 'sku', 'stocktake', 'tracking', 'transport']);
    for (const k of ['coins', 'points', 'exchange', 'streak', 'clock'] as const) expect(LOGISTICS_HOME_CINEMATIC.assets.stats[k]).toBeTruthy();
    expect(Object.keys(LOGISTICS_HOME_CINEMATIC.assets.badges)).toHaveLength(4);
    expect(Object.keys(LOGISTICS_HOME_CINEMATIC.assets.games).sort()).toEqual(['avatar-unlock', 'memory', 'puzzle', 'wheel']);
    expect(new Set(PROGRAM_HOME_THEMES.map((p) => p.id)).size).toBe(PROGRAM_HOME_THEMES.length);
  });
});

describe('resolve + apply', () => {
  it('chưa cấu hình / theme không còn -> mặc định, không đổi theme môn', () => {
    const t = warehouse();
    for (const c of [null, cfg(), cfg({ enabled: true, themeId: 'da-xoa' })]) {
      const h = resolveProgramHome(c);
      expect(h.source).toBe('default');
      expect(applyHomeTheme(t, h)).toBe(t);
    }
    expect(resolveProgramHome(cfg()).enabled).toBe(false);
  });
  it('áp token/nền/mascot; khoá icon thiếu giữ ảnh theme môn (fallback)', () => {
    const t = warehouse();
    const r = applyHomeTheme(t, resolveProgramHome(cfg({ enabled: true, themeId: LOGISTICS_HOME_CINEMATIC.id })));
    expect(r.tokens.surface).toBe('#E4F0ED');
    expect(r.assets.background).toBe('logistics-home/assets/backgrounds/warehouse-clean.webp');
    expect(r.assets.sidebarMascot).toBe('logistics-home/assets/mascots/cat-safety.png');
    expect(r.assets.lessons.inbound).toBe('logistics-home/assets/icons/lessons/inbound.png');
    expect(r.assets.stats.coins).toBe('logistics-home/assets/icons/stats/coins.png');
    // Khoá chỉ theme môn có (vd. trò chơi kho vận) vẫn giữ ảnh của theme môn
    for (const [k, v] of Object.entries(t.assets.games)) if (!(k in LOGISTICS_HOME_CINEMATIC.assets.games)) expect(r.assets.games[k]).toBe(v);
    expect(r.assets.bannerRight).toBe(t.assets.bannerRight); // banner môn không bị đổi
  });
  it('ghi đè ảnh Admin thắng pack', () => {
    const h = resolveProgramHome(cfg({ enabled: true, themeId: LOGISTICS_HOME_CINEMATIC.id, assets: { background: 'logistics-home/assets/backgrounds/logistics-port.webp', heroPosition: '60% 40%' } }));
    expect(h.source).toBe('home-override');
    expect(h.assets.background).toBe('logistics-home/assets/backgrounds/logistics-port.webp');
    expect(h.assets.heroPosition).toBe('60% 40%');
  });
  it('widget: Admin chỉ tắt được; module môn chưa có thì không hiện', () => {
    const h = resolveProgramHome(cfg({ enabled: true, themeId: null, widgets: { leaderboard: false } }));
    expect(HOME_WIDGET_KEYS.filter((k) => h.widgets[k])).not.toContain('leaderboard');
    expect(homeWidgetOn(h, subject(), 'leaderboard')).toBe(false);
    expect(homeWidgetOn(h, subject({ shop: false }), 'shopPreview')).toBe(false);
    expect(homeWidgetOn(h, subject(), 'shopPreview')).toBe(true);
  });
});

describe('validate home', () => {
  it('nhận cấu hình hợp lệ, bỏ giá trị rỗng', () => {
    const r = validateProgramThemeConfig(cfg({ enabled: true, themeId: LOGISTICS_HOME_CINEMATIC.id, assets: { hero: 'logistics-home/assets/banners/logistics-home-hero.webp', sidebarMascot: undefined }, widgets: { badges: false } }), []);
    // themeId ngành (course) không có trong [] -> lỗi riêng; kiểm phần home bằng pack thật
    expect(r.ok).toBe(false);
    const ok = validateProgramThemeConfig(cfg({ enabled: true, themeId: LOGISTICS_HOME_CINEMATIC.id, assets: { hero: 'logistics-home/assets/banners/logistics-home-hero.webp', sidebarMascot: undefined }, widgets: { badges: false } }), [{ id: 'logistics-course-cinematic' } as never]);
    expect(ok.ok).toBe(true);
    if (ok.ok) expect(ok.value.home).toEqual({ enabled: true, themeId: LOGISTICS_HOME_CINEMATIC.id, assets: { hero: 'logistics-home/assets/banners/logistics-home-hero.webp' }, widgets: { badges: false } });
  });
  it('chặn URL ngoài, sai loại ảnh, khoá lạ, widget lạ, vị trí CSS tuỳ ý', () => {
    const packs = [{ id: 'logistics-course-cinematic' } as never];
    const bad: unknown[] = [
      { enabled: true, themeId: null, assets: { hero: 'https://evil.example/x.webp' } },
      { enabled: true, themeId: null, assets: { hero: 'logistics-home/assets/mascots/cat-safety.png' } },
      { enabled: true, themeId: null, assets: { heroPosition: 'right; background:url(x)' } },
      { enabled: true, themeId: null, assets: { script: 'x' } },
      { enabled: true, themeId: null, widgets: { casino: true } },
      { enabled: 'yes', themeId: null },
      { enabled: true, themeId: 'khong-co' },
      { enabled: true, themeId: null, html: '<script>' },
    ];
    for (const h of bad) expect(validateProgramThemeConfig({ ...cfg(), home: h }, packs).ok, JSON.stringify(h)).toBe(false);
  });
});

describe('bài học trên trang chủ', () => {
  const L = (n: number, focus: number) => Array.from({ length: n }, (_, i) => ({ order: i + 1, status: i < focus ? 'done' : i === focus ? 'in_progress' : 'not_started' }));
  it('≤ 8 bài: hiện đủ, theo thứ tự', () => {
    expect(homeLessonWindow(L(3, 1)).items.map((l) => l.order)).toEqual([1, 2, 3]);
    expect(homeLessonWindow([]).items).toEqual([]);
  });
  it('10 bài: cửa sổ 8 bài quanh bài đang học, không thêm/bớt dữ liệu', () => {
    const w = homeLessonWindow(L(10, 8));
    expect(w.items).toHaveLength(8);
    expect(w.total).toBe(10);
    expect(w.items.map((l) => l.order)).toEqual([3, 4, 5, 6, 7, 8, 9, 10]);
    expect(homeLessonWindow(L(10, 0)).items[0].order).toBe(1);
  });
});

describe('mock API: seed + xuất bản Trang chủ ngành', () => {
  it('seed bật Trang chủ ngành Logistics, IC3 không có', async () => {
    const c = await api().getPublishedProgramTheme('prog_logistics');
    expect(c?.home).toEqual({ enabled: true, themeId: 'logistics-home-cinematic' });
    expect(c?.themeId).toBe('logistics-course-cinematic'); // theme trang Khóa học giữ nguyên
    expect(await api().getPublishedProgramTheme('prog_ic3')).toBeNull();
  });
  it('dữ liệu mock cũ (seedVersion 2) được bổ sung home, không ghi đè cấu hình Admin đã có', async () => {
    store.set('hocvui.mock.v2', JSON.stringify({ coins: 5, owned: [], purchases: {}, themes: {}, seedVersion: 2,
      programThemes: { prog_logistics: [{ programId: 'prog_logistics', themeId: null, version: 7, publishedAt: null, home: { enabled: false, themeId: null } }] } }));
    const c = await api().getPublishedProgramTheme('prog_logistics');
    expect(c?.version).toBe(7);
    expect(c?.home).toEqual({ enabled: false, themeId: null });
  });
  it('xuất bản qua API có kiểm tra; ảnh ngoài allowlist bị từ chối', async () => {
    const a = api();
    expect(await code(a.publishProgramTheme(cfg({ enabled: true, themeId: null, assets: { background: 'http://x/y.webp' } }), 1))).toBe('422:invalid_config');
    const p = await a.publishProgramTheme(cfg({ enabled: false, themeId: LOGISTICS_HOME_CINEMATIC.id }), 1);
    expect(p.home).toEqual({ enabled: false, themeId: LOGISTICS_HOME_CINEMATIC.id });
    const r = await a.rollbackProgramTheme('prog_logistics', 1, 2);
    expect(r.home?.enabled).toBe(true);
  });
  it('BXH gắn nhãn đại lượng (xu kiếm được trong tuần), số dư ví tách riêng tổng điểm', async () => {
    const d = await api().getDashboard('sub_wh');
    expect(d.leaderboard.metric).toBe('coins_earned');
    expect(d.coins).not.toBe(d.points);
  });
});
