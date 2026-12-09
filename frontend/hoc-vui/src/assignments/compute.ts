import type { AssignmentItem, AssignmentRecentResult, AssignmentsPage, AssignmentsQuery, AssignmentsSummary } from '../api/types';

/**
 * Logic phía SERVER cho Bài tập & Kiểm tra (mock dùng lại để client/server cùng một định nghĩa).
 * Đầu vào là các mục user ĐƯỢC PHÉP xem (đã lọc quyền ngành/môn) với trạng thái do server tính.
 */

const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();

/** Khớp bộ lọc. Tab và trạng thái kết hợp AND. */
export function matchesQuery(it: AssignmentItem, q: Pick<AssignmentsQuery, 'tab' | 'subjectId' | 'status' | 'q'>): boolean {
  if (q.subjectId && it.subjectId !== q.subjectId) return false;
  switch (q.tab) {
    case 'exercise': if (it.kind !== 'exercise') return false; break;
    case 'test': if (it.kind !== 'test') return false; break;
    case 'completed': if (it.status !== 'completed') return false; break;
    // "Chưa làm" = chưa hoàn thành và còn làm được (chưa làm + đang làm dở)
    case 'todo': if (it.status !== 'not_started' && it.status !== 'in_progress') return false; break;
    case 'overdue': if (it.status !== 'overdue') return false; break;
  }
  if (q.status && it.status !== q.status) return false;
  if (q.q) {
    const needle = norm(q.q.trim());
    if (needle && !norm(`${it.title} ${it.subjectName}`).includes(needle)) return false;
  }
  return true;
}

/** Sắp xếp ổn định: mới nhất theo publishedAt; hạn gần nhất theo dueAt tăng dần, mục không hạn xếp cuối. */
export function sortItems(items: AssignmentItem[], sort: AssignmentsQuery['sort']): AssignmentItem[] {
  const idx = new Map(items.map((x, i) => [x.id, i]));
  const tie = (a: AssignmentItem, b: AssignmentItem) => idx.get(a.id)! - idx.get(b.id)!;
  if (sort === 'due') {
    const t = (x: AssignmentItem) => (x.dueAt ? Date.parse(x.dueAt) : Infinity);
    return [...items].sort((a, b) => t(a) - t(b) || tie(a, b));
  }
  return [...items].sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt) || tie(a, b));
}

/** Lọc + sắp xếp + phân trang. Trang vượt quá -> trang cuối có dữ liệu (total đúng theo bộ lọc). */
export function queryAssignments(all: AssignmentItem[], q: AssignmentsQuery): AssignmentsPage {
  const size = Math.max(1, Math.min(50, Math.floor(q.pageSize) || 5));
  const filtered = sortItems(all.filter((x) => matchesQuery(x, q)), q.sort);
  const pages = Math.max(1, Math.ceil(filtered.length / size));
  const page = Math.min(Math.max(1, Math.floor(q.page) || 1), pages);
  return { items: filtered.slice((page - 1) * size, page * size), total: filtered.length, page, pageSize: size };
}

export interface SummaryInput {
  programId: string;
  subjectId: string | null;
  subjects: { id: string; name: string }[];
  items: AssignmentItem[];
  capabilities: AssignmentsSummary['capabilities'];
  links: AssignmentsSummary['links'];
  /** Tổng xu nhận từ làm bài theo ledger (đã lọc phạm vi). null = chưa có ledger. */
  coinsEarned: number | null;
  /** Kết quả các lượt đã chấm (mới nhất trước) trong phạm vi. */
  recent: AssignmentRecentResult[];
  now: number;
}

/**
 * KPI theo phạm vi ngành/môn:
 * - Số hoàn thành = số MỤC (lesson + mode) có trạng thái completed, không đếm số lượt thử.
 * - Tỷ lệ đạt = mục có kết quả passed=true / mục có kết quả passed≠null.
 * - Sắp đến hạn: chỉ khi có cơ chế deadline; mục chưa hoàn thành, hạn ≥ now, tăng dần, tối đa 3.
 */
export function buildAssignmentsSummary(i: SummaryInput): AssignmentsSummary {
  const scoped = i.subjectId ? i.items.filter((x) => x.subjectId === i.subjectId) : i.items;
  const ex = scoped.filter((x) => x.kind === 'exercise');
  const te = scoped.filter((x) => x.kind === 'test');
  const graded = scoped.filter((x) => x.result && x.result.passed !== null);
  const upcoming = i.capabilities.deadlines
    ? scoped
        .filter((x) => x.dueAt && x.status !== 'completed' && x.status !== 'locked' && Date.parse(x.dueAt) >= i.now)
        .sort((a, b) => Date.parse(a.dueAt!) - Date.parse(b.dueAt!))
        .slice(0, 3)
    : [];
  return {
    programId: i.programId,
    subjectId: i.subjectId,
    subjects: i.subjects,
    capabilities: i.capabilities,
    exercises: ex.length,
    tests: te.length,
    completed: { exercises: ex.filter((x) => x.status === 'completed').length, tests: te.filter((x) => x.status === 'completed').length },
    pass: { passed: graded.filter((x) => x.result!.passed).length, graded: graded.length },
    coinsEarned: i.capabilities.coinsLedger ? i.coinsEarned ?? 0 : null,
    upcoming,
    recent: i.recent.slice(0, 3),
    links: i.links,
  };
}
