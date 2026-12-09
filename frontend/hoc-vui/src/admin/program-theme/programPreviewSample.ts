import type { Program, ProgramModuleKey, ProgramOverview, Subject } from '../../api';
import { buildProgramOverview } from '../../program/overview';
import type { ProgramThemePack } from '../../program/types';
import type { AssignmentItem, AssignmentsPage, AssignmentsSummary, AttemptQuestion, AttemptResult, AttemptSession, Dashboard, Lesson } from '../../api';
import type { AssignmentsThemePack } from '../../assignments/types';
import { sampleDashboard } from '../subject-theme/previewSample';
import type { ProgramHomeThemePack } from '../../program/home/types';
import type { ResolvedTheme } from '../../theme/types';

/**
 * Dữ liệu MINH HỌA cho Live Preview Trang chủ ngành: dùng lại mẫu dashboard của Admin, icon bài học/huy hiệu/trò chơi
 * theo khoá của theme trang chủ đang xem (để admin thấy đúng bộ ảnh). Không gọi API, không ghi dữ liệu.
 */
export function sampleHomeDashboard(theme: ResolvedTheme, pack: ProgramHomeThemePack | null): Dashboard {
  const d = sampleDashboard(theme);
  if (!pack) return d;
  const statuses = ['done', 'in_progress', 'in_progress', 'not_started'] as const;
  const lessonKeys = Object.keys(pack.assets.lessons);
  return {
    ...d,
    lessons: lessonKeys.map((k, i) => ({
      id: `ph_l${i + 1}`, order: i + 1, title: `Bài học mẫu ${i + 1}`, iconKey: k, questionCount: 20,
      status: statuses[Math.min(i, 3)], progress: [100, 80, 60][i] ?? 0, href: '#',
    })),
    badges: Object.keys(pack.assets.badges).map((k, i) => ({ id: `ph_b${i}`, title: `Huy hiệu mẫu ${i + 1}`, iconKey: k, earned: i < 2 })),
    shopPreview: Object.keys(pack.assets.games).map((k, i) => ({ id: `ph_g${i}`, iconKey: k, title: `Vật phẩm mẫu ${i + 1}`, description: 'Mô tả minh họa.', priceCoins: 150 + i * 50, owned: false, category: 'games' })),
    leaderboard: { ...d.leaderboard, metric: 'coins_earned' },
  };
}

/**
 * Dữ liệu MINH HỌA cho Live Preview trang Khóa học (gắn nhãn trong UI). Không gọi API ghi, không sinh lượt học/xu/chứng nhận.
 * - "real": môn thật của ngành (chỉ đọc tên/khoá ảnh), tiến độ minh họa.
 * - "example": 6 môn mẫu theo theme.example.json (subjects_examples) để xem bố cục nhiều môn.
 */
export type PreviewDataset = 'real' | 'example';

const EXAMPLE_NAMES: Record<string, [string, string]> = {
  'warehouse-management': ['Quản trị kho hàng và tồn kho', 'Tổ chức, vận hành và kiểm soát kho hiệu quả.'],
  'supply-chain-management': ['Quản lý chuỗi cung ứng', 'Lập kế hoạch, điều phối và tối ưu chuỗi cung ứng.'],
  'transport-forwarding': ['Vận tải và giao nhận hàng hóa', 'Tổ chức vận chuyển, giao nhận và phân phối.'],
  'procurement-suppliers': ['Mua hàng và quản trị nhà cung cấp', 'Lựa chọn, đánh giá và quản lý nhà cung cấp.'],
  'demand-forecasting': ['Dự báo nhu cầu và lập kế hoạch', 'Dự báo nhu cầu, lập kế hoạch tồn kho và cung ứng.'],
  'logistics-technology': ['Ứng dụng công nghệ trong Logistics', 'Ứng dụng CNTT, dữ liệu và tự động hóa trong logistics.'],
};
const SAMPLE_DONE = [6, 5, 3, 2, 1, 0];
const LESSONS_PER_SUBJECT = 8;

function sampleLessons(subjectId: string, i: number): Lesson[] {
  const done = SAMPLE_DONE[i % SAMPLE_DONE.length];
  return Array.from({ length: LESSONS_PER_SUBJECT }, (_, k) => ({
    id: `${subjectId}_pv${k + 1}`, order: k + 1, title: `Bài học mẫu ${k + 1}`, iconKey: 'book', questionCount: 20,
    status: k < done ? 'done' : k === done && done > 0 ? 'in_progress' : 'not_started',
    progress: k < done ? 100 : k === done && done > 0 ? 40 : 0, href: '#',
  }));
}

export function sampleProgramOverview(program: Program, subjects: Subject[], pack: ProgramThemePack | undefined, modules: Record<ProgramModuleKey, boolean>, dataset: PreviewDataset): ProgramOverview {
  const keys = Object.keys(pack?.assets.subjects ?? {});
  const subs: Subject[] = dataset === 'example' && keys.length
    ? keys.map((k) => ({
        id: `example_${k}`, slug: k, name: EXAMPLE_NAMES[k]?.[0] ?? `Môn mẫu (${k})`, tagline: EXAMPLE_NAMES[k]?.[1] ?? 'Mô tả môn mẫu.',
        assetKey: k, programId: program.id, features: { lessons: true, leaderboard: false, pointExchange: false, missions: false, badges: false, activity: false, shop: false },
      }))
    : subjects;
  return buildProgramOverview({
    program,
    subjects: subs,
    lessonsBySubject: Object.fromEntries(subs.map((s, i) => [s.id, sampleLessons(s.id, i)])),
    modules,
    missions: [
      { id: 'pv1', title: 'Hoàn thành 1 bài học (mẫu)', rewardCoins: 10, done: true },
      { id: 'pv2', title: 'Làm 1 bài thực hành (mẫu)', rewardCoins: 20, done: false },
      { id: 'pv3', title: 'Hoàn thành 1 bài kiểm tra (mẫu)', rewardCoins: 30, done: false },
    ],
    studyMinutes: 408,
    certificate: { status: 'not_available', title: 'Chứng nhận khóa học', description: 'Hoàn thành toàn bộ các môn học để nhận Chứng nhận hoàn thành ngành (minh họa).' },
  });
}

/**
 * Dữ liệu MINH HỌA cho Live Preview trang Bài tập & Kiểm tra (gắn nhãn trong UI). Không gọi API, không sinh lượt làm/xu thật.
 * Bật hạn nộp để Admin thấy đủ bố cục (tab Quá hạn, Bài sắp đến hạn); trang học sinh chỉ hiện khi backend hỗ trợ hạn nộp.
 */
export function sampleAssignments(subjects: { id: string; name: string; assetKey?: string }[], pack: AssignmentsThemePack | null, now = Date.now()): { summary: AssignmentsSummary; page: AssignmentsPage } {
  const subs = subjects.length ? subjects : [{ id: 'pv_sub', name: 'Môn học mẫu' }];
  const covers = Object.keys(pack?.assets.covers ?? {});
  const topics = Object.keys(pack?.assets.topics ?? {});
  const H = 3_600_000;
  const plan: [AssignmentItem['kind'], AssignmentItem['status'], number | null][] = [
    ['exercise', 'in_progress', null], ['test', 'not_started', 20 * H], ['exercise', 'not_started', null], ['test', 'not_started', 72 * H], ['exercise', 'completed', null],
  ];
  const items: AssignmentItem[] = plan.map(([kind, status, due], i) => {
    const s = subs[i % subs.length];
    return {
      id: `pv_${i}:${kind}`, kind, lessonId: `pv_${i}`, subjectId: s.id, subjectName: s.name, title: `Bài mẫu ${i + 1}`,
      topicKey: topics[i % Math.max(1, topics.length)], coverKey: covers.length ? covers[i % covers.length] : s.assetKey,
      questionCount: [15, 20, 10, 25, 12][i], durationMinutes: kind === 'test' ? 40 : null, dueAt: due ? new Date(now + due).toISOString() : null,
      status, rewardCoins: kind === 'test' ? 20 : 10, result: status === 'completed' ? { score: 12, maxScore: 12, passed: true, at: new Date(now - 24 * H).toISOString() } : null,
      actions: status === 'completed' ? { review: '#' } : status === 'in_progress' ? { resume: '#' } : { start: '#' }, publishedAt: new Date(now - i * H).toISOString(),
    };
  });
  return {
    page: { items, total: 36, page: 1, pageSize: 5 },
    summary: {
      programId: 'preview', subjectId: null, subjects: subs.map((s) => ({ id: s.id, name: s.name })),
      capabilities: { deadlines: true, resume: true, coinsLedger: true },
      exercises: 24, tests: 12, completed: { exercises: 14, tests: 4 }, pass: { passed: 6, graded: 7 }, coinsEarned: 320,
      upcoming: items.filter((x) => x.dueAt),
      recent: [
        { id: 'pv_r1', kind: 'exercise', title: 'Bài mẫu A', score: 10, maxScore: 10, passed: true, at: new Date(now - 2 * H).toISOString() },
        { id: 'pv_r2', kind: 'test', title: 'Bài mẫu B', score: 18, maxScore: 20, passed: true, at: new Date(now - 26 * H).toISOString() },
        { id: 'pv_r3', kind: 'test', title: 'Bài mẫu C', score: 11, maxScore: 20, passed: false, at: new Date(now - 50 * H).toISOString() },
      ],
      links: { mockExam: '#', wrongAnswers: '#', history: '#' },
    },
  };
}

/**
 * Dữ liệu MINH HỌA cho Live Preview màn hình làm bài + kết quả. Không gọi API, không tạo lượt làm, không phát sinh xu.
 * Nội dung câu hỏi là mẫu trung tính (không phải đề thật); topicKey lấy theo khoá icon của theme đang xem.
 */
export function sampleAttempt(mode: 'training' | 'testing', subjectName: string, topicKeys: string[], now = Date.now()) {
  const topics = topicKeys.length ? topicKeys : ['inbound'];
  const qs: AttemptQuestion[] = Array.from({ length: 8 }, (_, i) => ({
    id: `pv_q${i + 1}`, order: i + 1, type: i === 3 ? 'multiple' : 'single', difficulty: (['easy', 'medium', 'hard'] as const)[i % 3], points: 1,
    topicKey: topics[i % topics.length], hasHint: true,
    prompt: i === 3 ? `Câu hỏi minh họa ${i + 1}: chọn tất cả đáp án đúng.` : `Câu hỏi minh họa ${i + 1} – nội dung đề do ngân hàng câu hỏi trả về.`,
    options: ['A', 'B', 'C', 'D'].map((l) => ({ id: `pv_q${i + 1}_${l}`, label: l, text: `Phương án minh họa ${l}` })),
  }));
  const timed = mode === 'testing';
  const session: AttemptSession = {
    id: 'preview', mode, modeLabel: timed ? 'Kiểm tra' : 'Bài tập', status: 'in_progress', lessonId: 'pv_lesson', lessonTitle: 'Bài học minh họa',
    subjectId: 'pv_sub', subjectName, questions: qs,
    answers: { pv_q1: { optionIds: ['pv_q1_B'] }, pv_q2: { optionIds: ['pv_q2_B'] }, pv_q4: { optionIds: ['pv_q4_A', 'pv_q4_C'] } },
    flags: ['pv_q4'], currentIndex: 1, version: 1, startedAt: new Date(now - 5 * 60_000).toISOString(),
    deadlineAt: timed ? new Date(now + 25 * 60_000).toISOString() : null, serverNow: new Date(now).toISOString(),
    policy: {
      timeLimitSeconds: timed ? 30 * 60 : null, timerScope: timed ? 'attempt' : null, allowBackNavigation: true, allowPause: false, allowFlag: true,
      reveal: 'after_submit', hints: { enabled: !timed, costCoins: 5 }, showMaxScore: true, showUnansweredOnSubmit: true, autoSubmitOnExpire: timed,
      reward: { potentialCoins: timed ? 10 : 3, condition: timed ? 'Đạt từ 80% ở lượt đầu tiên' : 'Hoàn thành bài lần đầu' },
      rules: timed ? ['Quy tắc minh họa: thời gian tính theo giờ máy chủ.', 'Hết giờ bài tự động nộp.', 'Bài làm được tự động lưu.']
        : ['Quy tắc minh họa: có thể quay lại sửa câu trả lời.', 'Bài làm được tự động lưu.'],
    },
    maxScore: 8, subjectProgress: { lessonsDone: 2, lessonsTotal: 8 }, hints: {},
  };
  const result: AttemptResult = {
    attemptId: 'preview', mode, modeLabel: session.modeLabel, lessonId: 'pv_lesson', lessonTitle: 'Bài học minh họa', subjectId: 'pv_sub', subjectName,
    status: 'graded', score: 7, maxScore: 8, correct: 7, wrong: 1, skipped: 0, passed: timed ? true : null, durationSeconds: 754, coinsAwarded: timed ? 10 : 3,
    submittedAt: new Date(now).toISOString(), subjectProgress: { lessonsDone: 3, lessonsTotal: 8 },
    actions: { review: '#', wrongAnswers: '#', retry: timed ? undefined : '#', nextLesson: { href: '#', title: 'Bài học minh họa tiếp theo' }, course: '#' },
  };
  return { session, result };
}
