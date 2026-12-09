import { useCallback, useEffect, useRef, useState } from 'react';
import { api, type AssignmentsPage, type AssignmentsQuery, type AssignmentsSummary } from '../api';

/**
 * Tải danh sách (phân trang server) + summary. Chống response cũ: mỗi lần gọi có số thứ tự và AbortController;
 * kết quả của lượt cũ bị bỏ qua (đổi filter nhanh / gõ tìm kiếm không làm danh sách nhảy ngược).
 * Không polling: chỉ tải khi bộ lọc đổi hoặc bấm Thử lại.
 */
export function useAssignmentsData(programId: string | undefined, query: AssignmentsQuery) {
  const [page, setPage] = useState<AssignmentsPage>();
  const [listError, setListError] = useState<Error>();
  const [listLoading, setListLoading] = useState(false);
  const [summary, setSummary] = useState<AssignmentsSummary>();
  const [summaryError, setSummaryError] = useState<Error>();
  const [tick, setTick] = useState({ list: 0, summary: 0 });
  const listSeq = useRef(0);
  const sumSeq = useRef(0);
  const key = JSON.stringify([programId, query.tab, query.subjectId ?? null, query.status ?? null, query.sort, query.q ?? '', query.page, query.pageSize]);

  useEffect(() => {
    if (!programId) return;
    const seq = ++listSeq.current;
    const ac = new AbortController();
    setListLoading(true);
    setListError(undefined);
    api.listAssignments(programId, query, { signal: ac.signal })
      .then((r) => { if (seq === listSeq.current) setPage(r); })
      .catch((e) => { if (seq === listSeq.current && !ac.signal.aborted) setListError(e instanceof Error ? e : new Error(String(e))); })
      .finally(() => { if (seq === listSeq.current) setListLoading(false); });
    return () => ac.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, tick.list]);

  useEffect(() => {
    if (!programId) return;
    const seq = ++sumSeq.current;
    const ac = new AbortController();
    setSummaryError(undefined);
    api.getAssignmentsSummary(programId, query.subjectId ?? null, { signal: ac.signal })
      .then((r) => { if (seq === sumSeq.current) setSummary(r); })
      .catch((e) => { if (seq === sumSeq.current && !ac.signal.aborted) setSummaryError(e instanceof Error ? e : new Error(String(e))); });
    return () => ac.abort();
  }, [programId, query.subjectId, tick.summary]);

  // Đổi ngành: bỏ dữ liệu ngành cũ (không hiển thị lẫn)
  useEffect(() => { setPage(undefined); setSummary(undefined); }, [programId]);

  const retryList = useCallback(() => setTick((t) => ({ ...t, list: t.list + 1 })), []);
  const retrySummary = useCallback(() => setTick((t) => ({ ...t, summary: t.summary + 1 })), []);
  return {
    page,
    listError, listLoading, retryList,
    summary: summary && summary.programId === programId ? summary : undefined,
    summaryError, retrySummary,
  };
}
