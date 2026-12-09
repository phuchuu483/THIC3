import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { api, ApiError, type AttemptAnswer, type AttemptResult, type AttemptSession } from '../api';
import { createAutosaver, type Autosaver, type SaveStatus } from './autosave';
import { canNavigate, remainingMs, serverOffset, toggleOption } from './resolveAttempt';

const CHANNEL = 'hocvui-attempt';
const keyStore = (k: string) => {
  try {
    const v = sessionStorage.getItem(k);
    if (v) return v;
    const n = crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    sessionStorage.setItem(k, n);
    return n;
  } catch { return `${k}-${Date.now()}`; }
};

export interface SaveInfo { status: SaveStatus; savedAt?: string; error?: string }

/**
 * Phiên làm bài phía client: khôi phục đáp án + câu hiện tại từ server, lưu nháp tuần tự có version,
 * đồng bộ lại khi quay lại tab / có mạng / tab khác lưu, đồng hồ theo giờ server, nộp bài idempotent.
 */
export function useAttemptSession(attemptId: string | undefined) {
  const [session, setSession] = useState<AttemptSession | null>(null);
  const [answers, setAnswers] = useState<Record<string, AttemptAnswer>>({});
  const [flags, setFlags] = useState<string[]>([]);
  const [current, setCurrent] = useState(0);
  const [save, setSave] = useState<SaveInfo>({ status: 'idle' });
  const [offset, setOffset] = useState(0);
  const [error, setError] = useState<Error | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [tick, setTick] = useState(0);
  const saver = useRef<Autosaver | null>(null);
  const live = useRef({ answers, flags, current });
  live.current = { answers, flags, current };
  const channel = useRef<BroadcastChannel | null>(null);

  const adopt = useCallback((s: AttemptSession) => {
    setSession(s);
    setAnswers(s.answers ?? {});
    setFlags(s.flags ?? []);
    setCurrent(Math.max(0, Math.min(s.questions.length - 1, s.currentIndex)));
    setOffset(serverOffset(s.serverNow, Date.now()));
    saver.current?.reset(s.version);
  }, []);

  // Tải phiên + tạo bộ lưu nháp
  useEffect(() => {
    if (!attemptId) return;
    let alive = true;
    setError(null);
    setSession(null);
    api.getAttempt(attemptId).then((s) => {
      if (!alive) return;
      saver.current?.dispose();
      saver.current = s.status === 'in_progress' ? createAutosaver({
        version: s.version,
        save: (body) => api.saveAttemptProgress(attemptId, body),
        onStatus: (status, info) => setSave((p) => ({
          status,
          savedAt: info?.savedAt ?? p.savedAt,
          error: info?.error instanceof Error ? info.error.message : status === 'error' || status === 'retrying' ? p.error : undefined,
        })),
        onConflict: (e) => {
          if (e.data && typeof e.data === 'object') adopt(e.data as AttemptSession);
          // Máy chủ có thể nêu lý do cụ thể (vd. Bài tập chỉ ghi nhận đáp án đầu tiên) – ưu tiên lý do đó
          setNotice(e.message || 'Bài làm vừa được cập nhật ở tab hoặc thiết bị khác – đã tải bản mới nhất.');
        },
        onClosed: (e) => {
          if (e.data && typeof e.data === 'object') adopt(e.data as AttemptSession);
          setNotice(e.message);
        },
        onSaved: (r) => {
          setOffset(serverOffset(r.serverNow, Date.now()));
          channel.current?.postMessage({ id: attemptId, version: r.version });
        },
      }) : null;
      adopt(s);
    }).catch((e) => alive && setError(e));
    return () => { alive = false; saver.current?.dispose(); saver.current = null; };
  }, [attemptId, adopt, tick]);

  /** Đồng bộ với server (giờ, hạn, trạng thái, bản lưu mới hơn từ tab khác). Không ghi đè thay đổi chưa lưu. */
  const resync = useCallback(async () => {
    if (!attemptId || !saver.current) return;
    if (saver.current.dirty) await saver.current.flush();
    try {
      const s = await api.getAttempt(attemptId);
      setOffset(serverOffset(s.serverNow, Date.now()));
      if (s.status !== 'in_progress' || (s.version > (saver.current?.version ?? 0) && !saver.current?.dirty)) {
        adopt(s);
        if (s.status === 'in_progress') setNotice('Đã đồng bộ bài làm mới nhất.');
      } else setSession((p) => (p ? { ...p, deadlineAt: s.deadlineAt, serverNow: s.serverNow } : p));
    } catch { /* mất mạng: giữ trạng thái, thử lại khi online */ }
  }, [attemptId, adopt]);

  useEffect(() => {
    if (!attemptId) return;
    const onVis = () => { if (document.visibilityState === 'visible') void resync(); else void saver.current?.flush(); };
    const onOnline = () => { void saver.current?.flush(); void resync(); };
    const onOffline = () => setSave((p) => (p.status === 'saved' || p.status === 'idle' ? p : { ...p, status: 'offline' }));
    const onHide = () => void saver.current?.flush();
    const onUnload = (e: BeforeUnloadEvent) => { if (saver.current?.dirty) { void saver.current.flush(); e.preventDefault(); e.returnValue = ''; } };
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('focus', onVis);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    window.addEventListener('pagehide', onHide);
    window.addEventListener('beforeunload', onUnload);
    try {
      channel.current = new BroadcastChannel(CHANNEL);
      channel.current.onmessage = (m) => { if (m.data?.id === attemptId) void resync(); };
    } catch { channel.current = null; }
    return () => {
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('focus', onVis);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('pagehide', onHide);
      window.removeEventListener('beforeunload', onUnload);
      channel.current?.close();
      channel.current = null;
      // Rời trang (điều hướng nội bộ): lưu nốt, không huỷ phiên
      void saver.current?.flush();
    };
  }, [attemptId, resync]);

  const open = session?.status === 'in_progress';
  const push = useCallback((next: Partial<typeof live.current>) => {
    const v = { ...live.current, ...next };
    if (next.answers) setAnswers(v.answers);
    if (next.flags) setFlags(v.flags);
    if (next.current !== undefined) setCurrent(v.current);
    saver.current?.update({ answers: v.answers, flags: v.flags, currentIndex: v.current });
  }, []);

  const select = useCallback((qid: string, optionId: string) => {
    const q = session?.questions.find((x) => x.id === qid);
    if (!q || !open) return;
    push({ answers: { ...live.current.answers, [qid]: toggleOption(q, live.current.answers[qid], optionId) } });
  }, [session, open, push]);
  const setText = useCallback((qid: string, text: string) => {
    if (!open) return;
    push({ answers: { ...live.current.answers, [qid]: { text } } });
  }, [open, push]);
  const toggleFlag = useCallback((qid: string) => {
    if (!open || !session?.policy.allowFlag) return;
    const f = live.current.flags;
    push({ flags: f.includes(qid) ? f.filter((x) => x !== qid) : [...f, qid] });
  }, [open, session, push]);
  const goTo = useCallback((i: number) => {
    if (!session) return;
    const total = session.questions.length;
    // Xem lại (đã nộp): điều hướng tự do; đang làm: theo policy
    if (open ? !canNavigate(session.policy, live.current.current, i, total) : i < 0 || i >= total) return;
    if (open) push({ current: i }); else setCurrent(i);
  }, [session, open, push]);

  const submitKey = attemptId ? `hocvui.attempt.submit.${attemptId}` : '';
  const submit = useCallback(async (): Promise<AttemptResult> => {
    if (!attemptId || !session) throw new Error('Chưa tải phiên làm bài');
    setSubmitting(true);
    try {
      await saver.current?.flush();
      const v = live.current;
      const r = await api.submitAttempt(attemptId, { answers: v.answers, flags: v.flags, currentIndex: v.current, baseVersion: saver.current?.version ?? session.version }, keyStore(submitKey));
      saver.current?.dispose();
      channel.current?.postMessage({ id: attemptId, submitted: true });
      return r;
    } finally {
      setSubmitting(false);
    }
  }, [attemptId, session, submitKey]);

  const requestHint = useCallback(async (qid: string) => {
    if (!attemptId || !session) throw new Error('Chưa tải phiên làm bài');
    const r = await api.requestHint(attemptId, qid, { expectedCostCoins: session.policy.hints.costCoins }, keyStore(`hocvui.attempt.hint.${attemptId}.${qid}`));
    setSession((p) => (p ? { ...p, hints: { ...p.hints, [qid]: r.text } } : p));
    return r;
  }, [attemptId, session]);

  const deadlineMs = useMemo(() => (session?.deadlineAt ? Date.parse(session.deadlineAt) : null), [session?.deadlineAt]);
  const remaining = useCallback(() => remainingMs(session?.deadlineAt ?? null, offset, Date.now()), [session?.deadlineAt, offset]);

  return {
    session, answers, flags, current, save, offset, error, notice, submitting, open, deadlineMs,
    select, setText, toggleFlag, goTo, submit, requestHint, remaining, resync,
    clearNotice: () => setNotice(null),
    retrySave: () => void saver.current?.flush(),
    reload: () => setTick((t) => t + 1),
    isConflict: (e: unknown) => e instanceof ApiError && e.status === 409,
  };
}
export type AttemptSessionState = ReturnType<typeof useAttemptSession>;
