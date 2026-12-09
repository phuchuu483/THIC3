import { useEffect, useMemo } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { BookOpen } from 'lucide-react';
import { api, isMockApi } from '../api';
import { useDashboard } from '../layout/Layout';
import { ProgramHomeHero, ProgramHomeSkeleton, ProgramHomeView } from '../program/home/ProgramHomeView';
import { arrangeSubjects } from '../program/resolveProgramTheme';
import { useApp } from '../state/AppState';
import { ErrorBox } from '../ui/States';
import { useAsync } from '../ui/useAsync';

/**
 * Route /nganh[/:programId] – Trang chủ cấp ngành.
 * Ngành lấy từ route (hoặc ngành của môn đang chọn); môn/bài lấy từ API. Môn đang chọn phải thuộc ngành:
 * nếu không, tự chọn môn mở đầu tiên theo thứ tự Admin. Số liệu ví/điểm/nhiệm vụ/BXH lấy từ API dashboard hiện có.
 */
export function ProgramHomePage() {
  const { programId } = useParams();
  const app = useApp();
  const { dashboard, error, reload, loading, home } = useDashboard();
  const overview = useAsync(() => (programId ? api.getProgramOverview(programId) : Promise.resolve(undefined)), [programId]);
  const o = overview.data?.program.id === programId ? overview.data : undefined;
  const subjects = useMemo(
    () => (o && home ? arrangeSubjects(o.subjects.filter((s) => s.access === 'open'), home.course) : []),
    [o, home],
  );
  const inProgram = !!app.subject && subjects.some((s) => s.id === app.subject!.id);
  const { setSubjectId } = app;
  const firstId = subjects.find((s) => app.subjects.some((x) => x.id === s.id))?.id;

  useEffect(() => {
    if (o && !inProgram && firstId) setSubjectId(firstId);
  }, [o, inProgram, firstId, setSubjectId]);

  if (!programId) {
    if (!app.subject) return <ProgramHomeSkeleton />;
    if (app.subject.programId) return <Navigate to={`/nganh/${encodeURIComponent(app.subject.programId)}`} replace />;
    return <Navigate to="/" replace />;
  }
  if (overview.error) return <div className="page"><ErrorBox error={overview.error} onRetry={overview.reload} /></div>;
  if (error) return <div className="page"><ErrorBox error={error} onRetry={reload} /></div>;
  if (!o || !home?.ready || home.id !== programId) return <ProgramHomeSkeleton />;

  // Ngành chưa có môn khả dụng: không mượn số liệu của môn ngành khác
  if (!subjects.length) {
    return (
      <div className="ph-page">
        <ProgramHomeHero program={o.program} user={app.user} home={home.home} course={home.course} />
        <div className="card ph-empty" role="status">
          <BookOpen aria-hidden />
          <p><b>Ngành này chưa có môn học khả dụng.</b><br />Môn học sẽ xuất hiện khi được xuất bản và bạn có quyền truy cập.</p>
          <Link to="/mon-hoc" className="btn btn--ghost btn--sm">Về trang môn học</Link>
        </div>
      </div>
    );
  }
  if (!inProgram || !dashboard || !app.subject) return <ProgramHomeSkeleton />;

  return (
    <ProgramHomeView
      program={o.program}
      course={home.course}
      subjects={subjects}
      subject={app.subject}
      onSubjectChange={(id) => { if (app.subjects.some((s) => s.id === id)) app.setSubjectId(id); }}
      d={dashboard}
      user={app.user}
      home={home.home}
      busy={loading}
      dataNote={isMockApi ? 'Dữ liệu minh họa (mock API) – khi nối backend, số liệu lấy theo tài khoản học sinh.' : undefined}
    />
  );
}
