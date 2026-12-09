import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createMockClient } from '../api/mock';
import { ApiError, type AssignmentItem, type AssignmentsQuery } from '../api/types';
import { PROGRAM_THEME_PACKS } from '../program/programThemes';
import { validateProgramThemeConfig } from '../program/validateProgramTheme';
import { resolveTheme } from '../theme/resolveTheme';
import { THEME_PACKS } from '../theme/themePacks';
import { ALLOWED_ASSETS } from '../theme/validate';
import { ASSIGNMENTS_THEMES, LOGISTICS_ASSIGNMENTS_CINEMATIC } from './assignmentThemes';
import { pageList } from './AssignmentsView';
import { buildAssignmentsSummary, matchesQuery, queryAssignments, sortItems } from './compute';
import {
  applyAssignmentsTheme, assignmentCover, assignmentTopicIcon, parseAssignmentsQuery, passRate, progressOf, resolveAssignmentsTheme,
  sanitizeQuery, validateAssignmentsConfig, writeAssignmentsQuery,
} from './resolveAssignments';

const store = new Map<string, string>();
vi.stubGlobal('localStorage', {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, v),
  removeItem: (k: string) => void store.delete(k),
});
beforeEach(() => store.clear());
const BASE = resolveTheme(null, THEME_PACKS);
const api = () => createMockClient({ delayMs: 0 });
const code = async (p: Promise<unknown>) => p.then(() => 'ok', (e) => (e instanceof ApiError ? `${e.status}:${e.code}` : `other:${e}`));
const Q = (extra: Partial<AssignmentsQuery> = {}): AssignmentsQuery => ({ tab: 'all', sort: 'newest', page: 1, pageSize: 5, ...extra });

let n = 0;
const item = (extra: Partial<AssignmentItem> = {}): AssignmentItem => ({
  id: `i${++n}`, kind: 'exercise', lessonId: `l${n}`, subjectId: 's1', subjectName: 'Môn 1', title: `Bài ${n}`, questionCount: 10,
  durationMinutes: null, status: 'not_started', actions: {}, publishedAt: new Date(Date.UTC(2026, 10, n)).toISOString(), ...extra,
});

describe('gói logistics-assignments-cinematic', () => {
  it('mọi ảnh của pack nằm trong allowlist manifest (đã copy vào public/assignments-cinematic)', () => {
    const a = LOGISTICS_ASSIGNMENTS_CINEMATIC.assets;
    const paths = [a.hero, a.background, a.sidebarMascot, a.encouragement, a.encouragementMascot, a.heroIcon, a.emptyState, a.defaultAvatar, a.defaultCover, a.calendar,
      ...Object.values(a.stats), ...Object.values(a.covers), ...Object.values(a.topics)].filter(Boolean) as string[];
    expect(paths.length).toBeGreaterThan(25);
    for (const p of paths) expect(ALLOWED_ASSETS, p).toContain(p);
    expect(paths.every((p) => p.startsWith('assignments-cinematic/assets/'))).toBe(true);
  });
  it('token theo theme.example.json', () => {
    expect(LOGISTICS_ASSIGNMENTS_CINEMATIC.tokens).toMatchObject({ primary: '#174C2D', secondary: '#367C35', card: '#FFFBF3', accent: '#FFC94D', surface: '#F4F5EC' });
    expect(LOGISTICS_ASSIGNMENTS_CINEMATIC.scope).toBe('program-assignments');
  });
});

describe('resolve / apply theme trang Bài tập', () => {
  it('không cấu hình hoặc themeId không còn -> mặc định (giữ giao diện môn)', () => {
    expect(resolveAssignmentsTheme(null).source).toBe('default');
    expect(resolveAssignmentsTheme({ assignments: { themeId: 'gone' } }).source).toBe('default');
    expect(applyAssignmentsTheme(BASE, resolveAssignmentsTheme(null))).toBe(BASE);
  });
  it('pack + ghi đè Admin; module mặc định bật', () => {
    const at = resolveAssignmentsTheme({ assignments: { themeId: LOGISTICS_ASSIGNMENTS_CINEMATIC.id, tokens: { primary: '#000000' }, modules: { history: false } } });
    expect(at.source).toBe('assignments-override');
    expect(at.tokens.primary).toBe('#000000');
    expect(at.tokens.secondary).toBe('#367C35');
    expect(at.modules.history).toBe(false);
    expect(at.modules.exercises).toBe(true);
    const applied = applyAssignmentsTheme(BASE, at);
    expect(applied.tokens.primary).toBe('#000000');
    expect(applied.assets.sidebarMascot).toBe(LOGISTICS_ASSIGNMENTS_CINEMATIC.assets.sidebarMascot);
    expect(applied.assets.background).toBe(LOGISTICS_ASSIGNMENTS_CINEMATIC.assets.background);
  });
  it('ảnh bìa theo coverKey, khoá lạ -> bìa mặc định; icon chủ đề theo topicKey, khoá lạ -> undefined', () => {
    const at = resolveAssignmentsTheme({ assignments: { themeId: LOGISTICS_ASSIGNMENTS_CINEMATIC.id } });
    expect(assignmentCover(at, { coverKey: 'transport-forwarding' })).toContain('covers/transport-forwarding.webp');
    expect(assignmentCover(at, { coverKey: 'khong-co' })).toBe(LOGISTICS_ASSIGNMENTS_CINEMATIC.assets.defaultCover);
    expect(assignmentCover(at, { coverKey: 'warehouse-management', topicKey: 'transport' })).toContain('covers/transport-forwarding.webp');
    expect(assignmentCover(at, { coverKey: 'warehouse-management', topicKey: 'la' })).toContain('covers/warehouse-management.webp');
    expect(assignmentTopicIcon(at, { topicKey: 'sku' })).toContain('icons/topics/sku.png');
    expect(assignmentTopicIcon(at, { topicKey: 'spreadsheets' })).toBeUndefined();
    const ov = resolveAssignmentsTheme({ assignments: { themeId: LOGISTICS_ASSIGNMENTS_CINEMATIC.id, covers: { 'warehouse-management': 'assignments-cinematic/assets/covers/sku-management.webp' } } });
    expect(assignmentCover(ov, { coverKey: 'warehouse-management' })).toContain('sku-management');
  });
});

describe('validate cấu hình assignments', () => {
  it('nhận cấu hình hợp lệ và gộp vào cấu hình ngành', () => {
    const r = validateProgramThemeConfig({ programId: 'prog_logistics', themeId: null, version: 0, publishedAt: null,
      assignments: { themeId: LOGISTICS_ASSIGNMENTS_CINEMATIC.id, assets: { heroPosition: '60% 40%', sidebarMascot: 'assignments-cinematic/assets/mascots/cat-sitting.png' }, modules: { mockExam: false } } }, PROGRAM_THEME_PACKS);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.value.assignments).toMatchObject({ themeId: LOGISTICS_ASSIGNMENTS_CINEMATIC.id, modules: { mockExam: false } });
  });
  it('từ chối ảnh sai loại / ngoài allowlist, module lạ, màu sai, trường lạ, theme lạ', () => {
    const bad = (a: unknown) => validateAssignmentsConfig(a, ASSIGNMENTS_THEMES).errors.length;
    expect(bad({ themeId: null, assets: { hero: 'assignments-cinematic/assets/mascots/cat-radio.png' } })).toBeGreaterThan(0);
    expect(bad({ themeId: null, assets: { hero: 'https://evil.example/x.webp' } })).toBeGreaterThan(0);
    expect(bad({ themeId: null, assets: { heroPosition: '50%;color:red' } })).toBeGreaterThan(0);
    expect(bad({ themeId: null, modules: { deadlines: true } })).toBeGreaterThan(0);
    expect(bad({ themeId: null, tokens: { primary: 'red' } })).toBeGreaterThan(0);
    expect(bad({ themeId: null, html: '<b>' })).toBeGreaterThan(0);
    expect(bad({ themeId: 'nope' })).toBeGreaterThan(0);
    expect(bad({ themeId: null, covers: { 'warehouse-management': 'assignments-cinematic/assets/icons/topics/sku.png' } })).toBeGreaterThan(0);
  });
});

describe('query string', () => {
  it('đọc/ghi + giá trị lạ -> mặc định; giữ tham số khác', () => {
    const q = parseAssignmentsQuery(new URLSearchParams('tab=kiem-tra&mon=sub_wh&trang-thai=dang-lam&sap-xep=han-gan-nhat&q=%20kho%20&trang=3&utm=x'));
    expect(q).toMatchObject({ tab: 'test', subjectId: 'sub_wh', status: 'in_progress', sort: 'due', q: 'kho', page: 3 });
    expect(parseAssignmentsQuery(new URLSearchParams('tab=hack&trang=-4&mon=<x>'))).toMatchObject({ tab: 'all', page: 1, subjectId: null });
    const w = writeAssignmentsQuery(new URLSearchParams('utm=x&trang=3'), { tab: 'completed' });
    expect(w.get('tab')).toBe('da-hoan-thanh');
    expect(w.get('utm')).toBe('x');
    expect(w.has('trang')).toBe(false); // đổi bộ lọc -> về trang 1
    expect(writeAssignmentsQuery(new URLSearchParams('tab=bai-tap'), { page: 2 }).toString()).toBe('tab=bai-tap&trang=2');
    expect(writeAssignmentsQuery(new URLSearchParams('tab=bai-tap'), { tab: 'all' }).has('tab')).toBe(false);
  });
  it('sanitize: không có hạn nộp -> bỏ tab/trạng thái Quá hạn và sắp xếp theo hạn; môn ngoài ngành -> bỏ', () => {
    const fix = sanitizeQuery(Q({ tab: 'overdue', status: 'overdue', sort: 'due', subjectId: 'x' }), { deadlines: false, exercises: true, tests: true, subjects: [{ id: 'a' }] });
    expect(fix).toEqual({ tab: 'all', status: null, sort: 'newest', subjectId: null });
    expect(sanitizeQuery(Q({ tab: 'test' }), { deadlines: true, exercises: true, tests: false })).toEqual({ tab: 'all' });
    expect(sanitizeQuery(Q(), { deadlines: false, exercises: true, tests: true })).toBeNull();
  });
});

describe('logic server: lọc / sắp xếp / phân trang', () => {
  const items = [
    item({ kind: 'exercise', status: 'completed', title: 'Nhập kho' }),
    item({ kind: 'test', status: 'not_started', title: 'Quy trình vận chuyển', dueAt: '2026-12-10T16:59:00Z' }),
    item({ kind: 'test', status: 'in_progress', title: 'Kiểm kê', subjectId: 's2', subjectName: 'Môn 2', dueAt: '2026-12-09T16:59:00Z' }),
    item({ kind: 'exercise', status: 'overdue', title: 'Đóng gói', dueAt: '2026-12-01T00:00:00Z' }),
  ];
  it('tab + trạng thái + môn + tìm kiếm không dấu', () => {
    expect(items.filter((x) => matchesQuery(x, Q({ tab: 'test' }))).length).toBe(2);
    expect(items.filter((x) => matchesQuery(x, Q({ tab: 'todo' }))).map((x) => x.title)).toEqual(['Quy trình vận chuyển', 'Kiểm kê']);
    expect(items.filter((x) => matchesQuery(x, Q({ tab: 'test', status: 'in_progress' }))).length).toBe(1);
    expect(items.filter((x) => matchesQuery(x, Q({ subjectId: 's2' }))).length).toBe(1);
    expect(items.filter((x) => matchesQuery(x, Q({ q: 'nhap KHO' }))).length).toBe(1);
    expect(items.filter((x) => matchesQuery(x, Q({ q: 'dong goi' }))).length).toBe(1);
  });
  it('hạn gần nhất tăng dần, mục không hạn xếp cuối; mới nhất theo publishedAt', () => {
    expect(sortItems(items, 'due').map((x) => x.title)).toEqual(['Đóng gói', 'Kiểm kê', 'Quy trình vận chuyển', 'Nhập kho']);
    expect(sortItems(items, 'newest')[0].title).toBe('Đóng gói');
  });
  it('phân trang: total theo bộ lọc, trang vượt quá -> trang cuối', () => {
    const many = Array.from({ length: 12 }, () => item());
    const p = queryAssignments(many, Q({ page: 3 }));
    expect(p).toMatchObject({ total: 12, page: 3, pageSize: 5 });
    expect(p.items.length).toBe(2);
    expect(queryAssignments(many, Q({ page: 99 })).page).toBe(3);
    expect(queryAssignments(many, Q({ tab: 'test' }))).toMatchObject({ total: 0, page: 1, items: [] });
  });
  it('danh sách số trang có dấu …', () => {
    expect(pageList(1, 8)).toEqual([1, 2, 3, 4, '…', 8]);
    expect(pageList(5, 10)).toEqual([1, '…', 4, 5, 6, '…', 10]);
    expect(pageList(2, 3)).toEqual([1, 2, 3]);
  });
});

describe('KPI (định nghĩa số liệu)', () => {
  const now = Date.parse('2026-12-08T10:00:00Z');
  const caps = { deadlines: true, resume: true, coinsLedger: true };
  const base = { programId: 'p', subjectId: null, subjects: [], capabilities: caps, links: {}, coinsEarned: 30, recent: [], now };
  it('hoàn thành đếm MỤC duy nhất; tỷ lệ đạt = đạt / có kết quả đánh giá (bỏ passed=null)', () => {
    const s = buildAssignmentsSummary({ ...base, items: [
      item({ kind: 'exercise', status: 'completed', result: { score: 9, maxScore: 10, passed: null, at: '' } }),
      item({ kind: 'test', status: 'completed', result: { score: 18, maxScore: 20, passed: true, at: '' } }),
      item({ kind: 'test', status: 'completed', result: { score: 8, maxScore: 20, passed: false, at: '' } }),
      item({ kind: 'test', status: 'not_started' }),
    ] });
    expect(s).toMatchObject({ exercises: 1, tests: 3, completed: { exercises: 1, tests: 2 }, pass: { passed: 1, graded: 2 }, coinsEarned: 30 });
    expect(passRate(s.pass)).toBe(50);
    expect(progressOf(s)).toEqual({ done: 3, total: 4, percent: 75 });
    expect(progressOf(s, { exercises: true, tests: false })).toEqual({ done: 1, total: 1, percent: 100 });
  });
  it('không có mẫu số -> null (UI "—"); không ledger -> xu null', () => {
    const s = buildAssignmentsSummary({ ...base, capabilities: { ...caps, coinsLedger: false }, items: [] });
    expect(passRate(s.pass)).toBeNull();
    expect(progressOf(s).percent).toBeNull();
    expect(s.coinsEarned).toBeNull();
  });
  it('sắp đến hạn: chỉ khi có cơ chế deadline, bỏ mục đã xong / đã qua hạn, tăng dần, tối đa 3', () => {
    const items = [
      item({ dueAt: '2026-12-12T00:00:00Z' }), item({ dueAt: '2026-12-09T00:00:00Z' }), item({ dueAt: '2026-12-08T12:00:00Z', status: 'completed' }),
      item({ dueAt: '2026-12-01T00:00:00Z' }), item({ dueAt: '2026-12-10T00:00:00Z' }), item({ dueAt: '2026-12-11T00:00:00Z' }),
    ];
    const s = buildAssignmentsSummary({ ...base, items });
    expect(s.upcoming.map((x) => x.dueAt)).toEqual(['2026-12-09T00:00:00Z', '2026-12-10T00:00:00Z', '2026-12-11T00:00:00Z']);
    expect(buildAssignmentsSummary({ ...base, capabilities: { ...caps, deadlines: false }, items }).upcoming).toEqual([]);
  });
  it('phạm vi môn: chỉ tính mục của môn đang chọn', () => {
    const s = buildAssignmentsSummary({ ...base, subjectId: 's2', items: [item({ subjectId: 's1' }), item({ subjectId: 's2', kind: 'test' })] });
    expect(s).toMatchObject({ exercises: 0, tests: 1 });
  });
});

describe('mock API Bài tập & Kiểm tra', () => {
  it('mục suy ra từ bài học có sẵn: id = lesson + mode, không trùng; Training xanh/Testing tách riêng', async () => {
    const p = await api().listAssignments('prog_logistics', Q({ pageSize: 50 }));
    expect(p.total).toBe(16); // 8 bài × (Training + Testing)
    expect(new Set(p.items.map((x) => x.id)).size).toBe(16);
    expect(p.items.every((x) => x.id === `${x.lessonId}:${x.kind === 'test' ? 'testing' : 'training'}`)).toBe(true);
    expect(p.items.filter((x) => x.kind === 'test').every((x) => x.durationMinutes === 30)).toBe(true);
  });
  it('không có cơ chế hạn nộp -> không có dueAt, capabilities.deadlines = false, không có upcoming', async () => {
    const s = await api().getAssignmentsSummary('prog_logistics');
    expect(s.capabilities.deadlines).toBe(false);
    expect(s.upcoming).toEqual([]);
    const p = await api().listAssignments('prog_logistics', Q({ pageSize: 50 }));
    expect(p.items.every((x) => !x.dueAt)).toBe(true);
  });
  it('KPI khớp danh sách: hoàn thành = số mục completed, xu = tổng ledger của mục', async () => {
    const c = api();
    const [s, p] = await Promise.all([c.getAssignmentsSummary('prog_logistics'), c.listAssignments('prog_logistics', Q({ pageSize: 50 }))]);
    const done = p.items.filter((x) => x.status === 'completed');
    expect(s.completed.exercises + s.completed.tests).toBe(done.length);
    expect(s.coinsEarned).toBe(p.items.reduce((t, x) => t + (x.coinsEarned ?? 0), 0));
    expect(s.exercises + s.tests).toBe(16);
  });
  it('quyền: ngành lạ / môn ngoài ngành -> 404', async () => {
    expect(await code(api().listAssignments('nope', Q()))).toBe('404:not_found');
    expect(await code(api().listAssignments('prog_logistics', Q({ subjectId: 'sub_ic3s_1' })))).toBe('404:not_found');
    expect(await code(api().getAssignmentsSummary('prog_logistics', 'sub_math'))).toBe('404:not_found');
  });
  it('CTA theo trạng thái: hoàn thành -> xem lại; đang làm -> tiếp tục; chưa làm -> làm bài', async () => {
    const p = await api().listAssignments('prog_logistics', Q({ pageSize: 50 }));
    for (const x of p.items) {
      if (x.status === 'completed') expect(x.actions.review).toBeTruthy();
      if (x.status === 'in_progress') expect(x.actions.resume).toBeTruthy();
      if (x.status === 'not_started') expect(x.actions.start).toBeTruthy();
    }
  });
  it('seed theme Bài tập cho ngành Logistics, không ghi đè cấu hình đã có', async () => {
    expect((await api().getPublishedProgramTheme('prog_logistics'))?.assignments?.themeId).toBe('logistics-assignments-cinematic');
    store.set('hocvui.mock.v2', JSON.stringify({ coins: 1, owned: [], purchases: {}, themes: {}, seedVersion: 3,
      programThemes: { prog_logistics: [{ programId: 'prog_logistics', themeId: null, assignments: { themeId: null }, version: 5, publishedAt: null }] } }));
    expect((await api().getPublishedProgramTheme('prog_logistics'))?.assignments?.themeId).toBeNull();
  });
});
