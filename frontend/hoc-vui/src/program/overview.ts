import type {
  Lesson, Mission, Program, ProgramAchievement, ProgramCertificate, ProgramContinue, ProgramLessonRef, ProgramModuleKey, ProgramOverview,
  ProgramSubject, ProgramSubjectStatus, Subject,
} from '../api/types';
import { programPercent } from './resolveProgramTheme';

export interface OverviewInput {
  program: Program;
  /** Môn của ngành đã lọc quyền xem + trạng thái xuất bản, theo thứ tự dữ liệu. */
  subjects: (Subject & { access?: 'open' | 'locked' })[];
  /** Bài của từng môn (một truy vấn gộp theo danh sách môn – tránh N+1). */
  lessonsBySubject: Record<string, Lesson[]>;
  modules: Record<ProgramModuleKey, boolean>;
  missions?: Mission[] | null;
  /** Phút học hợp lệ đã gộp (null = hệ thống chưa ghi nhận). */
  studyMinutes?: number | null;
  certificate?: Pick<ProgramCertificate, 'status' | 'title' | 'description'> | null;
  /** Thống kê bổ sung chỉ khi hệ thống có dữ liệu thật. */
  extraStats?: { practices?: number; tests?: number; projects?: number };
}

const ref = (l: Lesson): ProgramLessonRef => ({ id: l.id, order: l.order, title: l.title, status: l.status, href: l.href });

/** Trạng thái môn theo quy tắc hiện có: mọi bài "done" -> hoàn thành; có bài đã/đang học -> đang học. */
export function subjectStatus(lessons: Lesson[]): ProgramSubjectStatus {
  if (lessons.length > 0 && lessons.every((l) => l.status === 'done')) return 'completed';
  if (lessons.some((l) => l.status !== 'not_started' || l.progress > 0)) return 'in_progress';
  return 'not_started';
}

/** Bài tiếp theo: bài đang học dở theo thứ tự, nếu không có thì bài chưa học đầu tiên. */
export function nextLesson(lessons: Lesson[]): Lesson | undefined {
  const sorted = [...lessons].sort((a, b) => a.order - b.order);
  return sorted.find((l) => l.status === 'in_progress') ?? sorted.find((l) => l.status === 'not_started');
}

/**
 * Tổng hợp trang Khóa học (chạy phía server; mock dùng lại để client/server cùng một định nghĩa).
 * - Tiến độ ngành = tổng bài hoàn thành / tổng bài của các môn học sinh được học. Mẫu số 0 -> 0%.
 * - Không lấy trung bình % các môn.
 * - Tiếp tục học: môn mở đầu tiên có bài đang học dở; nếu không có, bài khả dụng đầu tiên theo thứ tự dữ liệu.
 */
export function buildProgramOverview(input: OverviewInput): ProgramOverview {
  const subjects: ProgramSubject[] = input.subjects.map((s, i) => {
    const lessons = [...(input.lessonsBySubject[s.id] ?? [])].sort((a, b) => a.order - b.order);
    const done = lessons.filter((l) => l.status === 'done').length;
    const next = nextLesson(lessons);
    return {
      id: s.id,
      name: s.name + (s.levelLabel ? ` – ${s.levelLabel}` : ''),
      description: s.tagline,
      assetKey: s.assetKey,
      iconKey: s.iconKey,
      order: i,
      status: subjectStatus(lessons),
      lessonsDone: done,
      lessonsTotal: lessons.length,
      progress: programPercent(done, lessons.length),
      access: s.access ?? 'open',
      nextLesson: next ? ref(next) : null,
      lessons: lessons.map(ref),
    };
  });
  const open = subjects.filter((s) => s.access === 'open');
  const lessonsDone = open.reduce((n, s) => n + s.lessonsDone, 0);
  const lessonsTotal = open.reduce((n, s) => n + s.lessonsTotal, 0);
  const percent = programPercent(lessonsDone, lessonsTotal);
  const subjectsCompleted = open.filter((s) => s.status === 'completed').length;

  const pick = open.find((s) => s.nextLesson?.status === 'in_progress') ?? open.find((s) => s.nextLesson);
  const cont: ProgramContinue | null = pick?.nextLesson
    ? { subjectId: pick.id, subjectName: pick.name, lessonId: pick.nextLesson.id, lessonTitle: pick.nextLesson.title, href: pick.nextLesson.href }
    : null;

  // Thành tích suy ra từ dữ liệu tiến độ thật. "5 bài kiểm tra" chỉ có khi hệ thống có dữ liệu bài kiểm tra.
  const started = open.some((s) => s.status !== 'not_started');
  const achievements: ProgramAchievement[] | null = input.modules.achievements
    ? [
        { id: 'course-start', iconKey: 'course-start', title: 'Bắt đầu khóa học', earned: started },
        { id: 'subject-complete', iconKey: 'subject-complete', title: 'Hoàn thành 1 môn học', earned: subjectsCompleted >= 1 },
        ...(input.extraStats?.tests !== undefined ? [{ id: 'five-tests', iconKey: 'five-tests', title: 'Đạt 5 bài kiểm tra', earned: false }] : []),
        { id: 'half-course', iconKey: 'half-course', title: 'Hoàn thành 50% khóa học', earned: lessonsTotal > 0 && percent >= 50 },
      ]
    : null;

  return {
    program: input.program,
    subjects,
    stats: { subjects: subjects.length, lessons: lessonsTotal, ...input.extraStats },
    progress: { lessonsDone, lessonsTotal, percent, subjectsCompleted, subjectsTotal: open.length, studyMinutes: input.studyMinutes ?? null },
    continue: cont,
    modules: input.modules,
    achievements,
    missions: input.modules.missions ? input.missions ?? [] : null,
    certificate: input.modules.certificate && input.certificate ? { ...input.certificate } : null,
  };
}
