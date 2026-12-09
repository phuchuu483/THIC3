import type { AssignmentItem, AssignmentKind, AssignmentSort, AssignmentStatus, AssignmentsQuery, AssignmentsSummary, AssignmentTab } from '../api/types';
import type { ResolvedTheme, ThemeTokens } from '../theme/types';
import { ALLOWED_ASSETS } from '../theme/validate';
import { ASSIGNMENTS_THEMES } from './assignmentThemes';
import type { AssignmentsAssetSlot, AssignmentsModuleKey, AssignmentsThemePack, ProgramAssignmentsConfig, ResolvedAssignmentsTheme } from './types';

export const ASSIGNMENTS_MODULES: { key: AssignmentsModuleKey; label: string; hint: string }[] = [
  { key: 'exercises', label: 'Bài tập (Training)', hint: 'tab + KPI Bài tập' },
  { key: 'tests', label: 'Kiểm tra (Testing)', hint: 'tab + KPI Kiểm tra' },
  { key: 'mockExam', label: 'Thi thử', hint: 'lối vào module Thi thử' },
  { key: 'wrongAnswers', label: 'Ôn câu sai', hint: 'lối vào module Ôn câu sai' },
  { key: 'history', label: 'Lịch sử làm bài', hint: 'lối vào lịch sử Testing' },
  { key: 'upcoming', label: 'Bài sắp đến hạn', hint: 'chỉ khi hệ thống có hạn nộp' },
  { key: 'recentResults', label: 'Kết quả gần đây', hint: 'điểm thật của lượt đã chấm' },
  { key: 'encouragement', label: 'Banner khích lệ', hint: 'lời nhắn + mascot' },
];
export const ASSIGNMENTS_MODULE_KEYS = ASSIGNMENTS_MODULES.map((m) => m.key);

const POS = /^(100|[1-9]?\d)% (100|[1-9]?\d)%$/;
const HEX = /^#[0-9a-fA-F]{6}$/;
const KEY = /^[\w-]{1,80}$/;
const COLOR_KEYS = ['primary', 'secondary', 'card', 'text', 'accent', 'border'] as const;
/** Loại ảnh hợp lệ theo vị trí (cùng quy ước validate.ts / resolveHome.ts). */
export const ASSIGNMENTS_ASSET_KIND: Record<AssignmentsAssetSlot, RegExp> = {
  hero: /\/(banners|backgrounds)\/[\w-]+\.(webp|jpe?g)$/,
  background: /\/(backgrounds|illustrations)\/[\w-]+\.(webp|jpe?g)$/,
  sidebarMascot: /\/mascots\/[\w-]+\.(png|webp)$/,
  encouragement: /\/(banners|illustrations)\/[\w-]+\.(png|webp|jpe?g)$/,
  heroIcon: /\/icons\/[\w/-]+\.(png|webp)$/,
  emptyState: /\/(mascots|illustrations)\/[\w-]+\.(png|webp)$/,
};
export const ASSIGNMENTS_ASSET_SLOTS = Object.keys(ASSIGNMENTS_ASSET_KIND) as AssignmentsAssetSlot[];
export const ASSIGNMENTS_COVER_KIND = /\/(covers|backgrounds|banners)\/[\w-]+\.(webp|jpe?g)$/;

const clean = <T extends object>(o: T | undefined): Partial<T> =>
  o ? (Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== '')) as Partial<T>) : {};
const EMPTY_ASSETS: AssignmentsThemePack['assets'] = { stats: {}, covers: {}, topics: {} };

/**
 * Theme trang Bài tập & Kiểm tra. Ưu tiên: mặc định (theme môn) < theme pack program-assignments < ghi đè Admin.
 * Thiếu cấu hình / themeId không còn trong registry -> mặc định (giữ giao diện môn, không ảnh riêng).
 */
export function resolveAssignmentsTheme(config: { assignments?: ProgramAssignmentsConfig } | null | undefined, packs: AssignmentsThemePack[] = ASSIGNMENTS_THEMES): ResolvedAssignmentsTheme {
  const a = config?.assignments;
  const pack = a?.themeId ? packs.find((p) => p.id === a.themeId) ?? null : null;
  const ovAssets = clean(a?.assets);
  const ovTokens = clean(a?.tokens);
  const ovCovers = clean(a?.covers) as Record<string, string>;
  const base = pack?.assets ?? EMPTY_ASSETS;
  const hasOv = Object.keys(ovAssets).length + Object.keys(ovTokens).length + Object.keys(ovCovers).length > 0;
  return {
    pack,
    source: hasOv ? 'assignments-override' : pack ? 'theme' : 'default',
    tokens: { ...pack?.tokens, ...ovTokens },
    assets: { ...base, ...ovAssets, covers: { ...base.covers, ...ovCovers } },
    modules: Object.fromEntries(ASSIGNMENTS_MODULE_KEYS.map((k) => [k, a?.modules?.[k] ?? true])) as Record<AssignmentsModuleKey, boolean>,
  };
}

/** Áp theme trang Bài tập lên theme môn (Base Layout dùng chung): token, nền, mascot sidebar, avatar mặc định. Chỉ trong /bai-tap. */
export function applyAssignmentsTheme(theme: ResolvedTheme, at: ResolvedAssignmentsTheme | null | undefined): ResolvedTheme {
  if (!at || at.source === 'default') return theme;
  const tokens = { ...theme.tokens } as ThemeTokens;
  for (const [k, v] of Object.entries(at.tokens)) if (v) tokens[k as keyof ThemeTokens] = v;
  const a = at.assets;
  return {
    ...theme,
    tokens,
    assets: {
      ...theme.assets,
      ...(a.background && { background: a.background }),
      ...(a.sidebarMascot && { sidebarMascot: a.sidebarMascot }),
      ...(a.defaultAvatar && { defaultAvatar: a.defaultAvatar }),
    },
  };
}

/** Ảnh bìa: theo chủ đề (topicKey -> coverKey) > theo coverKey của môn > ảnh mặc định của pack. Không suy ra từ tên/ID. */
export function assignmentCover(at: ResolvedAssignmentsTheme, item: Pick<AssignmentItem, 'coverKey' | 'topicKey'>): string | undefined {
  const byTopic = item.topicKey ? at.assets.topicCovers?.[item.topicKey] : undefined;
  return (byTopic && at.assets.covers[byTopic]) || (item.coverKey && at.assets.covers[item.coverKey]) || at.assets.defaultCover;
}
/** Icon chủ đề theo topicKey; khoá lạ -> undefined (UI dùng icon thư viện). */
export function assignmentTopicIcon(at: ResolvedAssignmentsTheme, item: Pick<AssignmentItem, 'topicKey'>): string | undefined {
  return item.topicKey ? at.assets.topics[item.topicKey] : undefined;
}

/** Module hiển thị = Admin không tắt. (Dữ liệu/khả năng backend kiểm tra riêng ở renderer.) */
export const moduleOn = (at: Pick<ResolvedAssignmentsTheme, 'modules'>, k: AssignmentsModuleKey) => at.modules[k];

/** Validate phần `assignments` của cấu hình ngành (client + bản port server). Chỉ khoá registry, ảnh allowlist đúng loại, màu hex. */
export function validateAssignmentsConfig(input: unknown, packs: AssignmentsThemePack[] = ASSIGNMENTS_THEMES): { errors: string[]; value?: ProgramAssignmentsConfig } {
  const errors: string[] = [];
  if (!input || typeof input !== 'object') return { errors: ['assignments không hợp lệ'] };
  const c = input as Partial<ProgramAssignmentsConfig>;
  for (const k of Object.keys(c)) if (!['themeId', 'tokens', 'assets', 'covers', 'modules'].includes(k)) errors.push(`Trường không được phép: assignments.${k}`);
  if (c.themeId !== null && !packs.some((p) => p.id === c.themeId)) errors.push(`Theme trang Bài tập không tồn tại: ${String(c.themeId)}`);
  for (const [k, v] of Object.entries(c.tokens ?? {})) {
    if (v === undefined) continue;
    if (!(COLOR_KEYS as readonly string[]).includes(k)) errors.push(`Token không được phép: assignments.${k}`);
    else if (typeof v !== 'string' || !HEX.test(v)) errors.push(`Màu không hợp lệ cho ${k}`);
  }
  for (const [k, v] of Object.entries(c.assets ?? {})) {
    if (v === undefined) continue;
    if (k === 'heroPosition') { if (typeof v !== 'string' || !POS.test(v)) errors.push('Vị trí banner Bài tập phải dạng "x% y%"'); continue; }
    if (!(k in ASSIGNMENTS_ASSET_KIND)) errors.push(`Khoá ảnh Bài tập không được phép: ${k}`);
    else if (typeof v !== 'string' || !ALLOWED_ASSETS.includes(v) || !ASSIGNMENTS_ASSET_KIND[k as AssignmentsAssetSlot].test('/' + v)) errors.push(`Ảnh không hợp lệ cho ${k}: ${String(v)}`);
  }
  for (const [k, v] of Object.entries(c.covers ?? {})) {
    if (v === undefined) continue;
    if (!KEY.test(k)) errors.push(`Khoá ảnh bìa không hợp lệ: ${k}`);
    else if (typeof v !== 'string' || !ALLOWED_ASSETS.includes(v) || !ASSIGNMENTS_COVER_KIND.test('/' + v)) errors.push(`Ảnh bìa không hợp lệ cho ${k}`);
  }
  for (const [k, v] of Object.entries(c.modules ?? {})) {
    if (!ASSIGNMENTS_MODULE_KEYS.includes(k as AssignmentsModuleKey)) errors.push(`Module trang Bài tập không có trong registry: ${k}`);
    else if (typeof v !== 'boolean') errors.push(`Module ${k} phải là boolean`);
  }
  if (errors.length) return { errors };
  const tokens = clean(c.tokens), assets = clean(c.assets), covers = clean(c.covers) as Record<string, string>, modules = clean(c.modules);
  return {
    errors,
    value: {
      themeId: c.themeId ?? null,
      ...(Object.keys(tokens).length && { tokens }),
      ...(Object.keys(assets).length && { assets }),
      ...(Object.keys(covers).length && { covers }),
      ...(Object.keys(modules).length && { modules }),
    },
  };
}

// ---------------- Tabs, query string ----------------

export const ASSIGNMENT_TABS: { key: AssignmentTab; slug: string; label: string }[] = [
  { key: 'all', slug: 'tat-ca', label: 'Tất cả' },
  { key: 'exercise', slug: 'bai-tap', label: 'Bài tập' },
  { key: 'test', slug: 'kiem-tra', label: 'Kiểm tra' },
  { key: 'completed', slug: 'da-hoan-thanh', label: 'Đã hoàn thành' },
  { key: 'todo', slug: 'chua-lam', label: 'Chưa làm' },
  { key: 'overdue', slug: 'qua-han', label: 'Quá hạn' },
];
export const STATUS_OPTIONS: { key: AssignmentStatus; slug: string; label: string }[] = [
  { key: 'not_started', slug: 'chua-lam', label: 'Chưa làm' },
  { key: 'in_progress', slug: 'dang-lam', label: 'Đang làm' },
  { key: 'completed', slug: 'da-hoan-thanh', label: 'Đã hoàn thành' },
  { key: 'overdue', slug: 'qua-han', label: 'Quá hạn' },
  { key: 'locked', slug: 'bi-khoa', label: 'Đang khóa' },
];
export const SORT_OPTIONS: { key: AssignmentSort; slug: string; label: string }[] = [
  { key: 'newest', slug: 'moi-nhat', label: 'Mới nhất' },
  { key: 'due', slug: 'han-gan-nhat', label: 'Hạn gần nhất' },
];
export const ASSIGNMENTS_PAGE_SIZE = 5;
export const SEARCH_DEBOUNCE_MS = 250;
const MAX_Q = 100;

/** Query string ⇄ bộ lọc. Khoá tiếng Việt không dấu; tham số lạ được giữ nguyên (không làm mất query cần thiết). */
export const QS = { tab: 'tab', subject: 'mon', status: 'trang-thai', sort: 'sap-xep', q: 'q', page: 'trang' } as const;

export function parseAssignmentsQuery(sp: URLSearchParams, pageSize = ASSIGNMENTS_PAGE_SIZE): AssignmentsQuery {
  const tab = ASSIGNMENT_TABS.find((t) => t.slug === sp.get(QS.tab))?.key ?? 'all';
  const status = STATUS_OPTIONS.find((s) => s.slug === sp.get(QS.status))?.key ?? null;
  const sort = SORT_OPTIONS.find((s) => s.slug === sp.get(QS.sort))?.key ?? 'newest';
  const page = Math.max(1, Math.min(10_000, Number.parseInt(sp.get(QS.page) ?? '1', 10) || 1));
  const subject = sp.get(QS.subject);
  const q = (sp.get(QS.q) ?? '').trim().slice(0, MAX_Q);
  return { tab, subjectId: subject && KEY.test(subject) ? subject : null, status, sort, q: q || undefined, page, pageSize };
}

/** Ghi bộ lọc vào query string. Đổi bất kỳ bộ lọc nào (trừ trang) -> về trang 1. */
export function writeAssignmentsQuery(sp: URLSearchParams, patch: Partial<AssignmentsQuery>): URLSearchParams {
  const next = new URLSearchParams(sp);
  const set = (k: string, v: string | null | undefined, def?: string) => { if (!v || v === def) next.delete(k); else next.set(k, v); };
  if ('tab' in patch) set(QS.tab, ASSIGNMENT_TABS.find((t) => t.key === patch.tab)?.slug, 'tat-ca');
  if ('subjectId' in patch) set(QS.subject, patch.subjectId ?? null);
  if ('status' in patch) set(QS.status, STATUS_OPTIONS.find((s) => s.key === patch.status)?.slug);
  if ('sort' in patch) set(QS.sort, SORT_OPTIONS.find((s) => s.key === patch.sort)?.slug, 'moi-nhat');
  if ('q' in patch) set(QS.q, patch.q?.trim().slice(0, MAX_Q));
  if ('page' in patch) set(QS.page, patch.page && patch.page > 1 ? String(patch.page) : null);
  else next.delete(QS.page);
  return next;
}

/**
 * Bỏ bộ lọc không còn hợp lệ theo khả năng hệ thống / Admin (vd. tab Quá hạn khi không có hạn nộp,
 * tab Kiểm tra khi Admin tắt). Trả null nếu query đã hợp lệ.
 */
export function sanitizeQuery(q: AssignmentsQuery, ctx: { deadlines: boolean; exercises: boolean; tests: boolean; subjects?: { id: string }[] }): Partial<AssignmentsQuery> | null {
  const fix: Partial<AssignmentsQuery> = {};
  if ((q.tab === 'overdue' && !ctx.deadlines) || (q.tab === 'exercise' && !ctx.exercises) || (q.tab === 'test' && !ctx.tests)) fix.tab = 'all';
  if (q.status === 'overdue' && !ctx.deadlines) fix.status = null;
  if (q.sort === 'due' && !ctx.deadlines) fix.sort = 'newest';
  if (q.subjectId && ctx.subjects && !ctx.subjects.some((s) => s.id === q.subjectId)) fix.subjectId = null;
  return Object.keys(fix).length ? fix : null;
}

// ---------------- Định nghĩa số liệu (dùng chung UI + server mock) ----------------

/** Tỷ lệ đạt = passed / graded (làm tròn %). graded = 0 -> null (UI hiện "—"). */
export function passRate(p: AssignmentsSummary['pass']): number | null {
  return p.graded > 0 ? Math.round((p.passed / p.graded) * 100) : null;
}

/** Tiến độ = mục đã hoàn thành / tổng mục đủ điều kiện (theo loại Admin cho hiển thị). */
export function progressOf(s: Pick<AssignmentsSummary, 'exercises' | 'tests' | 'completed'>, show: { exercises: boolean; tests: boolean } = { exercises: true, tests: true }) {
  const done = (show.exercises ? s.completed.exercises : 0) + (show.tests ? s.completed.tests : 0);
  const total = (show.exercises ? s.exercises : 0) + (show.tests ? s.tests : 0);
  return { done, total, percent: total > 0 ? Math.round((done / total) * 100) : null };
}

export const KIND_LABEL: Record<AssignmentKind, string> = { exercise: 'Bài tập', test: 'Kiểm tra' };
export const STATUS_LABEL: Record<AssignmentStatus, string> = {
  not_started: 'Chưa làm', in_progress: 'Đang làm', completed: 'Đã hoàn thành', overdue: 'Quá hạn', locked: 'Đang khóa',
};

/** Hạn nộp hiển thị theo giờ địa phương của trình duyệt (dữ liệu gốc là giờ server ISO). */
export function formatDue(iso: string, now = new Date()): string {
  const d = new Date(iso);
  const time = d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', hour12: false });
  const day = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((day(d) - day(now)) / 86_400_000);
  if (diff === 0) return `Hôm nay, ${time}`;
  if (diff === 1) return `Ngày mai, ${time}`;
  return `${d.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' })}, ${time}`;
}
/** Hạn trong vòng 24 giờ tới -> nhấn mạnh màu đỏ. */
export const dueSoon = (iso: string, now = Date.now()) => { const t = Date.parse(iso) - now; return t >= 0 && t <= 86_400_000; };
