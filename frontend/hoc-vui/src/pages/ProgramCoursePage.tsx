import { Navigate, useParams } from 'react-router-dom';
import { api, isMockApi } from '../api';
import { useDashboard } from '../layout/Layout';
import { ProgramCourseView } from '../program/ProgramCourseView';
import { tabBySlug } from '../program/tabs';
import { useApp } from '../state/AppState';
import { ErrorBox } from '../ui/States';
import { useAsync } from '../ui/useAsync';
import { CoursesPage } from './CoursesPage';

/**
 * Route /khoa-hoc[/:programId[/:tab]] – trang Khóa học cấp ngành.
 * /khoa-hoc chuyển tới ngành của môn đang chọn; môn chưa thuộc ngành -> giữ trang danh sách bài cũ.
 */
export function ProgramCoursePage() {
  const { programId, tab: slug } = useParams();
  const app = useApp();
  const { program } = useDashboard();
  const overview = useAsync(() => (programId ? api.getProgramOverview(programId) : Promise.resolve(undefined)), [programId]);

  if (!programId) {
    if (!app.subject) return <CourseSkeleton />;
    if (app.subject.programId) return <Navigate to={`/khoa-hoc/${encodeURIComponent(app.subject.programId)}`} replace />;
    return <CoursesPage />;
  }
  const tab = tabBySlug(slug);
  if (!tab) return <Navigate to={`/khoa-hoc/${encodeURIComponent(programId)}`} replace />;
  if (overview.error) return <div className="page"><ErrorBox error={overview.error} onRetry={overview.reload} /></div>;
  const o = overview.data?.program.id === programId ? overview.data : undefined;
  if (!o || !program?.ready || program.id !== programId) return <CourseSkeleton />;

  // Chọn môn trên trang Khóa học = đổi môn hiện tại (trang môn giữ Training/Testing/Thi thử/Câu sai/Lịch sử)
  const select = (id: string) => { if (app.subjects.some((s) => s.id === id)) app.setSubjectId(id); };
  return (
    <ProgramCourseView
      overview={o}
      theme={program.theme}
      tab={tab.key}
      onSelectSubject={select}
      dataNote={isMockApi ? 'Dữ liệu minh họa (mock API) – khi nối backend, số liệu lấy theo tài khoản học sinh.' : undefined}
    />
  );
}

/** Skeleton giữ đúng khung bố cục (không nhảy layout khi dữ liệu về). */
function CourseSkeleton() {
  return (
    <div className="pc-page pc-skeleton" role="status" aria-label="Đang tải khóa học">
      <div className="skeleton pc-sk-hero" />
      <div className="pc-sk-stats">{[0, 1, 2].map((i) => <div key={i} className="skeleton pc-sk-stat" />)}</div>
      <div className="pc-sk-body">
        <div className="pc-sk-grid">{[0, 1, 2, 3, 4, 5].map((i) => <div key={i} className="skeleton pc-sk-card" />)}</div>
        <div className="skeleton pc-sk-side" />
      </div>
    </div>
  );
}
