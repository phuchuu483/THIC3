import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createMockClient } from '../api/mock';
import { ApiError, type Lesson, type ProgramModuleKey, type Subject } from '../api/types';
import { DEFAULT_THEME } from '../theme/themePacks';
import { ALLOWED_ASSETS } from '../theme/validate';
import { buildProgramOverview, nextLesson, subjectStatus } from './overview';
import { DEFAULT_PROGRAM_THEME, LOGISTICS_COURSE_CINEMATIC, PROGRAM_THEME_PACKS } from './programThemes';
import { applyProgramTheme, arrangeSubjects, moduleState, programPercent, resolveProgramTheme, subjectArt } from './resolveProgramTheme';
import { PROGRAM_TABS, tabBySlug, tabPath } from './tabs';
import type { ProgramThemeConfig } from './types';
import { validateProgramThemeConfig } from './validateProgramTheme';

const store = new Map<string, string>();
vi.stubGlobal('localStorage', {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, v),
  removeItem: (k: string) => void store.delete(k),
});
beforeEach(() => store.clear());
const api = () => createMockClient({ delayMs: 0 });
const code = async (p: Promise<unknown>) => p.then(() => 'ok', (e) => (e instanceof ApiError ? `${e.status}:${e.code}` : `other:${e}`));

const ALL: Record<ProgramModuleKey, boolean> = { subjects: true, roadmap: true, practice: false, assessment: true, resources: false, achievements: true, missions: true, certificate: true };
const PROGRAM = { id: 'p1', slug: 'p1', name: 'Ngành thử' };
const sub = (id: string, extra: Partial<Subject> = {}): Subject => ({ id, slug: id, name: `Môn ${id}`, tagline: '', features: { lessons: true, leaderboard: false, pointExchange: false, missions: false, badges: false, activity: false, shop: false }, ...extra });
const lessons = (sid: string, statuses: Lesson['status'][]): Lesson[] =>
  statuses.map((status, i) => ({ id: `${sid}_${i}`, order: i + 1, title: `Bài ${i + 1}`, iconKey: 'x', questionCount: 10, status, progress: status === 'done' ? 100 : status === 'in_progress' ? 50 : 0, href: `/bai-hoc/${sid}_${i}` }));
const cfg = (extra: Partial<ProgramThemeConfig> = {}): ProgramThemeConfig => ({ programId: 'prog_logistics', themeId: LOGISTICS_COURSE_CINEMATIC.id, override: {}, version: 0, publishedAt: null, ...extra });

describe('gói Logistics Course + allowlist', () => {
  it('mọi ảnh của theme ngành có trong manifest (asset-sizes.json)', () => {
    const a = LOGISTICS_COURSE_CINEMATIC.assets;
    const paths = [a.hero, a.background, a.sidebarMascot, a.programIcon, a.certificateArt, a.certificateMascot, a.defaultCover,
      ...Object.values(a.subjects).flatMap((s) => [s.cover, s.icon]), ...Object.values(a.stats), ...Object.values(a.badges), LOGISTICS_COURSE_CINEMATIC.thumbnail];
    for (const p of paths) expect(ALLOWED_ASSETS).toContain(p);
  });
  it('cover và icon môn cùng stem với assetKey (theme.example.json)', () => {
    for (const [k, s] of Object.entries(LOGISTICS_COURSE_CINEMATIC.assets.subjects)) {
      expect(s.cover).toBe(`logistics-course/assets/covers/${k}.webp`);
      expect(s.icon).toBe(`logistics-course/assets/icons/subjects/${k}.png`);
    }
  });
});

describe('resolveProgramTheme – fallback override ngành > theme ngành > mặc định', () => {
  it('chưa cấu hình / themeId không tồn tại -> mặc định, không đổi theme môn', () => {
    const t = resolveProgramTheme(null, PROGRAM_THEME_PACKS);
    expect(t.source).toBe('default');
    expect(resolveProgramTheme(cfg({ themeId: 'khong-co' }), PROGRAM_THEME_PACKS).source).toBe('default');
    const base = { ...DEFAULT_THEME, source: 'default' as const };
    expect(applyProgramTheme(base, t)).toBe(base);
  });
  it('theme ngành áp màu, nền, mascot cho Base Layout', () => {
    const t = resolveProgramTheme(cfg(), PROGRAM_THEME_PACKS);
    expect(t.source).toBe('theme');
    const r = applyProgramTheme({ ...DEFAULT_THEME, source: 'default' }, t);
    expect(r.tokens.primary).toBe('#174C2D');
    expect(r.assets.background).toBe('logistics-course/assets/backgrounds/warehouse-clean.webp');
    expect(r.assets.sidebarMascot).toBe('logistics-course/assets/mascots/cat-headphones.png');
    expect(r.tokens.surface).toBe(DEFAULT_THEME.tokens.surface);
  });
  it('override ngành thắng theme', () => {
    const t = resolveProgramTheme(cfg({ override: { tokens: { primary: '#000000' }, assets: { hero: 'logistics-course/assets/backgrounds/port.webp' } } }), PROGRAM_THEME_PACKS);
    expect(t.source).toBe('program-override');
    expect(t.tokens.primary).toBe('#000000');
    expect(t.assets.hero).toBe('logistics-course/assets/backgrounds/port.webp');
  });
  it('module: Admin tắt -> off, backend chưa hỗ trợ -> unsupported', () => {
    const t = resolveProgramTheme(cfg({ modules: { missions: false } }), PROGRAM_THEME_PACKS);
    expect(moduleState({ modules: ALL }, t, 'missions')).toBe('off');
    expect(moduleState({ modules: ALL }, t, 'practice')).toBe('unsupported');
    expect(moduleState({ modules: ALL }, t, 'subjects')).toBe('on');
  });
});

describe('ảnh và thứ tự môn', () => {
  const t = resolveProgramTheme(cfg({ subjects: { b: { assetKey: 'demand-forecasting' }, c: { cover: 'logistics-course/assets/covers/transport-forwarding.webp' }, d: { hidden: true } }, subjectOrder: ['c', 'a'] }), PROGRAM_THEME_PACKS);
  it('ghi đè môn > assetKey ghi đè > assetKey của môn > ảnh mặc định; không theo tên/ID', () => {
    expect(subjectArt(t, { id: 'a', assetKey: 'supply-chain-management' }).cover).toContain('supply-chain-management');
    expect(subjectArt(t, { id: 'b', assetKey: 'supply-chain-management' }).cover).toContain('demand-forecasting');
    expect(subjectArt(t, { id: 'c' }).cover).toContain('transport-forwarding');
    expect(subjectArt(t, { id: 'z' }).cover).toBe(LOGISTICS_COURSE_CINEMATIC.assets.defaultCover);
    expect(subjectArt(resolveProgramTheme(null, PROGRAM_THEME_PACKS), { id: 'z', assetKey: 'warehouse-management' }).cover).toBeUndefined();
  });
  it('sắp theo Admin rồi theo dữ liệu, bỏ môn ẩn', () => {
    const list = ['a', 'b', 'c', 'd', 'e'].map((id, order) => ({ id, order }));
    expect(arrangeSubjects(list, t).map((s) => s.id)).toEqual(['c', 'a', 'b', 'e']);
  });
});

describe('buildProgramOverview – tiến độ theo bài, không theo trung bình %', () => {
  it('không có môn: 0%, không chia cho 0, không có Tiếp tục học', () => {
    const o = buildProgramOverview({ program: PROGRAM, subjects: [], lessonsBySubject: {}, modules: ALL });
    expect(o.subjects).toEqual([]);
    expect(o.progress).toMatchObject({ percent: 0, lessonsTotal: 0, subjectsTotal: 0 });
    expect(o.continue).toBeNull();
    expect(o.stats).toEqual({ subjects: 0, lessons: 0 });
  });
  it('một môn chưa học: 0%, Vào học bài đầu tiên', () => {
    const o = buildProgramOverview({ program: PROGRAM, subjects: [sub('a')], lessonsBySubject: { a: lessons('a', ['not_started', 'not_started']) }, modules: ALL });
    expect(o.subjects).toHaveLength(1);
    expect(o.subjects[0]).toMatchObject({ status: 'not_started', progress: 0 });
    expect(o.continue?.lessonId).toBe('a_0');
  });
  it('nhiều môn: % = tổng bài xong / tổng bài (khác trung bình % môn)', () => {
    const o = buildProgramOverview({
      program: PROGRAM,
      subjects: [sub('a'), sub('b')],
      lessonsBySubject: { a: lessons('a', ['done', 'done']), b: lessons('b', ['done', 'not_started', 'not_started', 'not_started', 'not_started', 'not_started']) },
      modules: ALL,
    });
    expect(o.progress.percent).toBe(38); // 3/8; trung bình % môn sẽ là 58
    expect(o.progress.subjectsCompleted).toBe(1);
    expect(o.subjects.map((s) => s.status)).toEqual(['completed', 'in_progress']);
    expect(o.continue?.subjectId).toBe('b');
    expect(o.achievements?.find((x) => x.id === 'subject-complete')?.earned).toBe(true);
    expect(o.achievements?.find((x) => x.id === 'half-course')?.earned).toBe(false);
    expect(o.achievements?.some((x) => x.id === 'five-tests')).toBe(false); // không có dữ liệu kiểm tra -> không hiện
  });
  it('ưu tiên bài đang học dở; môn bị khoá không tính vào tiến độ', () => {
    const o = buildProgramOverview({
      program: PROGRAM,
      subjects: [sub('a'), sub('b'), { ...sub('c'), access: 'locked' }],
      lessonsBySubject: { a: lessons('a', ['done', 'not_started']), b: lessons('b', ['in_progress']), c: lessons('c', ['not_started', 'not_started']) },
      modules: ALL,
    });
    expect(o.continue?.subjectId).toBe('b');
    expect(o.progress.lessonsTotal).toBe(3);
    expect(o.progress.subjectsTotal).toBe(2);
  });
  it('hoàn thành toàn bộ: 100%, không còn bài tiếp theo', () => {
    const o = buildProgramOverview({ program: PROGRAM, subjects: [sub('a')], lessonsBySubject: { a: lessons('a', ['done']) }, modules: ALL });
    expect(o.progress.percent).toBe(100);
    expect(o.continue).toBeNull();
  });
  it('module tắt phía backend -> không trả dữ liệu', () => {
    const o = buildProgramOverview({ program: PROGRAM, subjects: [], lessonsBySubject: {}, modules: { ...ALL, missions: false, certificate: false, achievements: false }, missions: [], certificate: { status: 'locked', title: 't', description: 'd' } });
    expect(o.missions).toBeNull();
    expect(o.certificate).toBeNull();
    expect(o.achievements).toBeNull();
  });
  it('helper', () => {
    expect(programPercent(0, 0)).toBe(0);
    expect(subjectStatus([])).toBe('not_started');
    expect(nextLesson(lessons('a', ['done', 'in_progress', 'not_started']))?.id).toBe('a_1');
  });
});

describe('validateProgramThemeConfig', () => {
  it('nhận cấu hình hợp lệ', () => {
    const r = validateProgramThemeConfig(cfg({ subjects: { sub_wh: { assetKey: 'warehouse-management', coverPosition: '50% 40%' } }, subjectOrder: ['sub_wh'], modules: { missions: false } }), PROGRAM_THEME_PACKS);
    expect(r.ok).toBe(true);
  });
  it('chặn URL ngoài, HTML/JS, khoá lạ, vị trí CSS tuỳ ý', () => {
    const bad = [
      cfg({ override: { assets: { hero: 'https://evil.example/x.webp' } } }),
      cfg({ override: { assets: { hero: 'logistics-course/assets/mascots/cat-safety.png' } } }), // sai loại ảnh
      cfg({ override: { tokens: { primary: 'red;background:url(x)' } } }),
      cfg({ override: { assets: { heroPosition: 'calc(1px); }' } } }),
      cfg({ subjects: { a: { cover: '<script>' } } }),
      cfg({ subjects: { a: { assetKey: 'khong-co' } } }),
      cfg({ modules: { hack: true } as never }),
      { ...cfg(), html: '<b>x</b>' },
      cfg({ themeId: 'khong-co' }),
      cfg({ subjectOrder: ['a', 'a'] }),
    ];
    for (const b of bad) expect(validateProgramThemeConfig(b, PROGRAM_THEME_PACKS).ok).toBe(false);
  });
});

describe('tab là route thật', () => {
  it('slug ↔ tab', () => {
    expect(tabBySlug(undefined)?.key).toBe('subjects');
    expect(tabBySlug('lo-trinh')?.key).toBe('roadmap');
    expect(tabBySlug('khong-co')).toBeUndefined();
    expect(tabPath('prog_logistics', 'assessment')).toBe('/khoa-hoc/prog_logistics/danh-gia-chung-nhan');
    expect(new Set(PROGRAM_TABS.map((t) => t.slug)).size).toBe(PROGRAM_TABS.length);
  });
});

describe('mock API ngành', () => {
  it('ngành Logistics chỉ có môn đang tồn tại (không seed môn giả), mock chưa có thời gian học', async () => {
    const o = await api().getProgramOverview('prog_logistics');
    expect(o.subjects.map((s) => s.id)).toEqual(['sub_wh']);
    expect(o.subjects[0].assetKey).toBe('warehouse-management');
    expect(o.progress).toMatchObject({ lessonsDone: 1, lessonsTotal: 8, percent: 13, studyMinutes: null });
    expect(o.stats.practices).toBeUndefined();
    expect(o.certificate?.status).toBe('not_available');
  });
  it('IC3 có 3 môn; ngành không tồn tại -> 404', async () => {
    expect((await api().getProgramOverview('prog_ic3')).subjects).toHaveLength(3);
    expect(await code(api().getProgramOverview('nope'))).toBe('404:not_found');
  });
  it('seed theme Logistics; IC3 chưa có theme ngành -> mặc định', async () => {
    expect((await api().getPublishedProgramTheme('prog_logistics'))?.themeId).toBe('logistics-course-cinematic');
    expect(await api().getPublishedProgramTheme('prog_ic3')).toBeNull();
  });
  it('bản nháp không ảnh hưởng học sinh; xuất bản chỉ đổi đúng ngành, không đổi theme môn', async () => {
    const a = api();
    const subjBefore = await a.getPublishedTheme('sub_wh');
    const d = await a.saveProgramThemeDraft(cfg({ override: { tokens: { primary: '#112233' } } }), null);
    expect((await a.getPublishedProgramTheme('prog_logistics'))?.override?.tokens?.primary).toBeUndefined();
    expect(await code(a.saveProgramThemeDraft(cfg(), null))).toBe('409:draft_conflict');
    const p = await a.publishProgramTheme(d.config, 1);
    expect(p.version).toBe(2);
    expect((await a.getPublishedProgramTheme('prog_logistics'))?.override?.tokens?.primary).toBe('#112233');
    expect((await a.getAdminProgramThemeState('prog_logistics')).draft).toBeNull();
    expect(await a.getPublishedProgramTheme('prog_ic3')).toBeNull();
    expect(await a.getPublishedTheme('sub_wh')).toEqual(subjBefore);
  });
  it('xung đột phiên bản, cấu hình độc hại, rollback tạo phiên bản mới', async () => {
    const a = api();
    expect(await code(a.publishProgramTheme(cfg(), 0))).toBe('409:version_conflict');
    expect(await code(a.publishProgramTheme(cfg({ override: { assets: { hero: 'javascript:alert(1)' } } }), 1))).toBe('422:invalid_config');
    await a.publishProgramTheme(cfg({ themeId: null }), 1);
    const r = await a.rollbackProgramTheme('prog_logistics', 1, 2);
    expect(r).toMatchObject({ version: 3, themeId: 'logistics-course-cinematic', note: 'Khôi phục từ v1' });
    expect((await a.listProgramThemeVersions('prog_logistics')).map((v) => v.version)).toEqual([3, 2, 1]);
  });
  it('dữ liệu mock cũ được nâng cấp không mất cấu hình môn', async () => {
    store.set('hocvui.mock.v2', JSON.stringify({ coins: 99, owned: [], purchases: {}, themes: { sub_wh: [{ subjectId: 'sub_wh', themeId: 'modern-warehouse', version: 4, publishedAt: null }] }, seedVersion: 1 }));
    const a = api();
    expect((await a.getPublishedTheme('sub_wh'))?.version).toBe(4);
    expect((await a.getDashboard('sub_wh')).coins).toBe(99);
    expect((await a.getPublishedProgramTheme('prog_logistics'))?.themeId).toBe('logistics-course-cinematic');
  });
  it('không gọi được API Admin ngành khi ngành không tồn tại', async () => {
    expect(await code(api().getAdminProgramThemeState('nope'))).toBe('404:not_found');
  });
});

it('DEFAULT_PROGRAM_THEME không có ảnh', () => {
  expect(DEFAULT_PROGRAM_THEME.assets.hero).toBeUndefined();
  expect(Object.keys(DEFAULT_PROGRAM_THEME.tokens)).toHaveLength(0);
});

describe('nút học trong trang Khóa học không rời sang trang môn', () => {
  const ref = (id: string, status: Lesson['status']) => ({ id, order: 1, title: id, status, href: `/bai-hoc/${id}` });
  const base = { id: 's', name: 'S', order: 1, lessonsDone: 0, lessonsTotal: 2, progress: 0, access: 'open' as const };
  it('mở bài nên học tiếp, môn đã xong mở bài đầu để ôn, môn không có bài về Lộ trình', async () => {
    const { subjectEntryHref, returnState } = await import('./SubjectCardGrid');
    const fb = tabPath('prog_logistics', 'roadmap');
    expect(subjectEntryHref({ ...base, status: 'in_progress', nextLesson: ref('a2', 'in_progress'), lessons: [ref('a1', 'done'), ref('a2', 'in_progress')] }, fb)).toBe('/bai-hoc/a2');
    expect(subjectEntryHref({ ...base, status: 'completed', nextLesson: null, lessons: [ref('a1', 'done')] }, fb)).toBe('/bai-hoc/a1');
    expect(subjectEntryHref({ ...base, status: 'not_started', lessons: [] }, fb)).toBe(fb);
    expect(fb.startsWith('/khoa-hoc/')).toBe(true);
    expect(returnState('/khoa-hoc/prog_logistics')).toEqual({ from: '/khoa-hoc/prog_logistics' });
    expect(returnState(undefined)).toBeUndefined();
  });
});

describe('sidebar giữ "Khóa học" sáng khi đang học bài', () => {
  it('bài mở từ Khóa học (hoặc không rõ nguồn) -> Khóa học; từ Bài tập -> Bài tập & Kiểm tra', async () => {
    const { lessonNavSection } = await import('../layout/Sidebar');
    expect(lessonNavSection('/lam-bai/att_1', '/khoa-hoc/prog_logistics')).toBe('course');
    expect(lessonNavSection('/bai-hoc/l1', undefined)).toBe('course');
    expect(lessonNavSection('/lam-bai/att_1/ket-qua', '/khoa-hoc/prog_logistics/lo-trinh')).toBe('course');
    expect(lessonNavSection('/lam-bai/att_1', '/bai-tap/prog_logistics')).toBe('assignments');
    expect(lessonNavSection('/khoa-hoc/prog_logistics', undefined)).toBeNull();
    expect(lessonNavSection('/bai-hocx', undefined)).toBeNull();
  });
});
