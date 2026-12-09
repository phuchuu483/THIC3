import type { AttemptAnswer, AttemptEntry, AttemptMode, AttemptPolicy, AttemptQuestion, AttemptSession, QuestionDifficulty } from '../api/types';
import type { ResolvedTheme, ThemeTokens } from '../theme/types';
import { ALLOWED_ASSETS } from '../theme/validate';
import { ATTEMPT_THEMES } from './attemptThemes';
import type { AttemptAssetSlot, AttemptModuleKey, AttemptThemePack, ProgramAttemptConfig, ResolvedAttemptTheme } from './types';

export const ATTEMPT_MODULES: { key: AttemptModuleKey; label: string; hint: string }[] = [
  { key: 'hints', label: 'Nút Gợi ý', hint: 'chỉ hiện khi chế độ cho phép gợi ý' },
  { key: 'topicIcons', label: 'Icon chủ đề câu hỏi', hint: 'theo khoá chủ đề của câu' },
  { key: 'rules', label: 'Khung Lưu ý / quy tắc', hint: 'nội dung quy tắc do hệ thống trả' },
  { key: 'decorativeCovers', label: 'Ảnh chủ đề trang trí', hint: 'màn hình chọn chế độ; không chèn vào đề' },
  { key: 'focusSidebar', label: 'Thu gọn sidebar khi Kiểm tra', hint: 'mở lại bằng nút menu' },
];
export const ATTEMPT_MODULE_KEYS = ATTEMPT_MODULES.map((m) => m.key);

const POS = /^(100|[1-9]?\d)% (100|[1-9]?\d)%$/;
const HEX = /^#[0-9a-fA-F]{6}$/;
const COLOR_KEYS = ['primary', 'secondary', 'card', 'text', 'accent', 'border'] as const;
export const ATTEMPT_ASSET_KIND: Record<AttemptAssetSlot, RegExp> = {
  hero: /\/(banners|backgrounds)\/[\w-]+\.(webp|jpe?g)$/,
  resultHero: /\/(banners|backgrounds)\/[\w-]+\.(webp|jpe?g)$/,
  background: /\/(backgrounds|illustrations)\/[\w-]+\.(webp|jpe?g)$/,
  sidebarMascot: /\/mascots\/[\w-]+\.(png|webp)$/,
  guideMascot: /\/mascots\/[\w-]+\.(png|webp)$/,
  resultMascot: /\/mascots\/[\w-]+\.(png|webp)$/,
  supportMascot: /\/mascots\/[\w-]+\.(png|webp)$/,
};
export const ATTEMPT_ASSET_SLOTS = Object.keys(ATTEMPT_ASSET_KIND) as AttemptAssetSlot[];

const clean = <T extends object>(o: T | undefined): Partial<T> =>
  o ? (Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== '')) as Partial<T>) : {};
const EMPTY_ASSETS: AttemptThemePack['assets'] = { ui: {}, topics: {}, covers: {} };

/** Ưu tiên: mặc định (theme môn) < theme pack learning-attempt < ghi đè Admin. themeId lạ -> mặc định. */
export function resolveAttemptTheme(config: { attempt?: ProgramAttemptConfig } | null | undefined, packs: AttemptThemePack[] = ATTEMPT_THEMES): ResolvedAttemptTheme {
  const a = config?.attempt;
  const pack = a?.themeId ? packs.find((p) => p.id === a.themeId) ?? null : null;
  const ovAssets = clean(a?.assets);
  const ovTokens = clean(a?.tokens);
  const hasOv = Object.keys(ovAssets).length + Object.keys(ovTokens).length > 0;
  return {
    pack,
    source: hasOv ? 'attempt-override' : pack ? 'theme' : 'default',
    tokens: { ...pack?.tokens, ...ovTokens },
    assets: { ...(pack?.assets ?? EMPTY_ASSETS), ...ovAssets },
    modules: Object.fromEntries(ATTEMPT_MODULE_KEYS.map((k) => [k, a?.modules?.[k] ?? true])) as Record<AttemptModuleKey, boolean>,
  };
}

/** Áp theme màn hình làm bài lên theme môn (token, nền, mascot sidebar). Chỉ trong /bai-hoc/* và /lam-bai/*. */
export function applyAttemptTheme(theme: ResolvedTheme, at: ResolvedAttemptTheme | null | undefined): ResolvedTheme {
  if (!at || at.source === 'default') return theme;
  const tokens = { ...theme.tokens } as ThemeTokens;
  for (const [k, v] of Object.entries(at.tokens)) if (v) tokens[k as keyof ThemeTokens] = v;
  return {
    ...theme,
    tokens,
    assets: {
      ...theme.assets,
      ...(at.assets.background && { background: at.assets.background }),
      ...(at.assets.sidebarMascot && { sidebarMascot: at.assets.sidebarMascot }),
    },
  };
}

export const attemptUiIcon = (at: ResolvedAttemptTheme, key: string): string | undefined => at.assets.ui[key];
export const attemptTopicIcon = (at: ResolvedAttemptTheme, topicKey?: string): string | undefined =>
  at.modules.topicIcons && topicKey ? at.assets.topics[topicKey] : undefined;
export const attemptCover = (at: ResolvedAttemptTheme, topicKey?: string): string | undefined =>
  at.modules.decorativeCovers && topicKey ? at.assets.covers[topicKey] : undefined;

/** Validate phần `attempt` của cấu hình ngành (client + bản port server). */
export function validateAttemptConfig(input: unknown, packs: AttemptThemePack[] = ATTEMPT_THEMES): { errors: string[]; value?: ProgramAttemptConfig } {
  const errors: string[] = [];
  if (!input || typeof input !== 'object') return { errors: ['attempt không hợp lệ'] };
  const c = input as Partial<ProgramAttemptConfig>;
  for (const k of Object.keys(c)) if (!['themeId', 'tokens', 'assets', 'modules'].includes(k)) errors.push(`Trường không được phép: attempt.${k}`);
  if (c.themeId !== null && !packs.some((p) => p.id === c.themeId)) errors.push(`Theme màn hình làm bài không tồn tại: ${String(c.themeId)}`);
  for (const [k, v] of Object.entries(c.tokens ?? {})) {
    if (v === undefined) continue;
    if (!(COLOR_KEYS as readonly string[]).includes(k)) errors.push(`Token không được phép: attempt.${k}`);
    else if (typeof v !== 'string' || !HEX.test(v)) errors.push(`Màu không hợp lệ cho ${k}`);
  }
  for (const [k, v] of Object.entries(c.assets ?? {})) {
    if (v === undefined) continue;
    if (k === 'heroPosition') { if (typeof v !== 'string' || !POS.test(v)) errors.push('Vị trí banner làm bài phải dạng "x% y%"'); continue; }
    if (!(k in ATTEMPT_ASSET_KIND)) errors.push(`Khoá ảnh làm bài không được phép: ${k}`);
    else if (typeof v !== 'string' || !ALLOWED_ASSETS.includes(v) || !ATTEMPT_ASSET_KIND[k as AttemptAssetSlot].test('/' + v)) errors.push(`Ảnh không hợp lệ cho ${k}: ${String(v)}`);
  }
  for (const [k, v] of Object.entries(c.modules ?? {})) {
    if (!ATTEMPT_MODULE_KEYS.includes(k as AttemptModuleKey)) errors.push(`Tuỳ chọn màn hình làm bài không có trong registry: ${k}`);
    else if (typeof v !== 'boolean') errors.push(`Tuỳ chọn ${k} phải là boolean`);
  }
  if (errors.length) return { errors };
  const tokens = clean(c.tokens), assets = clean(c.assets), modules = clean(c.modules);
  return {
    errors,
    value: {
      themeId: c.themeId ?? null,
      ...(Object.keys(tokens).length && { tokens }),
      ...(Object.keys(assets).length && { assets }),
      ...(Object.keys(modules).length && { modules }),
    },
  };
}

// ---------------- Logic lượt làm bài (dùng chung UI + test) ----------------

export const isAnswered = (a: AttemptAnswer | undefined) => !!a && ((a.optionIds?.length ?? 0) > 0 || !!a.text?.trim());

/** Tiến độ LƯỢT LÀM (số câu đã trả lời) – khác tiến độ môn (số bài hoàn thành). */
export function attemptCounts(questions: Pick<AttemptQuestion, 'id'>[], answers: Record<string, AttemptAnswer>) {
  const total = questions.length;
  const answered = questions.filter((q) => isAnswered(answers[q.id])).length;
  return { total, answered, unanswered: total - answered, percent: total ? Math.round((answered / total) * 100) : 0 };
}

export type QuestionNavState = 'current' | 'answered' | 'unanswered';
export function questionNavState(q: Pick<AttemptQuestion, 'id'>, index: number, current: number, answers: Record<string, AttemptAnswer>): QuestionNavState {
  if (index === current) return 'current';
  return isAnswered(answers[q.id]) ? 'answered' : 'unanswered';
}

/** Chọn đáp án: câu đơn thay thế, câu nhiều đáp án bật/tắt (không biến câu nhiều đáp án thành chọn một). */
export function toggleOption(q: Pick<AttemptQuestion, 'type'>, prev: AttemptAnswer | undefined, optionId: string): AttemptAnswer {
  if (q.type === 'multiple') {
    const cur = prev?.optionIds ?? [];
    return { optionIds: cur.includes(optionId) ? cur.filter((x) => x !== optionId) : [...cur, optionId] };
  }
  return { optionIds: [optionId] };
}

/** Điều hướng hợp lệ theo policy (cấm quay lại câu trước -> chỉ đi tới). */
export function canNavigate(policy: Pick<AttemptPolicy, 'allowBackNavigation'>, from: number, to: number, total: number) {
  if (to < 0 || to >= total || to === from) return false;
  return policy.allowBackNavigation || to > from;
}

/** Lệch giờ server - client (ms) tính lúc nhận response. */
export const serverOffset = (serverNowIso: string, clientNowMs: number) => Date.parse(serverNowIso) - clientNowMs;
/** Thời gian còn lại theo deadline server (ms, không âm). null = không giới hạn. */
export function remainingMs(deadlineAt: string | null, offsetMs: number, clientNowMs: number): number | null {
  if (!deadlineAt) return null;
  return Math.max(0, Date.parse(deadlineAt) - (clientNowMs + offsetMs));
}
export function formatClock(ms: number): string {
  const t = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), s = t % 60;
  const p = (n: number) => String(n).padStart(2, '0');
  return h ? `${p(h)}:${p(m)}:${p(s)}` : `${p(m)}:${p(s)}`;
}
export function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60), s = sec % 60;
  if (m >= 60) return `${Math.floor(m / 60)} giờ ${m % 60} phút`;
  return m ? `${m} phút ${s ? `${s} giây` : ''}`.trim() : `${s} giây`;
}

export const DIFFICULTY_LABEL: Record<QuestionDifficulty, string> = { easy: 'Dễ', medium: 'Trung bình', hard: 'Khó' };

/** Được hiện đúng/sai + đáp án (chỉ khi server đã trả review theo policy). */
export const canShowReview = (s: Pick<AttemptSession, 'status' | 'questions'>) => s.status !== 'in_progress' && s.questions.some((q) => !!q.review);

/** Đường quay lại chỉ nhận path nội bộ (chống open redirect). */
export function safeReturnPath(v: unknown): string | null {
  if (typeof v !== 'string' || !v.startsWith('/') || v.startsWith('//') || v.includes('\\') || v.length > 300) return null;
  if (v.startsWith('/lam-bai') || v.startsWith('/bai-hoc')) return null;
  return v;
}

export type EntryDecision =
  | { kind: 'open'; attemptId: string }
  | { kind: 'review'; attemptId: string }
  | { kind: 'start'; mode: AttemptMode }
  | { kind: 'choose'; mode?: AttemptMode; notice?: string };

const MODE_PARAM: Record<string, AttemptMode> = { training: 'training', testing: 'testing', 'bai-tap': 'training', 'kiem-tra': 'testing', mock_exam: 'mock_exam', 'thi-thu': 'mock_exam' };
export const parseModeParam = (v: string | null): AttemptMode | null => (v ? MODE_PARAM[v] ?? null : null);

/**
 * Lối vào /bai-hoc/:lessonId (route cũ, giữ deep link):
 * - ?che-do=…&xem-lai=1 -> xem lại lượt đã nộp gần nhất của chế độ đó.
 * - ?che-do=… -> lượt đang làm của chế độ đó (đúng câu); chưa có: Training bắt đầu ngay (người dùng đã bấm Làm bài),
 *   Kiểm tra/Thi thử có tính giờ KHÔNG tự bắt đầu -> màn hình xác nhận.
 * - Không có che-do (Tiếp tục học) -> chỉ mở lượt Training đang làm; không có thì chọn chế độ.
 */
export function decideEntry(entry: Pick<AttemptEntry, 'modes'>, mode: AttemptMode | null, flags: { review?: boolean; retry?: boolean } = {}): EntryDecision {
  const opt = mode ? entry.modes.find((m) => m.mode === mode) : undefined;
  if (mode && !opt) return { kind: 'choose', notice: 'Chế độ này chưa có cho bài học.' };
  if (opt && flags.review) {
    return opt.lastSubmittedAttemptId ? { kind: 'review', attemptId: opt.lastSubmittedAttemptId } : { kind: 'choose', mode: opt.mode, notice: 'Chưa có lượt đã nộp để xem lại.' };
  }
  if (opt) {
    if (opt.activeAttemptId) return { kind: 'open', attemptId: opt.activeAttemptId };
    if (!opt.canStart) return { kind: 'choose', mode: opt.mode, notice: opt.lockedReason };
    if (opt.mode === 'training' && !opt.timeLimitSeconds) return { kind: 'start', mode: 'training' };
    return { kind: 'choose', mode: opt.mode };
  }
  const training = entry.modes.find((m) => m.mode === 'training' && m.activeAttemptId);
  if (training?.activeAttemptId) return { kind: 'open', attemptId: training.activeAttemptId };
  return { kind: 'choose' };
}
