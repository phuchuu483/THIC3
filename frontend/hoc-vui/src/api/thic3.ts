/**
 * Adapter nối giao diện Học vui với backend THIC3 (api.mjs: Node + SQLite local, Cloudflare D1 khi deploy).
 *
 * Ánh xạ dữ liệu:
 *   Ngành (majors)      -> Program   (id = alias Học vui nếu khớp, vd. prog_logistics; ngược lại m<id>)
 *   Môn (courses)       -> Subject   (id = alias Học vui nếu khớp, vd. sub_wh; ngược lại c<id>)
 *   Bài (chia theo size) -> Lesson   (id = <subjectId>_l<số bài>; Thi thử = <subjectId>_thi-thu)
 *   Lượt làm (attempts) -> AttemptSession / AttemptResult (id = id lượt của THIC3)
 *   training -> Bài tập, testing -> Kiểm tra, mock -> Thi thử (mock_exam)
 *
 * Phần THIC3 chưa có trong database (xu, nhiệm vụ, huy hiệu, bảng xếp hạng khi môn chưa bật, cửa hàng, ví,
 * chứng nhận) là DỮ LIỆU ẢO lấy từ mock trong trình duyệt – sẽ thay bằng API thật sau.
 * Cấu hình giao diện (theme môn, theme ngành, bản nháp, lịch sử phiên bản) lưu trong database THIC3: /api/ui-themes, /api/admin/ui-themes.
 * Id alias giúp theme đã cấu hình cho môn/ngành Học vui (Logistics, IC3) áp đúng vào dữ liệu THIC3.
 */
import { buildAssignmentsSummary, queryAssignments } from '../assignments/compute';
import { buildProgramOverview } from '../program/overview';
import { createMockClient } from './mock';
import { PROGRAM_THEME_PACKS } from '../program/programThemes';
import type { ProgramThemeConfig, ProgramThemeDraft } from '../program/types';
import { validateProgramThemeConfig } from '../program/validateProgramTheme';
import { THEME_PACKS } from '../theme/themePacks';
import type { SubjectThemeConfig, SubjectThemeDraft } from '../theme/types';
import { validateThemeConfig } from '../theme/validate';
import type {
  ApiClient, AssignmentItem, AssignmentRecentResult, AttemptAnswer, AttemptEntry, AttemptMode, AttemptModeOption, AttemptPolicy,
  AttemptQuestion, AttemptResult, AttemptSaveResult, AttemptSession, Dashboard, FeatureFlags, Lesson, Program, ProgramModuleKey, Subject, User,
} from './types';
import { ApiError } from './types';

// ---------------- Kiểu dữ liệu THIC3 (xem frontend/types.ts của THIC3) ----------------
type TMode = 'training' | 'testing' | 'mock';
interface TUser { id: number; username: string; first: string; last: string; role: 'admin' | 'user' }
interface TCourse { id: number; name: string; major: number; majorName: string }
interface TLesson { number: number; count: number; best: number; completed: boolean; tested: boolean; pending: TMode[] }
interface THome {
  ranking?: { name: string; score: number }[];
  course: { id: number; name: string; size: number; testing_seconds: number | null; mock_minutes: number | null };
  lessons: TLesson[];
  wrong: { lesson: number; total: number }[];
  calendar: Record<string, number>;
  bank: number;
  mockPending: boolean;
  stats: { count: number; completionPercent: number; studyHours: number };
}
interface TSummary {
  id: number; course: number; lesson: number | null; mode: TMode; size: number; started: number;
  ended: number | null; correct: number | null; wrong: number | null; percent: number | null; duration: number | null;
}
interface TQuestion {
  id: number; body: string; options: string[]; image?: string; lesson: number;
  interaction?: { kind: 'matrix' | 'select' | 'multi'; rows: string[]; labels: string[]; limit?: number };
  answer?: number; explanation?: string; source?: string;
}
interface TAttempt extends TSummary {
  position: number; questions: TQuestion[]; answers: (number | null)[]; marks: number[];
  version: string; deadline: number | null; serverTime: number; updated?: boolean;
}

/** THIC3: bài được tính "hoàn thành" khi điểm Kiểm tra cao nhất từ 90%. */
const PASS_PERCENT = 90;
const DEFAULT_TESTING_SECONDS = 90;
const DEFAULT_MOCK_MINUTES = 60;
const MOCK_SIZE = 50;
const LABELS = 'ABCDEFGHIJKLMNOP';
const MODE_LABEL: Record<AttemptMode, string> = { training: 'Bài tập', testing: 'Kiểm tra', mock_exam: 'Thi thử', wrong_review: 'Ôn câu sai' };
const toMode = (m: TMode): AttemptMode => (m === 'mock' ? 'mock_exam' : m);
const fromMode = (m: AttemptMode): TMode => {
  if (m === 'mock_exam') return 'mock';
  if (m === 'training' || m === 'testing') return m;
  throw new ApiError(400, 'Chế độ này chưa có trên hệ thống.', 'unsupported_mode');
};
const iso = (t: number) => new Date(t).toISOString();
const enc = encodeURIComponent;
const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd').toLowerCase();
const slugify = (s: string) => norm(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** Id Học vui cho môn THIC3: dùng lại id môn có sẵn theme (kho hàng, IC3 Spark level N). */
function subjectAlias(name: string): { id: string; iconKey: string; assetKey?: string } | null {
  const n = norm(name);
  const ic3 = /ic3.*level\s*(\d+)/.exec(n);
  if (ic3) return { id: `sub_ic3s_${ic3[1]}`, iconKey: 'computer', assetKey: 'ic3-spark' };
  if (n.includes('ic3')) return { id: 'sub_ic3s_1', iconKey: 'computer', assetKey: 'ic3-spark' };
  if (n.includes('kho')) return { id: 'sub_wh', iconKey: 'warehouse', assetKey: 'warehouse-management' };
  return null;
}
function programAlias(name: string): string | null {
  const n = norm(name);
  if (n.includes('logi')) return 'prog_logistics';
  if (n.includes('ic3') || n.includes('tin hoc') || n.startsWith('thqt')) return 'prog_ic3';
  return null;
}

/**
 * Chủ đề (icon) của bài theo thứ tự, giống bộ bài học của Học vui: THIC3 chia bài theo số câu nên chưa có chủ đề riêng.
 * Bài thứ n dùng chủ đề thứ n (lặp lại khi môn có nhiều bài hơn). Môn khác dùng icon chung (book).
 */
const LESSON_TOPICS: [RegExp, string[]][] = [
  [/^sub_ic3s_/, ['computer-basics', 'word-processing', 'spreadsheets', 'presentations', 'internet-safety', 'file-management']],
  [/^sub_wh$/, ['inbound', 'outbound', 'stocktake', 'sku', 'racking', 'safety', 'tracking', 'transport']],
];
function lessonTopic(subjectId: string, lesson: number | null): string {
  const list = lesson === null ? undefined : LESSON_TOPICS.find(([re]) => re.test(subjectId))?.[1];
  return list ? list[(lesson! - 1) % list.length] : 'book';
}

/** Đáp án dạng bảng/nhiều lựa chọn của THIC3 được lưu thành mã "0,2,1" -> chữ dễ đọc. */
function optionText(q: TQuestion, i: number): string {
  const code = q.options[i] ?? '';
  const spec = q.interaction;
  if (!spec) return code;
  return code.split(',').map((v, r) => (spec.kind === 'multi' ? spec.labels[Number(v)] : `${spec.rows[r]} — ${spec.labels[Number(v)]}`)).join('; ');
}

interface Ctx {
  courses: TCourse[];
  subjects: Subject[];
  programs: Program[];
  courseOf: Map<string, TCourse>;
  subjectOfCourse: Map<number, Subject>;
  /** Id Học vui của ngành -> id ngành THIC3 (majors.id). */
  majorOf: Map<string, number>;
}

interface LessonRef { subject: Subject; course: TCourse; lesson: number | null }

const FEATURES: FeatureFlags = { lessons: true, leaderboard: true, pointExchange: true, missions: true, badges: true, activity: true, shop: true };
const PROGRAM_MODULES: Record<ProgramModuleKey, boolean> = {
  subjects: true, roadmap: true, practice: false, assessment: true, resources: false, achievements: true, missions: true, certificate: true,
};
/** Môn có dữ liệu ảo trong mock (xu, cửa hàng, nhiệm vụ…). Môn THIC3 khác mượn dữ liệu ảo của môn kho hàng. */
const DEMO_SUBJECTS = new Set(['sub_wh', 'sub_ic3s_1', 'sub_ic3s_2', 'sub_ic3s_3', 'sub_math']);
const demoId = (subjectId: string) => (DEMO_SUBJECTS.has(subjectId) ? subjectId : 'sub_wh');

const LOGIN_PATH = '/dang-nhap';

/** Lựa chọn giao diện lưu theo trình duyệt (môn đang chọn, Trang chủ ngành gần nhất). Xoá khi đổi tài khoản
 *  để người đăng nhập sau không bị mở môn/ngành của người trước. */
function clearUiChoices() {
  try { for (const k of ['hocvui.subject', 'hocvui.lastProgramHome']) localStorage.removeItem(k); } catch { /* bỏ qua */ }
}

/** POST /api/login của THIC3 (cookie phiên HttpOnly). */
export async function login(username: string, password: string, remember: boolean): Promise<{ role: 'admin' | 'user' }> {
  const res = await fetch('/api/login', {
    method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password, remember }),
  });
  const body = await res.json().catch(() => null) as { error?: string; role?: 'admin' | 'user' } | null;
  if (!res.ok) throw new ApiError(res.status, body?.error ?? 'Không đăng nhập được. Vui lòng thử lại.');
  clearUiChoices();
  return { role: body?.role === 'admin' ? 'admin' : 'user' };
}

/** Đăng xuất rồi về trang đăng nhập. */
export async function logout() {
  await fetch('/api/logout', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: '{}' }).catch(() => undefined);
  clearUiChoices();
  window.location.replace(LOGIN_PATH);
}

export interface Thic3Options {
  /** Gốc API THIC3 (mặc định cùng origin: /api). */
  base?: string;
  /** Trang đăng nhập THIC3 khi chưa đăng nhập / hết phiên. */
  loginUrl?: string;
}

export function createThic3Client(opts: Thic3Options = {}): ApiClient {
  const base = (opts.base ?? '/api').replace(/\/$/, '');
  const loginUrl = opts.loginUrl ?? LOGIN_PATH;
  // Kho dữ liệu ảo trong trình duyệt. Môn/ngành THIC3 được phép lưu theme vào đó (cấu hình giao diện ở trang admin).
  const known = { subjects: new Set<string>(), programs: new Set<string>() };
  const local = createMockClient({ delayMs: 0, knownSubject: (id) => known.subjects.has(id), knownProgram: (id) => known.programs.has(id) });

  function toLogin(): never {
    if (typeof window !== 'undefined' && !window.location.pathname.startsWith(loginUrl)) {
      const here = window.location.pathname + window.location.search;
      window.location.assign(here === '/' ? loginUrl : `${loginUrl}?tiep=${enc(here)}`);
    }
    throw new ApiError(401, 'Bạn cần đăng nhập.', 'unauthorized');
  }

  async function req<T>(path: string, init?: RequestInit & { body?: string }): Promise<T> {
    const res = await fetch(base + path, {
      credentials: 'same-origin',
      ...init,
      headers: { ...(init?.body !== undefined ? { 'Content-Type': 'application/json' } : {}), ...(init?.headers ?? {}) },
    });
    const text = await res.text();
    let body: unknown = null;
    try { body = text ? JSON.parse(text) : null; } catch { /* không phải JSON */ }
    if (!res.ok) {
      if (res.status === 401) toLogin();
      const msg = body && typeof body === 'object' && typeof (body as { error?: unknown }).error === 'string' ? (body as { error: string }).error : text || res.statusText;
      throw new ApiError(res.status, msg, res.status === 404 ? 'not_found' : undefined);
    }
    return body as T;
  }
  const post = <T,>(path: string, data: unknown, method = 'POST') => req<T>(path, { method, body: JSON.stringify(data) });

  // ---------------- Danh mục ngành / môn ----------------
  let ctxP: Promise<Ctx> | null = null;
  const ctx = () => (ctxP ??= req<TCourse[]>('/courses').then(buildCtx).catch((e) => { ctxP = null; throw e; }));

  function buildCtx(courses: TCourse[]): Ctx {
    const used = new Set<string>();
    const programIds = new Map<number, string>();
    const programs: Program[] = [];
    const majorOf = new Map<string, number>();
    for (const c of courses) {
      if (programIds.has(c.major)) continue;
      const alias = programAlias(c.majorName);
      const id = alias && !used.has(alias) ? alias : `m${c.major}`;
      used.add(id);
      programIds.set(c.major, id);
      majorOf.set(id, c.major);
      programs.push({ id, slug: slugify(c.majorName) || id, name: c.majorName });
    }
    const subjects: Subject[] = [];
    const courseOf = new Map<string, TCourse>();
    const subjectOfCourse = new Map<number, Subject>();
    for (const c of courses) {
      const alias = subjectAlias(c.name);
      const id = alias && !used.has(alias.id) ? alias.id : `c${c.id}`;
      used.add(id);
      const s: Subject = {
        id, slug: slugify(c.name) || id, name: c.name, tagline: '', iconKey: alias?.iconKey ?? 'other', category: c.majorName,
        programId: programIds.get(c.major), assetKey: alias?.assetKey, features: FEATURES,
      };
      subjects.push(s);
      courseOf.set(id, c);
      subjectOfCourse.set(c.id, s);
    }
    subjects.forEach((s) => known.subjects.add(s.id));
    programs.forEach((p) => known.programs.add(p.id));
    return { courses, subjects, programs, courseOf, subjectOfCourse, majorOf };
  }

  async function subjectRef(subjectId: string) {
    const c = await ctx();
    const course = c.courseOf.get(subjectId);
    const subject = c.subjects.find((s) => s.id === subjectId);
    if (!course || !subject) throw new ApiError(404, 'Không tìm thấy môn học được cấp quyền.', 'not_found');
    return { c, course, subject };
  }

  const lessonId = (subjectId: string, lesson: number | null) => (lesson === null ? `${subjectId}_thi-thu` : `${subjectId}_l${lesson}`);
  async function lessonRef(id: string): Promise<LessonRef> {
    const m = /^(.+)_(?:l(\d+)|(thi-thu))$/.exec(id);
    if (!m) throw new ApiError(404, 'Không tìm thấy bài học.', 'not_found');
    const { course, subject } = await subjectRef(m[1]);
    return { subject, course, lesson: m[3] ? null : Number(m[2]) };
  }
  // Tên + icon bài do Admin/seed lưu ở hv_lesson_topics (theo môn). Bài chưa có chủ đề hiện "Bài N" và icon theo thứ tự.
  type Topic = { lesson: number; title: string; icon: string };
  const topics = new Map<string, Map<number, Topic>>();
  const topicLoads = new Map<number, Promise<void>>();
  function loadTopics(courseId: number) {
    let p = topicLoads.get(courseId);
    if (!p) {
      p = (async () => {
        const [c, r] = await Promise.all([ctx(), req<{ lessons?: Topic[] }>(`/ui-themes/course/${courseId}`).catch(() => ({ lessons: [] as Topic[] }))]);
        const s = c.subjectOfCourse.get(courseId);
        if (s) topics.set(s.id, new Map((r.lessons ?? []).map((t) => [t.lesson, t])));
      })();
      topicLoads.set(courseId, p);
    }
    return p;
  }
  const topicOf = (subjectId: string, lesson: number | null) =>
    (lesson === null ? undefined : topics.get(subjectId)?.get(lesson)?.icon) || lessonTopic(subjectId, lesson);
  const lessonTitle = (lesson: number | null, subjectId?: string) =>
    lesson === null ? 'Thi thử' : (subjectId && topics.get(subjectId)?.get(lesson)?.title) || `Bài ${lesson}`;

  const home = async (courseId: number) => (await Promise.all([req<THome>(`/courses/${courseId}`), loadTopics(courseId)]))[0];
  const attemptsOf = (courseId: number) => req<TSummary[]>(`/courses/${courseId}/attempts`);

  function lessonsOf(subject: Subject, h: THome): Lesson[] {
    return h.lessons.map((l) => ({
      id: lessonId(subject.id, l.number), order: l.number, title: lessonTitle(l.number, subject.id), iconKey: topicOf(subject.id, l.number), questionCount: l.count,
      status: l.completed ? 'done' : l.tested || l.pending.length ? 'in_progress' : 'not_started',
      progress: l.completed ? 100 : Math.round(l.best),
      href: `/bai-hoc/${enc(lessonId(subject.id, l.number))}`,
    }));
  }
  const progressOf = (h: THome) => ({ lessonsDone: h.lessons.filter((l) => l.completed).length, lessonsTotal: h.lessons.length });
  const testingSeconds = (h: THome, count: number) => count * (h.course.testing_seconds ?? DEFAULT_TESTING_SECONDS);

  // ---------------- Bài tập & Kiểm tra ----------------
  function assignmentItems(subject: Subject, h: THome, atts: TSummary[]): AssignmentItem[] {
    const out: AssignmentItem[] = [];
    for (const l of h.lessons) {
      const id = lessonId(subject.id, l.number);
      const href = `/bai-hoc/${enc(id)}`;
      const baseItem = {
        lessonId: id, subjectId: subject.id, subjectName: subject.name, title: lessonTitle(l.number, subject.id), topicKey: topicOf(subject.id, l.number), coverKey: subject.assetKey,
        questionCount: l.count, publishedAt: iso(Date.UTC(2026, 0, 1) + l.number * 60_000),
      };
      for (const mode of ['training', 'testing'] as const) {
        const mine = atts.filter((a) => a.lesson === l.number && a.mode === mode);
        const active = mine.find((a) => !a.ended);
        const last = mine.filter((a) => a.ended).sort((a, b) => b.ended! - a.ended!)[0];
        const best = mine.filter((a) => a.ended).sort((a, b) => (b.percent ?? 0) - (a.percent ?? 0))[0];
        const shown = mode === 'testing' ? best : last;
        const mHref = `${href}?che-do=${mode}`;
        const item: AssignmentItem = {
          ...baseItem, id: `${id}:${mode}`, kind: mode === 'testing' ? 'test' : 'exercise',
          durationMinutes: mode === 'testing' ? Math.round(testingSeconds(h, l.count) / 60) : null,
          status: active ? 'in_progress' : shown ? 'completed' : 'not_started',
          result: shown ? {
            score: shown.correct ?? 0, maxScore: shown.size,
            passed: mode === 'testing' ? (shown.percent ?? 0) >= PASS_PERCENT : null, at: iso(shown.ended!),
          } : null,
          actions: active ? { resume: mHref } : shown ? { review: `${mHref}&xem-lai=1`, retry: `${mHref}&lam-lai=1` } : { start: mHref },
          retryNote: shown && mode === 'testing' ? `Bài hoàn thành khi điểm Kiểm tra cao nhất từ ${PASS_PERCENT}%.` : undefined,
        };
        out.push(item);
      }
    }
    return out;
  }

  async function programScope(programId: string, subjectId?: string | null) {
    const c = await ctx();
    if (!c.programs.some((p) => p.id === programId)) throw new ApiError(404, 'Không tìm thấy ngành', 'not_found');
    const subs = c.subjects.filter((s) => s.programId === programId);
    const data = await Promise.all(subs.filter((s) => !subjectId || s.id === subjectId).map(async (s) => {
      const course = c.courseOf.get(s.id)!;
      const [h, atts] = await Promise.all([home(course.id), attemptsOf(course.id)]);
      return { s, h, atts };
    }));
    return { c, subs, data };
  }

  // ---------------- Lượt làm bài ----------------
  /** Bản THIC3 mới nhất của từng lượt + version phía client (THIC3 lưu từng thao tác, không có version tăng dần). */
  const cache = new Map<string, { raw: TAttempt; rev: number }>();
  const remember = (raw: TAttempt, rev?: number) => {
    const key = String(raw.id);
    const prev = cache.get(key);
    const entry = { raw, rev: rev ?? prev?.rev ?? 1 };
    cache.set(key, entry);
    return entry;
  };

  function policyFor(raw: TAttempt): AttemptPolicy {
    const mode = toMode(raw.mode);
    if (mode === 'training') {
      return {
        timeLimitSeconds: null, timerScope: null, allowBackNavigation: true, allowPause: false, allowFlag: true, reveal: 'after_submit',
        hints: { enabled: false, costCoins: 0 }, showMaxScore: true, showUnansweredOnSubmit: true, autoSubmitOnExpire: false, reward: null,
        rules: [
          'Mỗi câu chỉ ghi nhận đáp án chọn đầu tiên.',
          'Trả lời hết các câu để hoàn tất bài tập.',
          'Bài làm được tự động lưu sau mỗi lần chọn đáp án.',
        ],
      };
    }
    const limit = raw.deadline ? Math.round((raw.deadline - raw.started) / 1000) : null;
    return {
      timeLimitSeconds: limit, timerScope: limit ? 'attempt' : null, allowBackNavigation: true, allowPause: false, allowFlag: true, reveal: 'after_submit',
      hints: { enabled: false, costCoins: 0 }, showMaxScore: true, showUnansweredOnSubmit: true, autoSubmitOnExpire: true, reward: null,
      rules: [
        ...(limit ? [`Thời gian ${Math.round(limit / 60)} phút tính theo giờ máy chủ; tải lại trang hay đổi tab không dừng đồng hồ.`, 'Hết giờ, bài làm được tự động nộp với các đáp án đã lưu.'] : []),
        'Đáp án và kết quả từng câu hiện sau khi nộp.',
        'Câu làm sai được đưa vào danh sách ôn câu sai.',
      ],
    };
  }

  async function toSession(raw: TAttempt): Promise<AttemptSession> {
    const c = await ctx();
    const subject = c.subjectOfCourse.get(raw.course);
    await loadTopics(raw.course);
    if (!subject) throw new ApiError(404, 'Không tìm thấy môn học được cấp quyền.', 'not_found');
    const { rev } = remember(raw);
    const ended = raw.ended !== null;
    const questions: AttemptQuestion[] = raw.questions.map((q, i) => ({
      id: `q${q.id}`, order: i + 1, type: 'single', prompt: q.body,
      media: q.image ? { kind: 'image', src: q.image, alt: 'Hình minh họa câu hỏi' } : null,
      options: q.options.map((_, j) => ({ id: `o${j}`, label: LABELS[j] ?? String(j + 1), text: optionText(q, j) })),
      points: 1,
      review: ended && q.answer !== undefined ? {
        correctOptionIds: [`o${q.answer}`], explanation: q.explanation || undefined,
        correct: raw.answers[i] === null ? null : raw.answers[i] === q.answer,
      } : undefined,
    }));
    const answers: Record<string, AttemptAnswer> = {};
    raw.answers.forEach((a, i) => { if (a !== null) answers[`q${raw.questions[i].id}`] = { optionIds: [`o${a}`] }; });
    return {
      id: String(raw.id), mode: toMode(raw.mode), modeLabel: MODE_LABEL[toMode(raw.mode)],
      status: !ended ? 'in_progress' : raw.deadline && raw.ended! >= raw.deadline ? 'expired' : 'submitted',
      lessonId: lessonId(subject.id, raw.lesson), lessonTitle: lessonTitle(raw.lesson, subject.id), subjectId: subject.id, subjectName: subject.name,
      programId: subject.programId, questions, answers, flags: raw.marks.map((i) => `q${raw.questions[i]?.id}`).filter((x) => x !== 'qundefined'),
      currentIndex: raw.position, version: rev, startedAt: iso(raw.started), deadlineAt: raw.deadline ? iso(raw.deadline) : null,
      serverNow: iso(raw.serverTime), policy: policyFor(raw), maxScore: raw.questions.length, subjectProgress: null,
    };
  }

  async function toResult(raw: TAttempt): Promise<AttemptResult> {
    if (raw.ended === null) throw new ApiError(409, 'Lượt làm bài chưa nộp.', 'attempt_open');
    const c = await ctx();
    const subject = c.subjectOfCourse.get(raw.course)!;
    const h = await home(raw.course);
    const mode = toMode(raw.mode);
    const id = lessonId(subject.id, raw.lesson);
    const skipped = raw.answers.filter((a) => a === null).length;
    const correct = raw.correct ?? 0;
    const lessons = lessonsOf(subject, h);
    const next = lessons.find((l) => l.order > (raw.lesson ?? 0) && l.status !== 'done') ?? lessons.find((l) => l.status !== 'done' && l.order !== raw.lesson);
    const retryMode = raw.mode === 'mock' ? 'mock_exam' : raw.mode;
    return {
      attemptId: String(raw.id), mode, modeLabel: MODE_LABEL[mode], lessonId: id, lessonTitle: lessonTitle(raw.lesson, subject.id),
      subjectId: subject.id, subjectName: subject.name, status: 'graded',
      score: correct, maxScore: raw.questions.length, correct, wrong: raw.questions.length - correct - skipped, skipped,
      passed: mode === 'training' ? null : (raw.percent ?? 0) >= PASS_PERCENT,
      durationSeconds: Math.max(0, Math.round((raw.ended - raw.started) / 1000)),
      coinsAwarded: 0,
      coinsNote: raw.deadline && raw.ended >= raw.deadline ? 'Hết giờ – bài được tự động nộp.' : undefined,
      submittedAt: iso(raw.ended), subjectProgress: progressOf(h),
      actions: {
        review: `/lam-bai/${enc(String(raw.id))}?xem-lai=1`,
        retry: `/bai-hoc/${enc(id)}?che-do=${retryMode}&lam-lai=1`,
        nextLesson: next ? { href: next.href, title: next.title } : null,
        course: subject.programId ? `/khoa-hoc/${enc(subject.programId)}` : '/khoa-hoc',
      },
    };
  }

  const fetchAttempt = async (id: string) => remember(await req<TAttempt>(`/attempts/${enc(id)}`)).raw;

  /** Ghi các thay đổi so với bản server đang giữ: mỗi câu đổi đáp án/đánh dấu là một PATCH (đúng API hiện có của THIC3). */
  async function pushProgress(id: string, body: { answers: Record<string, AttemptAnswer>; flags: string[]; currentIndex: number }) {
    let raw = cache.get(id)?.raw ?? await fetchAttempt(id);
    let locked = false;
    const flagSet = new Set(body.flags);
    const changes: { index: number; choice?: number; mark?: boolean }[] = [];
    raw.questions.forEach((q, i) => {
      const picked = body.answers[`q${q.id}`]?.optionIds?.[0];
      const choice = picked ? Number(picked.slice(1)) : null;
      const change: { index: number; choice?: number; mark?: boolean } = { index: i };
      if (choice !== null && Number.isInteger(choice) && choice !== raw.answers[i]) {
        if (raw.mode === 'training' && raw.answers[i] !== null) locked = true;
        else change.choice = choice;
      }
      const marked = flagSet.has(`q${q.id}`);
      if (marked !== raw.marks.includes(i)) change.mark = marked;
      if (change.choice !== undefined || change.mark !== undefined) changes.push(change);
    });
    const position = Math.max(0, Math.min(raw.questions.length - 1, body.currentIndex));
    if (!changes.length && position !== raw.position) changes.push({ index: -1 });
    for (const [n, ch] of changes.entries()) {
      if (raw.ended !== null) break;
      const { index, ...rest } = ch;
      const payload = { ...(index >= 0 ? { index, ...rest } : {}), ...(n === changes.length - 1 ? { position } : {}), started: raw.started, version: raw.version };
      const next = await post<TAttempt>(`/attempts/${enc(id)}`, payload, 'PATCH');
      remember(next);
      if (next.updated) {
        // Đề của lượt vừa đổi ở máy chủ (admin sửa/xoá câu) -> tải lại bản mới nhất
        throw new ApiError(409, 'Đề bài vừa được cập nhật trên hệ thống – đã tải bản mới nhất.', 'version_conflict', await toSession(next));
      }
      raw = next;
    }
    return { raw, locked };
  }

  // ---------------- Cấu hình giao diện (database THIC3) ----------------
  // Máy chủ lưu cấu hình theo id môn/ngành của THIC3, không lưu subjectId/programId của Học vui (gắn lại khi đọc).
  type Stored = Record<string, unknown> & { version: number; publishedAt: string | null };
  type StoredDraft = { config: Record<string, unknown>; revision: number; baseVersion: number; savedAt: string; savedBy: string };
  interface ThemeRow { kind: 'course' | 'major'; ref: number; published: Stored | null; draft: StoredDraft | null }
  const asSubject = (c: Stored | null, subjectId: string) => (c ? ({ ...c, subjectId } as unknown as SubjectThemeConfig) : null);
  const asProgram = (c: Stored | null, programId: string) => (c ? ({ ...c, programId } as unknown as ProgramThemeConfig) : null);
  const subjectDraft = (d: StoredDraft | null, subjectId: string): SubjectThemeDraft | null =>
    d && { ...d, config: { ...d.config, subjectId } as unknown as SubjectThemeConfig };
  const programDraft = (d: StoredDraft | null, programId: string): ProgramThemeDraft | null =>
    d && { ...d, config: { ...d.config, programId } as unknown as ProgramThemeConfig };
  async function courseRef(subjectId: string) {
    const ref = (await ctx()).courseOf.get(subjectId)?.id;
    if (ref === undefined) throw new ApiError(404, 'Không tìm thấy môn học', 'not_found');
    return ref;
  }
  async function majorRef(programId: string) {
    const ref = (await ctx()).majorOf.get(programId);
    if (ref === undefined) throw new ApiError(404, 'Không tìm thấy ngành', 'not_found');
    return ref;
  }
  function checkSubject(config: SubjectThemeConfig) {
    const r = validateThemeConfig(config, THEME_PACKS);
    if (!r.ok) throw new ApiError(422, r.errors.join('; '), 'invalid_config');
    return r.value;
  }
  function checkProgram(config: ProgramThemeConfig) {
    const r = validateProgramThemeConfig(config, PROGRAM_THEME_PACKS);
    if (!r.ok) throw new ApiError(422, r.errors.join('; '), 'invalid_config');
    return r.value;
  }
  /** Lỗi 409 của máy chủ -> mã mà UI cấu hình giao diện dùng (draft_conflict / version_conflict). */
  async function conflict<T>(code: string, p: Promise<T>): Promise<T> {
    try { return await p; } catch (e) {
      if (e instanceof ApiError && e.status === 409) throw new ApiError(409, e.message, code);
      throw e;
    }
  }
  async function subjectState(subjectId: string) {
    const s = await req<{ published: Stored | null; draft: StoredDraft | null }>(`/admin/ui-themes/course/${await courseRef(subjectId)}`);
    return { subjectId, published: asSubject(s.published, subjectId), draft: subjectDraft(s.draft, subjectId) };
  }

  return {
    // ---- Phần chưa có trên THIC3: dùng lại mock trong trình duyệt (xu, cửa hàng, theme) ----
    ...local,
    listShop: (id) => local.listShop(demoId(id)),
    purchaseGame: (id, gameId, key) => local.purchaseGame(demoId(id), gameId, key),
    getShopCatalog: (id) => local.getShopCatalog(demoId(id)),
    redeem: (id, r, key) => local.redeem(demoId(id), r, key),
    listWalletTransactions: (id) => local.listWalletTransactions(demoId(id)),

    // ---- Cấu hình giao diện: lưu trong database THIC3 (theo id môn/ngành của THIC3) ----
    async getPublishedTheme(subjectId) {
      const ref = (await ctx()).courseOf.get(subjectId)?.id;
      if (ref === undefined) return null;
      return asSubject((await req<{ published: Stored | null }>(`/ui-themes/course/${ref}`)).published, subjectId);
    },
    async listThemeVersions(subjectId) {
      return (await req<Stored[]>(`/admin/ui-themes/course/${await courseRef(subjectId)}/versions`)).map((v) => asSubject(v, subjectId)!);
    },
    async listAdminThemeSummaries() {
      const [{ subjects, courseOf }, rows] = await Promise.all([ctx(), req<ThemeRow[]>('/admin/ui-themes')]);
      return subjects.map((s) => {
        const row = rows.find((r) => r.kind === 'course' && r.ref === courseOf.get(s.id)?.id);
        return { subjectId: s.id, published: asSubject(row?.published ?? null, s.id), draft: subjectDraft(row?.draft ?? null, s.id) };
      });
    },
    getAdminThemeState: async (subjectId) => subjectState(subjectId),
    async saveThemeDraft(config, expectedRevision) {
      const ref = await courseRef(config.subjectId);
      const value = checkSubject(config);
      const d = await conflict('draft_conflict', post<StoredDraft>(`/admin/ui-themes/course/${ref}/draft`, { config: value, expectedRevision }, 'PUT'));
      return subjectDraft(d, config.subjectId)!;
    },
    async discardThemeDraft(subjectId) { await post(`/admin/ui-themes/course/${await courseRef(subjectId)}/draft`, {}, 'DELETE'); },
    async publishTheme(config, expectedVersion) {
      const ref = await courseRef(config.subjectId);
      const value = checkSubject(config);
      return asSubject(await conflict('version_conflict', post<Stored>(`/admin/ui-themes/course/${ref}/publish`, { config: value, expectedVersion })), config.subjectId)!;
    },
    async rollbackTheme(subjectId, toVersion, expectedVersion) {
      const ref = await courseRef(subjectId);
      return asSubject(await conflict('version_conflict', post<Stored>(`/admin/ui-themes/course/${ref}/rollback`, { toVersion, expectedVersion })), subjectId)!;
    },
    async cloneThemeConfig(fromSubjectId, targets) {
      const src = await subjectState(fromSubjectId);
      const from = src.draft?.config ?? src.published;
      if (!from) throw new ApiError(409, 'Môn nguồn chưa có cấu hình để nhân bản', 'nothing_to_clone');
      const cloned: string[] = [];
      for (const id of new Set(targets)) {
        if (id === fromSubjectId) continue;
        const cur = await subjectState(id);
        // Giữ icon riêng của môn đích; chỉ ghi vào BẢN NHÁP (học viên không bị ảnh hưởng tới khi xuất bản)
        const keepIcon = cur.draft?.config.subjectIcon ?? cur.published?.subjectIcon;
        const config: SubjectThemeConfig = {
          subjectId: id, themeId: from.themeId, shopThemeId: from.shopThemeId ?? null, override: structuredClone(from.override ?? {}),
          customEnabled: from.customEnabled, features: from.features && { ...from.features }, density: from.density, backgroundVeil: from.backgroundVeil,
          version: 0, publishedAt: null, ...(keepIcon && { subjectIcon: keepIcon }),
        };
        await post(`/admin/ui-themes/course/${await courseRef(id)}/draft`, { config: checkSubject(config), expectedRevision: cur.draft?.revision ?? null }, 'PUT');
        cloned.push(id);
      }
      return { cloned };
    },

    async getPublishedProgramTheme(programId) {
      const ref = (await ctx()).majorOf.get(programId);
      if (ref === undefined) return null;
      return asProgram((await req<{ published: Stored | null }>(`/ui-themes/major/${ref}`)).published, programId);
    },
    async getAdminProgramThemeState(programId) {
      const s = await req<{ published: Stored | null; draft: StoredDraft | null }>(`/admin/ui-themes/major/${await majorRef(programId)}`);
      return { programId, published: asProgram(s.published, programId), draft: programDraft(s.draft, programId) };
    },
    async saveProgramThemeDraft(config, expectedRevision) {
      const ref = await majorRef(config.programId);
      const value = checkProgram(config);
      const d = await conflict('draft_conflict', post<StoredDraft>(`/admin/ui-themes/major/${ref}/draft`, { config: value, expectedRevision }, 'PUT'));
      return programDraft(d, config.programId)!;
    },
    async discardProgramThemeDraft(programId) { await post(`/admin/ui-themes/major/${await majorRef(programId)}/draft`, {}, 'DELETE'); },
    async publishProgramTheme(config, expectedVersion) {
      const ref = await majorRef(config.programId);
      const value = checkProgram(config);
      return asProgram(await conflict('version_conflict', post<Stored>(`/admin/ui-themes/major/${ref}/publish`, { config: value, expectedVersion })), config.programId)!;
    },
    async listProgramThemeVersions(programId) {
      return (await req<Stored[]>(`/admin/ui-themes/major/${await majorRef(programId)}/versions`)).map((v) => asProgram(v, programId)!);
    },
    async rollbackProgramTheme(programId, toVersion, expectedVersion) {
      const ref = await majorRef(programId);
      return asProgram(await conflict('version_conflict', post<Stored>(`/admin/ui-themes/major/${ref}/rollback`, { toVersion, expectedVersion })), programId)!;
    },

    async getMe(): Promise<User> {
      const s = await req<{ user: TUser | null }>('/session');
      if (!s.user) toLogin();
      const u = s.user;
      return {
        id: String(u.id), name: u.first || u.username, role: u.role === 'admin' ? 'admin' : 'student',
        roleLabel: u.role === 'admin' ? 'Quản trị viên' : 'Học viên', avatarUrl: null, level: 1, levelProgress: 0,
      };
    },

    listSubjects: async () => (await ctx()).subjects,

    async getDashboard(subjectId) {
      const { course, subject } = await subjectRef(subjectId);
      const [h, atts] = await Promise.all([home(course.id), attemptsOf(course.id)]);
      const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' });
      const endedToday = atts.filter((a) => a.ended && new Date(a.ended).toLocaleDateString('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' }) === today);
      let streak = 0;
      for (let d = new Date(); ; d.setDate(d.getDate() - 1)) {
        const key = d.toLocaleDateString('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' });
        if (h.calendar[key]) streak++;
        else if (streak || key !== today) break;
        if (streak > 366) break;
      }
      const ranking = h.ranking ?? [];
      // Dữ liệu ảo cho phần THIC3 chưa có: xu, điểm quy đổi, nhiệm vụ, huy hiệu, cửa hàng (và bảng xếp hạng khi môn chưa bật)
      const demo = await local.getDashboard(demoId(subjectId));
      const d: Dashboard = {
        coins: demo.coins, points: demo.points, exchange: demo.exchange, lastExchange: demo.lastExchange,
        streakDays: streak,
        studyMinutesToday: Math.round(endedToday.reduce((t, a) => t + (a.ended! - a.started), 0) / 60_000),
        lessons: lessonsOf(subject, h),
        leaderboard: ranking.length ? {
          top: ranking.map((r, i) => ({ userId: `r${i}`, name: r.name, rank: i + 1, coins: r.score })),
          me: null, metric: 'points', scopeLabel: subject.name,
        } : demo.leaderboard,
        missions: demo.missions, badges: demo.badges,
        activity: !atts.some((a) => a.ended) ? demo.activity : atts.filter((a) => a.ended).slice(0, 6).map((a) => ({
          id: String(a.id), kind: a.mode === 'training' ? 'exercise' : 'test',
          title: `${MODE_LABEL[toMode(a.mode)]}: ${lessonTitle(a.lesson, subject.id)} (${a.correct ?? 0}/${a.size})`, at: iso(a.ended!), coins: 0,
        })),
        shopPreview: demo.shopPreview,
      };
      return d;
    },

    // ---- Ngành & Khóa học ----
    listPrograms: async () => (await ctx()).programs,
    listAdminProgramSubjects: async (programId) => (await ctx()).subjects.filter((s) => s.programId === programId),

    async getProgramOverview(programId) {
      const { c, data } = await programScope(programId);
      const minutes = data.reduce((t, x) => t + x.h.stats.studyHours * 60, 0);
      return buildProgramOverview({
        program: c.programs.find((p) => p.id === programId)!,
        subjects: data.map((x) => x.s),
        lessonsBySubject: Object.fromEntries(data.map((x) => [x.s.id, lessonsOf(x.s, x.h)])),
        modules: PROGRAM_MODULES,
        studyMinutes: Math.round(minutes),
        // Dữ liệu ảo: THIC3 chưa có nhiệm vụ / chứng nhận
        missions: (await local.getDashboard(demoId(data[0]?.s.id ?? 'sub_wh'))).missions,
        certificate: {
          status: 'not_available', title: 'Chứng nhận khóa học',
          description: 'Hoàn thành toàn bộ các môn học của ngành để nhận Chứng nhận hoàn thành. Hệ thống chưa phát hành chứng nhận.',
        },
      });
    },

    async listAssignments(programId, query) {
      const { data } = await programScope(programId, query.subjectId);
      return queryAssignments(data.flatMap((x) => assignmentItems(x.s, x.h, x.atts)), query);
    },

    async getAssignmentsSummary(programId, subjectId) {
      const { subs, data } = await programScope(programId, subjectId);
      const items = data.flatMap((x) => assignmentItems(x.s, x.h, x.atts));
      const recent: AssignmentRecentResult[] = data
        .flatMap((x) => x.atts.filter((a) => a.ended && a.mode !== 'mock').map((a) => ({ a, s: x.s })))
        .sort((p, q) => q.a.ended! - p.a.ended!)
        .map(({ a, s }) => ({
          id: String(a.id), kind: a.mode === 'testing' ? 'test' : 'exercise', title: `${lessonTitle(a.lesson, s.id)} – ${s.name}`,
          score: a.correct ?? 0, maxScore: a.size, passed: a.mode === 'testing' ? (a.percent ?? 0) >= PASS_PERCENT : null, at: iso(a.ended!),
          href: `/lam-bai/${enc(String(a.id))}/ket-qua`,
        }));
      const mockSubject = data.find((x) => x.h.bank > 0)?.s;
      return buildAssignmentsSummary({
        programId, subjectId: subjectId ?? null, subjects: subs.map((s) => ({ id: s.id, name: s.name })), items,
        capabilities: { deadlines: false, resume: true, coinsLedger: false },
        links: mockSubject ? { mockExam: `/bai-hoc/${enc(lessonId(mockSubject.id, null))}?che-do=thi-thu` } : {},
        coinsEarned: null, recent, now: Date.now(),
      });
    },

    // ---- Làm bài ----
    async getAttemptEntry(id) {
      const ref = await lessonRef(id);
      const [h, atts] = await Promise.all([home(ref.course.id), attemptsOf(ref.course.id)]);
      const mine = atts.filter((a) => a.lesson === ref.lesson);
      const opt = (mode: TMode, questionCount: number, timeLimitSeconds: number | null, description: string): AttemptModeOption => {
        const ofMode = mine.filter((a) => a.mode === mode);
        return {
          mode: toMode(mode), label: MODE_LABEL[toMode(mode)], description, questionCount, timeLimitSeconds, rewardCoins: null,
          activeAttemptId: ofMode.find((a) => !a.ended) ? String(ofMode.find((a) => !a.ended)!.id) : null,
          lastSubmittedAttemptId: ofMode.filter((a) => a.ended).sort((a, b) => b.ended! - a.ended!)[0]?.id.toString() ?? null,
          canStart: questionCount > 0,
          lockedReason: questionCount > 0 ? undefined : 'Bài này chưa có câu hỏi đang mở.',
        };
      };
      let modes: AttemptModeOption[];
      if (ref.lesson === null) {
        const minutes = h.course.mock_minutes ?? DEFAULT_MOCK_MINUTES;
        modes = [opt('mock', Math.min(MOCK_SIZE, h.bank), minutes * 60, `Đề ngẫu nhiên từ toàn bộ ngân hàng câu hỏi của môn, làm trong ${minutes} phút.`)];
      } else {
        const l = h.lessons.find((x) => x.number === ref.lesson);
        if (!l) throw new ApiError(404, 'Không tìm thấy bài học.', 'not_found');
        const secs = testingSeconds(h, l.count);
        modes = [
          opt('training', l.count, null, 'Luyện tập không giới hạn thời gian, xem đáp án và giải thích sau khi hoàn tất.'),
          opt('testing', l.count, secs, `Làm trong ${Math.round(secs / 60)} phút, tự nộp khi hết giờ. Đạt từ ${PASS_PERCENT}% để hoàn thành bài.`),
        ];
      }
      const entry: AttemptEntry = {
        lessonId: id, lessonTitle: lessonTitle(ref.lesson, ref.subject.id), subjectId: ref.subject.id, subjectName: ref.subject.name,
        programId: ref.subject.programId, topicKey: topicOf(ref.subject.id, ref.lesson), modes, subjectProgress: progressOf(h),
      };
      return entry;
    },

    async startAttempt(id, mode) {
      const ref = await lessonRef(id);
      const tMode = fromMode(mode);
      if ((tMode === 'mock') !== (ref.lesson === null)) throw new ApiError(400, 'Chế độ này không áp dụng cho bài học.', 'unsupported_mode');
      const raw = await post<TAttempt>('/attempts', { course: ref.course.id, mode: tMode, ...(ref.lesson !== null ? { lesson: ref.lesson } : {}) });
      remember(raw, 1);
      return toSession(raw);
    },

    getAttempt: async (id) => toSession(await fetchAttempt(id)),

    async saveAttemptProgress(id, body): Promise<AttemptSaveResult> {
      const entry = cache.get(id);
      if (entry?.raw.ended != null) throw new ApiError(409, 'Lượt làm bài đã nộp, không thể lưu thêm.', 'attempt_closed', await toSession(entry.raw));
      const { raw, locked } = await pushProgress(id, body);
      if (raw.ended !== null) throw new ApiError(409, 'Đã hết thời gian làm bài – bài đã được tự động nộp.', 'attempt_closed', await toSession(raw));
      const rev = body.baseVersion + 1;
      remember(raw, rev);
      if (locked) throw new ApiError(409, 'Chế độ Bài tập chỉ ghi nhận đáp án đầu tiên của mỗi câu.', 'version_conflict', await toSession(raw));
      return { version: rev, savedAt: iso(raw.serverTime), serverNow: iso(raw.serverTime), deadlineAt: raw.deadline ? iso(raw.deadline) : null };
    },

    async submitAttempt(id, body) {
      let { raw } = await pushProgress(id, body);
      if (raw.ended === null) raw = remember(await post<TAttempt>(`/attempts/${enc(id)}/submit`, { started: raw.started, version: raw.version })).raw;
      if (raw.updated) raw = await fetchAttempt(id);
      return toResult(raw);
    },

    getAttemptResult: async (id) => toResult(await fetchAttempt(id)),

    requestHint: async () => { throw new ApiError(400, 'Hệ thống chưa hỗ trợ gợi ý.', 'not_available'); },
  };
}
