import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { api, ApiError, isMockApi, type AttemptMode, type AttemptResult } from '../api';
import { AttemptEntryView, AttemptResultView } from '../attempt/AttemptResultView';
import { AttemptSkeleton, AttemptView, Dialog, HintConfirmDialog, SubmitConfirmDialog } from '../attempt/AttemptView';
import { decideEntry, parseModeParam, resolveAttemptTheme, safeReturnPath } from '../attempt/resolveAttempt';
import { useAttemptSession } from '../attempt/useAttemptSession';
import { useDashboard } from '../layout/Layout';
import { useApp } from '../state/AppState';
import { ErrorBox } from '../ui/States';
import { useAsync } from '../ui/useAsync';

const MOCK_NOTE = 'Dữ liệu minh họa (mock API) – khi nối backend, đề, đáp án, thời hạn và xu do máy chủ quản lý.';
type NavState = { from?: string } | null;

/** Trang nguồn hợp lệ (state.from) > lịch sử trình duyệt > trang Khóa học. Không huỷ phiên khi rời trang. */
function useBack(fallback: string) {
  const navigate = useNavigate();
  const { state } = useLocation();
  const from = safeReturnPath((state as NavState)?.from);
  return useCallback(() => {
    if (from) navigate(from);
    else if (typeof window !== 'undefined' && (window.history.state?.idx ?? 0) > 0) navigate(-1);
    else navigate(fallback);
  }, [from, navigate, fallback]);
}
const courseHref = (programId?: string) => (programId ? `/khoa-hoc/${encodeURIComponent(programId)}` : '/khoa-hoc');

/** Môn của Base Layout (ví xu, theme) = môn của bài đang làm. */
function useSubjectSync(subjectId?: string) {
  const app = useApp();
  const { setSubjectId } = app;
  const has = !!subjectId && app.subjects.some((s) => s.id === subjectId);
  useEffect(() => { if (has && app.subject?.id !== subjectId) setSubjectId(subjectId!); }, [has, subjectId, app.subject?.id, setSubjectId]);
}

function useAttemptThemeCtx() {
  const ctx = useDashboard();
  return { theme: ctx.attempt?.theme ?? resolveAttemptTheme(null), ctx };
}

const keyFor = (k: string) => {
  try {
    const v = sessionStorage.getItem(k);
    if (v) return v;
    const n = crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    sessionStorage.setItem(k, n);
    return n;
  } catch { return `${k}-${Date.now()}`; }
};

/**
 * /bai-hoc/:lessonId – lối vào bài học (route cũ, giữ deep link ?che-do=training|testing&xem-lai=1&lam-lai=1).
 * Mở đúng lượt đang làm; Training bắt đầu khi người dùng đã chọn; Kiểm tra có tính giờ cần bấm "Bắt đầu".
 */
export function LessonEntryPage() {
  const { lessonId = '' } = useParams();
  const [sp] = useSearchParams();
  const navigate = useNavigate();
  const { state } = useLocation();
  const from = safeReturnPath((state as NavState)?.from);
  const { theme } = useAttemptThemeCtx();
  const entry = useAsync(() => api.getAttemptEntry(lessonId), [lessonId]);
  const mode = parseModeParam(sp.get('che-do'));
  const flags = { review: sp.get('xem-lai') === '1', retry: sp.get('lam-lai') === '1' };
  const [busy, setBusy] = useState<AttemptMode | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [decided, setDecided] = useState<{ mode?: AttemptMode; notice?: string } | null>(null);
  const once = useRef<string | null>(null);
  useSubjectSync(entry.data?.subjectId);
  const back = useBack(courseHref(entry.data?.programId));

  const go = useCallback((path: string) => navigate(path, { replace: true, state: from ? { from } : null }), [navigate, from]);
  const start = useCallback(async (m: AttemptMode) => {
    if (!entry.data) return;
    setBusy(m);
    setError(null);
    try {
      const last = entry.data.modes.find((x) => x.mode === m)?.lastSubmittedAttemptId ?? 'none';
      const s = await api.startAttempt(lessonId, m, keyFor(`hocvui.attempt.start.${lessonId}.${m}.${last}`));
      go(`/lam-bai/${encodeURIComponent(s.id)}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Không mở được bài làm');
      setBusy(null);
    }
  }, [entry.data, lessonId, go]);

  useEffect(() => {
    if (!entry.data) return;
    const sig = `${lessonId}|${sp.toString()}`;
    if (once.current === sig) return;
    once.current = sig;
    const d = decideEntry(entry.data, mode, flags);
    if (d.kind === 'open') go(`/lam-bai/${encodeURIComponent(d.attemptId)}`);
    else if (d.kind === 'review') go(`/lam-bai/${encodeURIComponent(d.attemptId)}?xem-lai=1`);
    else if (d.kind === 'start') void start(d.mode);
    else setDecided({ mode: d.mode, notice: d.notice });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entry.data, lessonId, sp]);

  if (entry.error) {
    return (
      <div className="page">
        <ErrorBox error={entry.error} onRetry={entry.reload} />
        <p><Link to="/khoa-hoc" className="btn btn--soft btn--sm"><ArrowLeft size={16} /> Về Khóa học</Link></p>
      </div>
    );
  }
  if (!entry.data || !decided) return <AttemptSkeleton />;
  return (
    <AttemptEntryView
      theme={theme}
      entry={entry.data}
      focus={decided.mode}
      notice={decided.notice}
      busy={busy}
      error={error}
      onBack={back}
      onStart={(m) => void start(m)}
      onOpen={(id) => go(`/lam-bai/${encodeURIComponent(id)}`)}
      onReview={(id) => go(`/lam-bai/${encodeURIComponent(id)}/ket-qua`)}
    />
  );
}

/** /lam-bai/:attemptId – màn hình làm bài (lượt đã nộp + ?xem-lai=1 -> xem lại chỉ đọc). */
export function AttemptPage() {
  const { attemptId = '' } = useParams();
  const [sp] = useSearchParams();
  const navigate = useNavigate();
  const { state } = useLocation();
  const from = safeReturnPath((state as NavState)?.from);
  const { theme, ctx } = useAttemptThemeCtx();
  const a = useAttemptSession(attemptId);
  const s = a.session;
  const reviewing = sp.get('xem-lai') === '1';
  const [confirm, setConfirm] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [hintFor, setHintFor] = useState<string | null>(null);
  const [hintBusy, setHintBusy] = useState(false);
  const [hintError, setHintError] = useState<string | null>(null);
  const [leave, setLeave] = useState(false);
  useSubjectSync(s?.subjectId);
  const back = useBack(courseHref(s?.programId));
  const { setFocus, reload } = ctx;

  // Kiểm tra có tính giờ: thu gọn sidebar để tập trung (Admin tắt được)
  const timed = !!s?.policy.timeLimitSeconds && a.open;
  useEffect(() => { setFocus?.(timed && theme.modules.focusSidebar); return () => setFocus?.(false); }, [timed, theme.modules.focusSidebar, setFocus]);

  const toResult = useCallback((r?: AttemptResult) => {
    reload?.();
    navigate(`/lam-bai/${encodeURIComponent(attemptId)}/ket-qua`, { replace: true, state: { ...(from ? { from } : {}), result: r } });
  }, [attemptId, from, navigate, reload]);

  // Lượt đã nộp/hết giờ (kể cả do tab khác) -> màn hình kết quả, trừ khi đang xem lại
  useEffect(() => { if (s && s.status !== 'in_progress' && !reviewing) toResult(); }, [s, reviewing, toResult]);

  const doSubmit = useCallback(async () => {
    setSubmitError(null);
    try {
      const r = await a.submit();
      setConfirm(false);
      toResult(r);
    } catch (e) {
      // Lỗi mạng: giữ hộp thoại, bấm lại dùng cùng Idempotency-Key -> server trả kết quả đã ghi nếu đã chấm
      setSubmitError(e instanceof ApiError ? e.message : 'Mất kết nối khi nộp bài. Bài làm vẫn được lưu – hãy thử lại.');
    }
  }, [a, toResult]);

  const onExpire = useCallback(() => {
    if (!s) return;
    if (s.policy.autoSubmitOnExpire) void doSubmit();
    else void a.resync();
  }, [s, a, doSubmit]);

  const openHint = useCallback(async (qid: string) => {
    if (!s) return;
    if (s.policy.hints.costCoins > 0) { setHintError(null); setHintFor(qid); return; }
    setHintBusy(true);
    try { await a.requestHint(qid); } catch (e) { setHintError(e instanceof Error ? e.message : 'Không mở được gợi ý'); setHintFor(qid); } finally { setHintBusy(false); }
  }, [s, a]);
  const confirmHint = useCallback(async () => {
    if (!hintFor) return;
    setHintBusy(true);
    setHintError(null);
    try { await a.requestHint(hintFor); reload?.(); setHintFor(null); }
    catch (e) { setHintError(e instanceof Error ? e.message : 'Không mở được gợi ý'); }
    finally { setHintBusy(false); }
  }, [hintFor, a, reload]);

  const onBack = useCallback(() => { if (timed) setLeave(true); else back(); }, [timed, back]);

  if (a.error) {
    const notFound = a.error instanceof ApiError && a.error.status === 404;
    return (
      <div className="page">
        <ErrorBox error={notFound ? new Error('Không tìm thấy lượt làm bài hoặc bạn không có quyền xem lượt này.') : a.error} onRetry={notFound ? undefined : a.reload} />
        <p><Link to="/khoa-hoc" className="btn btn--soft btn--sm"><ArrowLeft size={16} /> Về Khóa học</Link></p>
      </div>
    );
  }
  if (!s || (s.status !== 'in_progress' && !reviewing)) return <AttemptSkeleton />;
  return (
    <>
      <AttemptView
        theme={theme}
        session={s}
        answers={a.answers}
        flags={a.flags}
        current={a.current}
        open={a.open}
        save={a.save}
        notice={a.notice}
        onDismissNotice={a.clearNotice}
        remaining={a.remaining}
        onExpire={onExpire}
        onSelect={a.select}
        onText={a.setText}
        onToggleFlag={a.toggleFlag}
        onGoTo={a.goTo}
        onSubmit={() => { setSubmitError(null); setConfirm(true); }}
        submitting={a.submitting}
        onBack={onBack}
        onRetrySave={a.retrySave}
        onHint={(qid) => void openHint(qid)}
        hintBusy={hintBusy}
        reviewExit={<Link to={`/lam-bai/${encodeURIComponent(attemptId)}/ket-qua`} replace className="at-btn at-btn--primary">Xem kết quả</Link>}
        dataNote={isMockApi ? MOCK_NOTE : undefined}
      />
      {confirm && <SubmitConfirmDialog theme={theme} session={s} answers={a.answers} submitting={a.submitting} error={submitError} onCancel={() => setConfirm(false)} onConfirm={() => void doSubmit()} />}
      {hintFor && <HintConfirmDialog cost={s.policy.hints.costCoins} busy={hintBusy} error={hintError} onCancel={() => setHintFor(null)} onConfirm={() => void confirmHint()} />}
      {leave && (
        <Dialog title="Rời màn hình làm bài?" onClose={() => setLeave(false)} footer={<>
          <button type="button" className="at-btn at-btn--ghost" data-autofocus onClick={() => setLeave(false)}>Ở lại làm bài</button>
          <button type="button" className="at-btn at-btn--primary" onClick={() => { setLeave(false); back(); }}>Rời trang</button>
        </>}>
          <p>Bài làm đã được lưu và lượt làm <b>không bị huỷ</b>. Đồng hồ vẫn tiếp tục chạy theo giờ máy chủ; hết giờ bài sẽ tự động nộp.</p>
        </Dialog>
      )}
    </>
  );
}

/** /lam-bai/:attemptId/ket-qua – kết quả sau khi nộp (đọc lại từ server, không tin dữ liệu client). */
export function AttemptResultPage() {
  const { attemptId = '' } = useParams();
  const { theme, ctx } = useAttemptThemeCtx();
  const res = useAsync(() => api.getAttemptResult(attemptId), [attemptId]);
  useSubjectSync(res.data?.subjectId);
  const back = useBack(res.data?.actions.course ?? '/khoa-hoc');
  const { reload } = ctx;
  // Đồng bộ ví xu (Base Layout) sau khi kết quả được xác nhận
  useEffect(() => { if (res.data) reload?.(); }, [res.data, reload]);
  if (res.error) {
    return (
      <div className="page">
        <ErrorBox error={res.error instanceof ApiError && res.error.status === 404 ? new Error('Không tìm thấy kết quả hoặc bạn không có quyền xem.') : res.error} onRetry={res.reload} />
        <p><Link to="/khoa-hoc" className="btn btn--soft btn--sm"><ArrowLeft size={16} /> Về Khóa học</Link></p>
      </div>
    );
  }
  if (!res.data) return <AttemptSkeleton />;
  return <AttemptResultView theme={theme} r={res.data} onBack={back} dataNote={isMockApi ? MOCK_NOTE : undefined} />;
}
