import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Navigate, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { api, isMockApi, type AssignmentsQuery } from '../api';
import { AssignmentsSkeleton, AssignmentsView } from '../assignments/AssignmentsView';
import { moduleOn, parseAssignmentsQuery, sanitizeQuery, SEARCH_DEBOUNCE_MS, writeAssignmentsQuery } from '../assignments/resolveAssignments';
import { useAssignmentsData } from '../assignments/useAssignmentsData';
import { useDashboard } from '../layout/Layout';
import { useApp } from '../state/AppState';
import { ErrorBox } from '../ui/States';
import { useAsync } from '../ui/useAsync';

/**
 * Route /bai-tap[/:programId] – Bài tập & Kiểm tra cấp ngành (gộp hai mục sidebar Bài tập + Kiểm tra).
 * /bai-tap -> ngành của môn đang chọn (giữ query string). Bộ lọc đồng bộ query string (?tab=&mon=&trang-thai=&sap-xep=&q=&trang=).
 * Phiên làm bài vẫn dùng route của module Training/Testing hiện có (href do backend trả), không đổi URL.
 */
export function AssignmentsPage() {
  const { programId } = useParams();
  const { search: rawSearch } = useLocation();
  const navigate = useNavigate();
  const app = useApp();
  const { assignments } = useDashboard();
  const [sp, setSp] = useSearchParams();
  const query = useMemo(() => parseAssignmentsQuery(sp), [sp]);
  const data = useAssignmentsData(programId, query);
  const programs = useAsync(() => api.listPrograms(), []);

  // Tìm kiếm: gõ cập nhật ngay ô nhập, gọi API sau ~250ms (về trang 1). Back/forward đổi q -> đồng bộ lại ô nhập.
  const [search, setSearch] = useState(query.q ?? '');
  const typed = useRef(false);
  useEffect(() => { if (!typed.current) setSearch(query.q ?? ''); }, [query.q]);
  useEffect(() => {
    if (!typed.current) return;
    const t = setTimeout(() => {
      typed.current = false;
      if ((search.trim() || undefined) !== query.q) setSp((cur) => writeAssignmentsQuery(cur, { q: search }), { replace: true });
    }, SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(t);
  }, [search, query.q, setSp]);
  const onSearch = useCallback((v: string) => { typed.current = true; setSearch(v); }, []);
  const onQuery = useCallback((patch: Partial<AssignmentsQuery>) => setSp((cur) => writeAssignmentsQuery(cur, patch)), [setSp]);

  // Bỏ bộ lọc không còn hợp lệ (vd. ?tab=qua-han khi hệ thống chưa có hạn nộp) – thay URL, không thêm lịch sử
  const s = data.summary;
  const at = assignments?.theme;
  useEffect(() => {
    if (!s || !at) return;
    const fix = sanitizeQuery(query, { deadlines: s.capabilities.deadlines, exercises: moduleOn(at, 'exercises'), tests: moduleOn(at, 'tests'), subjects: s.subjects });
    if (fix) setSp((cur) => writeAssignmentsQuery(cur, fix), { replace: true });
  }, [s, at, query, setSp]);
  // Trang vượt quá tổng (vd. sau khi dữ liệu đổi) -> server trả trang cuối; đồng bộ lại URL
  useEffect(() => {
    if (data.page && data.page.page !== query.page) setSp((cur) => writeAssignmentsQuery(cur, { page: data.page!.page }), { replace: true });
  }, [data.page, query.page, setSp]);

  // Môn đang chọn (Base Layout, ví xu) phải thuộc ngành đang xem: nếu không, chọn môn đầu tiên user có
  const { setSubjectId } = app;
  const inProgram = !!s && !!app.subject && s.subjects.some((x) => x.id === app.subject!.id);
  const firstId = s?.subjects.find((x) => app.subjects.some((y) => y.id === x.id))?.id;
  useEffect(() => { if (s && !inProgram && firstId) setSubjectId(firstId); }, [s, inProgram, firstId, setSubjectId]);

  if (!programId) {
    if (!app.subject) return <AssignmentsSkeleton />;
    if (app.subject.programId) return <Navigate to={`/bai-tap/${encodeURIComponent(app.subject.programId)}${rawSearch}`} replace />;
    return <div className="page"><div className="card"><p><b>Môn học hiện tại chưa thuộc ngành nào.</b> Bài tập &amp; Kiểm tra cấp ngành chỉ có cho môn thuộc ngành.</p></div></div>;
  }
  const program = programs.data?.find((p) => p.id === programId);
  if (programs.error) return <div className="page"><ErrorBox error={programs.error} onRetry={programs.reload} /></div>;
  if (programs.data && !program) return <div className="page"><ErrorBox error={new Error('Không tìm thấy ngành hoặc bạn chưa có quyền xem.')} /></div>;
  if (!program || !assignments?.ready || assignments.id !== programId) return <AssignmentsSkeleton />;

  return (
    <AssignmentsView
      program={program}
      programs={programs.data}
      onProgramChange={(id) => navigate(`/bai-tap/${encodeURIComponent(id)}`)}
      theme={assignments.theme}
      summary={data.summary}
      summaryError={data.summaryError}
      onRetrySummary={data.retrySummary}
      page={data.page}
      listLoading={data.listLoading}
      listError={data.listError}
      onRetryList={data.retryList}
      query={query}
      onQuery={onQuery}
      search={search}
      onSearch={onSearch}
      dataNote={isMockApi ? 'Dữ liệu minh họa (mock API) – khi nối backend, bài và kết quả lấy theo tài khoản học sinh.' : undefined}
    />
  );
}

/**
 * Route cũ (mục sidebar "Bài tập" / "Kiểm tra" trước khi gộp) -> /bai-tap với tab tương ứng.
 * Giữ nguyên query string khác (không làm mất tham số cần thiết).
 */
export function LegacyAssignmentsRedirect({ tab }: { tab?: 'bai-tap' | 'kiem-tra' }) {
  const { programId } = useParams();
  const { search } = useLocation();
  const sp = new URLSearchParams(search);
  if (tab && !sp.has('tab')) sp.set('tab', tab);
  const qs = sp.toString();
  return <Navigate to={`/bai-tap${programId ? `/${encodeURIComponent(programId)}` : ''}${qs ? `?${qs}` : ''}`} replace />;
}
