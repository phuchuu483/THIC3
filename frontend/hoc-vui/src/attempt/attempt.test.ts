import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMockClient } from '../api/mock';
import { buildLessonQuestions, gradeAnswers, policyFor, sanitizeAnswers } from '../api/mockAttempts';
import { ApiError, type AttemptEntry, type AttemptSession } from '../api/types';
import { PROGRAM_THEME_PACKS } from '../program/programThemes';
import { validateProgramThemeConfig } from '../program/validateProgramTheme';
import { resolveTheme } from '../theme/resolveTheme';
import { THEME_PACKS } from '../theme/themePacks';
import { ALLOWED_ASSETS } from '../theme/validate';
import { ATTEMPT_THEMES, LOGISTICS_ATTEMPT_CINEMATIC } from './attemptThemes';
import { createAutosaver, type SaveStatus } from './autosave';
import {
  applyAttemptTheme, attemptCounts, attemptCover, attemptTopicIcon, canNavigate, decideEntry, formatClock, parseModeParam, remainingMs,
  resolveAttemptTheme, safeReturnPath, toggleOption, validateAttemptConfig,
} from './resolveAttempt';

const store = new Map<string, string>();
vi.stubGlobal('localStorage', {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, v),
  removeItem: (k: string) => void store.delete(k),
});
beforeEach(() => store.clear());
const BASE = resolveTheme(null, THEME_PACKS);
let clock = Date.parse('2026-12-09T08:00:00+07:00');
const api = () => createMockClient({ delayMs: 0, now: () => clock });
const code = async (p: Promise<unknown>) => p.then(() => 'ok', (e) => (e instanceof ApiError ? `${e.status}:${e.code}` : `other:${e}`));
const pickCorrect = (s: AttemptSession, n: number) => {
  // "Học sinh" chọn đúng n câu đầu (đáp án lấy từ ngân hàng mock, không từ phiên – phiên không chứa đáp án)
  const lesson = { id: s.lessonId, iconKey: s.questions[0]?.topicKey ?? '', questionCount: s.questions.length };
  const { key } = buildLessonQuestions(s.subjectId, { ...lesson, iconKey: lessonIcon(s.lessonId) });
  return Object.fromEntries(s.questions.map((q, i) => [q.id, { optionIds: i < n ? key[q.id].correct : [q.options!.find((o) => !key[q.id].correct.includes(o.id))!.id] }]));
};
const ICONS: Record<string, string> = { sub_wh_l1: 'inbound', sub_wh_l2: 'outbound', sub_wh_l3: 'stocktake', sub_wh_l4: 'sku', sub_wh_l5: 'racking' };
const lessonIcon = (id: string) => ICONS[id] ?? 'inbound';

describe('gói logistics-attempt-cinematic', () => {
  it('mọi ảnh của pack nằm trong allowlist manifest, không dùng ảnh tiến độ tĩnh (reference-only)', () => {
    const a = LOGISTICS_ATTEMPT_CINEMATIC.assets;
    const paths = [a.hero, a.resultHero, a.background, a.sidebarMascot, a.guideMascot, a.resultMascot, a.supportMascot,
      ...Object.values(a.ui), ...Object.values(a.topics), ...Object.values(a.covers)].filter(Boolean) as string[];
    expect(paths.length).toBeGreaterThan(30);
    for (const p of paths) expect(ALLOWED_ASSETS, p).toContain(p);
    expect(ALLOWED_ASSETS.some((p) => p.includes('attempt-cinematic/assets/decorations/progress'))).toBe(false);
    expect(ALLOWED_ASSETS.some((p) => p.includes('/reference/'))).toBe(false);
  });
  it('resolve: theme < override; themeId lạ -> mặc định; chỉ áp token/nền/mascot', () => {
    expect(resolveAttemptTheme(null).source).toBe('default');
    expect(resolveAttemptTheme({ attempt: { themeId: 'khong-co' } }).pack).toBeNull();
    const r = resolveAttemptTheme({ attempt: { themeId: 'logistics-attempt-cinematic', tokens: { primary: '#112233' }, modules: { hints: false } } });
    expect(r.source).toBe('attempt-override');
    expect(r.tokens.primary).toBe('#112233');
    expect(r.tokens.secondary).toBe('#367C35');
    expect(r.modules.hints).toBe(false);
    expect(r.modules.rules).toBe(true);
    const t = applyAttemptTheme(BASE, r);
    expect(t.tokens.primary).toBe('#112233');
    expect(t.assets.sidebarMascot).toBe(LOGISTICS_ATTEMPT_CINEMATIC.assets.sidebarMascot);
    expect(applyAttemptTheme(BASE, resolveAttemptTheme(null))).toBe(BASE);
  });
  it('icon/ảnh chủ đề theo khoá, tắt được; ảnh trang trí mặc định chỉ ở màn chọn chế độ', () => {
    const r = resolveAttemptTheme({ attempt: { themeId: 'logistics-attempt-cinematic' } });
    expect(attemptTopicIcon(r, 'sku')).toContain('barcode-scanner.png');
    expect(attemptTopicIcon(r, 'khong-co')).toBeUndefined();
    expect(attemptCover(r, 'transport')).toContain('covers/transport.webp');
    const off = resolveAttemptTheme({ attempt: { themeId: 'logistics-attempt-cinematic', modules: { topicIcons: false, decorativeCovers: false } } });
    expect(attemptTopicIcon(off, 'sku')).toBeUndefined();
    expect(attemptCover(off, 'transport')).toBeUndefined();
  });
  it('validate: chặn khoá lạ, URL ngoài, ảnh sai loại, màu sai; nằm trong cấu hình ngành', () => {
    expect(validateAttemptConfig({ themeId: 'logistics-attempt-cinematic', assets: { hero: LOGISTICS_ATTEMPT_CINEMATIC.assets.hero } }).errors).toEqual([]);
    expect(validateAttemptConfig({ themeId: null, assets: { hero: 'https://evil.example/x.webp' } }).errors.length).toBe(1);
    expect(validateAttemptConfig({ themeId: null, assets: { hero: LOGISTICS_ATTEMPT_CINEMATIC.assets.resultMascot } }).errors.length).toBe(1);
    expect(validateAttemptConfig({ themeId: null, tokens: { primary: 'red' } }).errors.length).toBe(1);
    expect(validateAttemptConfig({ themeId: null, modules: { pause: true } }).errors.length).toBe(1);
    expect(validateAttemptConfig({ themeId: null, html: '<b>' }).errors.length).toBe(1);
    const ok = validateProgramThemeConfig({ programId: 'prog_logistics', themeId: null, version: 0, publishedAt: null, attempt: { themeId: 'logistics-attempt-cinematic' } }, PROGRAM_THEME_PACKS);
    expect(ok.ok && ok.value.attempt?.themeId).toBe('logistics-attempt-cinematic');
    const bad = validateProgramThemeConfig({ programId: 'prog_logistics', themeId: null, version: 0, publishedAt: null, attempt: { themeId: 'x' } }, PROGRAM_THEME_PACKS);
    expect(bad.ok).toBe(false);
    expect(ATTEMPT_THEMES.every((p) => p.scope === 'learning-attempt')).toBe(true);
  });
});

describe('logic lượt làm', () => {
  it('câu nhiều đáp án bật/tắt, câu đơn thay thế', () => {
    expect(toggleOption({ type: 'single' }, { optionIds: ['a'] }, 'b')).toEqual({ optionIds: ['b'] });
    expect(toggleOption({ type: 'multiple' }, { optionIds: ['a'] }, 'b')).toEqual({ optionIds: ['a', 'b'] });
    expect(toggleOption({ type: 'multiple' }, { optionIds: ['a', 'b'] }, 'a')).toEqual({ optionIds: ['b'] });
  });
  it('tiến độ lượt làm = số câu đã trả lời (không phải số bài)', () => {
    const qs = [{ id: 'q1' }, { id: 'q2' }, { id: 'q3' }, { id: 'q4' }, { id: 'q5' }, { id: 'q6' }, { id: 'q7' }, { id: 'q8' }];
    expect(attemptCounts(qs, { q1: { optionIds: ['x'] }, q2: { optionIds: [] }, q3: { text: '  ' } })).toEqual({ total: 8, answered: 1, unanswered: 7, percent: 13 });
  });
  it('policy cấm quay lại -> chỉ đi tới', () => {
    expect(canNavigate({ allowBackNavigation: false }, 3, 2, 8)).toBe(false);
    expect(canNavigate({ allowBackNavigation: false }, 3, 4, 8)).toBe(true);
    expect(canNavigate({ allowBackNavigation: true }, 3, 0, 8)).toBe(true);
    expect(canNavigate({ allowBackNavigation: true }, 7, 8, 8)).toBe(false);
  });
  it('đồng hồ theo giờ server (bù lệch giờ client), không âm', () => {
    const deadline = '2026-12-09T01:30:00.000Z';
    // Client chạy nhanh 2 phút so với server: offset = -120000
    expect(remainingMs(deadline, -120_000, Date.parse('2026-12-09T01:22:00.000Z'))).toBe(10 * 60_000);
    expect(remainingMs(deadline, 0, Date.parse('2026-12-09T02:00:00.000Z'))).toBe(0);
    expect(remainingMs(null, 0, 0)).toBeNull();
    expect(formatClock(39 * 60_000 + 22_000)).toBe('39:22');
    expect(formatClock(3600_000 + 5_000)).toBe('01:00:05');
  });
  it('đường quay lại chỉ nhận path nội bộ', () => {
    expect(safeReturnPath('/bai-tap/prog_logistics?tab=kiem-tra')).toBe('/bai-tap/prog_logistics?tab=kiem-tra');
    expect(safeReturnPath('//evil.example')).toBeNull();
    expect(safeReturnPath('https://evil.example')).toBeNull();
    expect(safeReturnPath('/lam-bai/x')).toBeNull();
  });
  it('lối vào: Tiếp tục học chỉ mở Training đang làm; không tự bắt đầu Kiểm tra có tính giờ', () => {
    const m = (mode: 'training' | 'testing', extra: Partial<AttemptEntry['modes'][number]> = {}) => ({
      mode, label: mode, description: '', questionCount: 8, timeLimitSeconds: mode === 'testing' ? 1800 : null, rewardCoins: 3, canStart: true, ...extra,
    });
    expect(decideEntry({ modes: [m('training', { activeAttemptId: 't1' }), m('testing')] }, null)).toEqual({ kind: 'open', attemptId: 't1' });
    expect(decideEntry({ modes: [m('training'), m('testing', { activeAttemptId: 'x1' })] }, null)).toEqual({ kind: 'choose' });
    expect(decideEntry({ modes: [m('training'), m('testing')] }, 'testing')).toEqual({ kind: 'choose', mode: 'testing' });
    expect(decideEntry({ modes: [m('training'), m('testing', { activeAttemptId: 'x1' })] }, 'testing')).toEqual({ kind: 'open', attemptId: 'x1' });
    expect(decideEntry({ modes: [m('training'), m('testing')] }, 'training')).toEqual({ kind: 'start', mode: 'training' });
    expect(decideEntry({ modes: [m('training', { lastSubmittedAttemptId: 'd1' })] }, 'training', { review: true })).toEqual({ kind: 'review', attemptId: 'd1' });
    expect(decideEntry({ modes: [m('testing', { canStart: false, lockedReason: 'Hết lượt' })] }, 'testing').kind).toBe('choose');
    expect(parseModeParam('kiem-tra')).toBe('testing');
    expect(parseModeParam('<script>')).toBeNull();
  });
});

describe('autosave tuần tự có version', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());
  const snap = (n: number) => ({ answers: { q: { optionIds: [String(n)] } }, flags: [], currentIndex: n });

  it('debounce, chỉ 1 request đang chạy, gộp thay đổi và gửi bản mới nhất sau cùng với version mới', async () => {
    const calls: { base: number; idx: number }[] = [];
    let release: (() => void) | null = null;
    let v = 5;
    const s = createAutosaver({
      version: 5, debounceMs: 500, onStatus: () => {}, onConflict: () => {}, onClosed: () => {},
      save: (b) => new Promise((r) => { calls.push({ base: b.baseVersion, idx: b.currentIndex }); release = () => r({ version: ++v, savedAt: '', serverNow: new Date().toISOString(), deadlineAt: null }); }),
    });
    s.update(snap(1)); s.update(snap(2));
    expect(calls.length).toBe(0);
    await vi.advanceTimersByTimeAsync(500);
    expect(calls).toEqual([{ base: 5, idx: 2 }]);
    s.update(snap(3)); s.update(snap(4));
    await vi.advanceTimersByTimeAsync(2000);
    expect(calls.length).toBe(1); // không gửi song song
    release!(); await vi.advanceTimersByTimeAsync(0);
    expect(calls).toEqual([{ base: 5, idx: 2 }, { base: 6, idx: 4 }]);
    release!(); await vi.advanceTimersByTimeAsync(0);
    expect(s.dirty).toBe(false);
    expect(s.version).toBe(7);
  });

  it('lỗi mạng: thử lại có giới hạn rồi báo lỗi; 409 version_conflict -> báo xung đột; 409 khác -> đóng', async () => {
    const st: SaveStatus[] = [];
    let n = 0;
    const s = createAutosaver({
      version: 1, debounceMs: 10, retries: 2, backoffMs: () => 100, onStatus: (x) => st.push(x), onConflict: () => {}, onClosed: () => {},
      save: () => { n++; return Promise.reject(new TypeError('Failed to fetch')); },
    });
    s.update(snap(1));
    await vi.advanceTimersByTimeAsync(1000);
    expect(n).toBe(3);
    expect(st.at(-1)).toBe('error');
    let conflict = 0, closed = 0;
    const c = createAutosaver({ version: 1, debounceMs: 1, onStatus: () => {}, onConflict: () => conflict++, onClosed: () => closed++,
      save: () => Promise.reject(new ApiError(409, 'x', 'version_conflict')) });
    c.update(snap(1)); await vi.advanceTimersByTimeAsync(10);
    expect(conflict).toBe(1);
    const d = createAutosaver({ version: 1, debounceMs: 1, onStatus: () => {}, onConflict: () => conflict++, onClosed: () => closed++,
      save: () => Promise.reject(new ApiError(409, 'x', 'attempt_closed')) });
    d.update(snap(1)); await vi.advanceTimersByTimeAsync(10);
    expect(closed).toBe(1);
    d.update(snap(2)); await vi.advanceTimersByTimeAsync(10);
    expect(closed).toBe(1);
  });

  it('flush lưu ngay (trước khi nộp / ẩn tab)', async () => {
    const save = vi.fn(async () => ({ version: 2, savedAt: '', serverNow: new Date().toISOString(), deadlineAt: null }));
    const s = createAutosaver({ version: 1, debounceMs: 10_000, onStatus: () => {}, onConflict: () => {}, onClosed: () => {}, save });
    s.update(snap(1));
    await s.flush();
    expect(save).toHaveBeenCalledTimes(1);
    expect(s.dirty).toBe(false);
  });
});

describe('mock backend làm bài', () => {
  beforeEach(() => { clock = Date.parse('2026-12-09T08:00:00+07:00'); });

  it('đề tất định theo bài, chấm câu nhiều đáp án phải đúng đủ, làm sạch đáp án client', () => {
    const { questions, key } = buildLessonQuestions('sub_wh', { id: 'sub_wh_l3', iconKey: 'stocktake', questionCount: 20 });
    expect(questions.length).toBe(20);
    expect(questions[0].topicKey).toBe('stocktake');
    expect(questions.every((q) => q.review === undefined)).toBe(true);
    const multi = questions.find((q) => q.type === 'multiple')!;
    const k = key[multi.id].correct;
    expect(gradeAnswers([multi], key, { [multi.id]: { optionIds: k.slice(0, 1) } }).correct).toBe(0);
    expect(gradeAnswers([multi], key, { [multi.id]: { optionIds: [...k].reverse() } }).correct).toBe(1);
    const single = questions.find((q) => q.type === 'single')!;
    expect(sanitizeAnswers([single], { [single.id]: { optionIds: [single.options![0].id, single.options![1].id, 'hack'] }, other: { optionIds: ['x'] } }))
      .toEqual({ [single.id]: { optionIds: [single.options![0].id] } });
    expect(policyFor('testing').hints.enabled).toBe(false);
  });

  it('Training: bắt đầu idempotent, không tạo trùng lượt; lưu + khôi phục đúng câu; không lộ đáp án trước khi nộp', async () => {
    const c = api();
    const entry = await c.getAttemptEntry('sub_wh_l2');
    expect(entry.modes.map((m) => m.mode)).toEqual(['training', 'testing']);
    expect(entry.modes[0].activeAttemptId).toBeNull();
    const a = await c.startAttempt('sub_wh_l2', 'training', 'k1');
    const again = await c.startAttempt('sub_wh_l2', 'training', 'k1');
    const otherTab = await c.startAttempt('sub_wh_l2', 'training', 'k2');
    expect(again.id).toBe(a.id);
    expect(otherTab.id).toBe(a.id);
    expect(a.deadlineAt).toBeNull();
    expect(a.questions.some((q) => q.review)).toBe(false);
    const q = a.questions[2];
    const r = await c.saveAttemptProgress(a.id, { answers: { [q.id]: { optionIds: [q.options![1].id] } }, currentIndex: 2, flags: [q.id], baseVersion: a.version });
    expect(r.version).toBe(a.version + 1);
    const back = await c.getAttempt(a.id);
    expect(back.currentIndex).toBe(2);
    expect(back.answers[q.id]).toEqual({ optionIds: [q.options![1].id] });
    expect(back.flags).toEqual([q.id]);
    expect((await c.getAttemptEntry('sub_wh_l2')).modes[0].activeAttemptId).toBe(a.id);
  });

  it('chống ghi đè dữ liệu mới bằng dữ liệu cũ: lệch version -> 409 kèm phiên mới nhất', async () => {
    const c = api();
    const a = await c.startAttempt('sub_wh_l2', 'training', 'k');
    await c.saveAttemptProgress(a.id, { answers: {}, currentIndex: 3, flags: [], baseVersion: a.version });
    const err = await c.saveAttemptProgress(a.id, { answers: {}, currentIndex: 0, flags: [], baseVersion: a.version }).catch((e) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err.code).toBe('version_conflict');
    expect((err.data as AttemptSession).currentIndex).toBe(3);
  });

  it('quyền: lượt không tồn tại / không phải của mình -> 404; bài ngoài hệ thống -> 404', async () => {
    const c = api();
    expect(await code(c.getAttempt('att_cua_nguoi_khac'))).toBe('404:not_found');
    expect(await code(c.getAttemptEntry('khong_co_bai'))).toBe('404:not_found');
    expect(await code(c.startAttempt('sub_wh_l2', 'mock_exam', 'k'))).toBe('400:unsupported_mode');
  });

  it('môn chưa có ngân hàng câu hỏi -> báo rõ, không sinh câu giả', async () => {
    const c = api();
    const e = await c.getAttemptEntry('sub_math_l2');
    expect(e.modes.every((m) => !m.canStart && m.lockedReason)).toBe(true);
    expect(await code(c.startAttempt('sub_math_l2', 'training', 'k'))).toBe('409:no_questions');
  });

  it('nộp bài: server chấm, cộng xu một lần, nộp lại/100 lần trùng trả cùng kết quả; tiến độ môn cập nhật', async () => {
    const c = api();
    const coins0 = (await c.getDashboard('sub_wh')).coins;
    const before = (await c.getAttemptEntry('sub_wh_l2')).subjectProgress;
    const a = await c.startAttempt('sub_wh_l2', 'training', 'k');
    const answers = pickCorrect(a, 15);
    const results = await Promise.all(Array.from({ length: 100 }, (_, i) => c.submitAttempt(a.id, { answers, flags: [], currentIndex: 0, baseVersion: a.version }, `submit-${i % 3}`)));
    expect(new Set(results.map((r) => r.score)).size).toBe(1);
    expect(results[0].score).toBe(15);
    expect(results[0].correct).toBe(15);
    expect(results[0].wrong).toBe(5);
    expect(results[0].coinsAwarded).toBe(3);
    expect((await c.getDashboard('sub_wh')).coins).toBe(coins0 + 3);
    expect(results[0].subjectProgress!.lessonsDone).toBe(before.lessonsDone + 1);
    expect((await c.listWalletTransactions('sub_wh')).filter((t) => t.kind === 'earn').length).toBe(1);
    // Sau khi nộp: không lưu thêm được; xem lại có đáp án + giải thích (policy công bố sau khi nộp)
    expect(await code(c.saveAttemptProgress(a.id, { answers: {}, currentIndex: 0, flags: [], baseVersion: 99 }))).toBe('409:attempt_closed');
    const review = await c.getAttempt(a.id);
    expect(review.status).toBe('submitted');
    expect(review.questions.every((q) => q.review?.correctOptionIds?.length)).toBe(true);
    // Làm lại Training: lượt mới, không nhận thêm xu
    const b = await c.startAttempt('sub_wh_l2', 'training', 'k-retry');
    expect(b.id).not.toBe(a.id);
    const rb = await c.submitAttempt(b.id, { answers: pickCorrect(b, 20), flags: [], currentIndex: 0, baseVersion: b.version }, 'sb');
    expect(rb.coinsAwarded).toBe(0);
    expect(rb.coinsNote).toMatch(/không nhận thêm xu/);
    // Bài tập & Kiểm tra phản ánh lượt thật
    const page = await c.listAssignments('prog_logistics', { tab: 'all', sort: 'newest', page: 1, pageSize: 50 });
    const item = page.items.find((x) => x.id === 'sub_wh_l2:training')!;
    expect(item.status).toBe('completed');
    expect(item.result?.score).toBe(20);
  });

  it('Kiểm tra: deadline theo server, reload không reset; hết giờ tự nộp với đáp án đã lưu; hết lượt', async () => {
    const c = api();
    const a = await c.startAttempt('sub_wh_l4', 'testing', 'k');
    expect(Date.parse(a.deadlineAt!) - Date.parse(a.startedAt)).toBe(30 * 60_000);
    expect(a.policy.hints.enabled).toBe(false);
    const saved = pickCorrect(a, 17);
    await c.saveAttemptProgress(a.id, { answers: saved, currentIndex: 5, flags: [], baseVersion: a.version });
    clock += 10 * 60_000;
    const re = await c.getAttempt(a.id);
    expect(re.deadlineAt).toBe(a.deadlineAt);
    expect(Date.parse(re.deadlineAt!) - Date.parse(re.serverNow)).toBe(20 * 60_000);
    expect(await code(c.requestHint(a.id, a.questions[0].id, { expectedCostCoins: 0 }, 'h'))).toBe('403:hints_disabled');
    clock += 21 * 60_000; // quá hạn + ân hạn
    const late = await c.getAttempt(a.id);
    expect(late.status).toBe('submitted');
    const r = await c.getAttemptResult(a.id);
    expect(r.score).toBe(17);
    expect(r.passed).toBe(true);
    expect(r.coinsAwarded).toBe(10);
    expect(r.durationSeconds).toBe(30 * 60);
    const e = await c.getAttemptEntry('sub_wh_l4');
    const t = e.modes.find((m) => m.mode === 'testing')!;
    expect(t.canStart).toBe(false);
    expect(t.lastSubmittedAttemptId).toBe(a.id);
    expect(await code(c.startAttempt('sub_wh_l4', 'testing', 'k2'))).toBe('409:attempts_exhausted');
  });

  it('Kiểm tra chưa đạt: không cộng xu, thông điệp trung tính', async () => {
    const c = api();
    const a = await c.startAttempt('sub_wh_l5', 'testing', 'k');
    const r = await c.submitAttempt(a.id, { answers: pickCorrect(a, 10), flags: [], currentIndex: 0, baseVersion: a.version }, 's');
    expect(r.passed).toBe(false);
    expect(r.coinsAwarded).toBe(0);
    expect(r.actions.wrongAnswers).toBeTruthy();
  });

  it('gợi ý: kiểm giá, trừ xu một lần theo (lượt, câu), không đủ xu -> 402', async () => {
    const c = api();
    const coins0 = (await c.getDashboard('sub_wh')).coins;
    const a = await c.startAttempt('sub_wh_l2', 'training', 'k');
    const qid = a.questions[0].id;
    expect(await code(c.requestHint(a.id, qid, { expectedCostCoins: 1 }, 'h0'))).toBe('409:price_changed');
    const h1 = await c.requestHint(a.id, qid, { expectedCostCoins: 5 }, 'h1');
    const h2 = await c.requestHint(a.id, qid, { expectedCostCoins: 5 }, 'h2');
    expect(h1.coinsCharged).toBe(5);
    expect(h2.coinsCharged).toBe(0);
    expect(h2.text).toBe(h1.text);
    expect((await c.getDashboard('sub_wh')).coins).toBe(coins0 - 5);
    expect((await c.getAttempt(a.id)).hints?.[qid]).toBe(h1.text);
  });

  it('bài đang học dở: Tiếp tục mở đúng lượt Training + câu đã lưu; bài đã học: có lượt để xem lại', async () => {
    const c = api();
    const e = await c.getAttemptEntry('sub_wh_l3'); // Kiểm kê – in_progress 60%
    const tr = e.modes.find((m) => m.mode === 'training')!;
    expect(tr.activeAttemptId).toBeTruthy();
    expect(decideEntry(e, null)).toEqual({ kind: 'open', attemptId: tr.activeAttemptId });
    const s = await c.getAttempt(tr.activeAttemptId!);
    expect(attemptCounts(s.questions, s.answers).answered).toBe(12);
    expect(s.currentIndex).toBe(12);
    const done = await c.getAttemptEntry('sub_wh_l1');
    const dt = done.modes.find((m) => m.mode === 'testing')!;
    expect(dt.canStart).toBe(false);
    expect(dt.lastSubmittedAttemptId).toBeTruthy();
    const res = await c.getAttemptResult(dt.lastSubmittedAttemptId!);
    expect(res.score).toBe(20 - 3); // khớp điểm của mục Bài tập & Kiểm tra (n - (order*3)%7)
    // Mở lối vào không làm đổi số dư (lượt suy ra từ dữ liệu cũ không cộng xu)
    expect((await c.getDashboard('sub_wh')).coins).toBe(1250);
  });
});
