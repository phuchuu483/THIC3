import { ApiError, type AttemptProgressInput, type AttemptSaveResult } from '../api/types';

export type SaveStatus = 'idle' | 'pending' | 'saving' | 'saved' | 'retrying' | 'error' | 'offline' | 'closed';
export type Snapshot = Omit<AttemptProgressInput, 'baseVersion'>;

export interface AutosaverOptions {
  version: number;
  save: (body: AttemptProgressInput) => Promise<AttemptSaveResult>;
  onStatus: (s: SaveStatus, info?: { savedAt?: string; error?: unknown }) => void;
  /** Server có bản mới hơn (tab/thiết bị khác) – dữ liệu đi kèm lỗi là phiên mới nhất. */
  onConflict: (err: ApiError) => void;
  /** Lượt đã đóng (nộp/hết giờ). */
  onClosed: (err: ApiError) => void;
  onSaved?: (r: AttemptSaveResult) => void;
  debounceMs?: number;
  /** Số lần thử lại tự động khi lỗi mạng/5xx. */
  retries?: number;
  backoffMs?: (attempt: number) => number;
  isOnline?: () => boolean;
}

/**
 * Lưu nháp tuần tự: debounce, chỉ MỘT request đang chạy, gửi kèm version (server từ chối dữ liệu cũ -> 409),
 * thay đổi trong lúc đang lưu được gộp và gửi tiếp sau khi request trước xong (không có response đến sai thứ tự).
 * Lỗi mạng: thử lại có giới hạn với backoff, sau đó báo lỗi để người dùng bấm "Thử lại".
 */
export function createAutosaver(o: AutosaverOptions) {
  const debounceMs = o.debounceMs ?? 700;
  const retries = o.retries ?? 3;
  const backoff = o.backoffMs ?? ((n: number) => 1000 * 2 ** n);
  const online = o.isOnline ?? (() => (typeof navigator === 'undefined' ? true : navigator.onLine !== false));
  let version = o.version;
  let latest: Snapshot | null = null;
  let seq = 0;
  let savedSeq = 0;
  let inflight: Promise<void> | null = null;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let closed = false;
  let failures = 0;

  const clear = () => { if (timer) { clearTimeout(timer); timer = null; } };
  const schedule = (ms: number) => { clear(); timer = setTimeout(() => { timer = null; void pump(); }, ms); };

  async function pump(): Promise<void> {
    if (closed || inflight || !latest || savedSeq >= seq) return;
    if (!online()) { o.onStatus('offline'); return; }
    const sending = latest;
    const sentSeq = seq;
    o.onStatus(failures ? 'retrying' : 'saving');
    inflight = (async () => {
      try {
        const r = await o.save({ ...sending, baseVersion: version });
        version = r.version;
        savedSeq = sentSeq;
        failures = 0;
        o.onSaved?.(r);
        o.onStatus(savedSeq >= seq ? 'saved' : 'pending', { savedAt: r.savedAt });
      } catch (e) {
        if (e instanceof ApiError && e.status === 409 && e.code === 'version_conflict') { savedSeq = seq; o.onConflict(e); return; }
        if (e instanceof ApiError && e.status === 409) { closed = true; o.onStatus('closed', { error: e }); o.onClosed(e); return; }
        if (e instanceof ApiError && e.status >= 400 && e.status < 500) { o.onStatus('error', { error: e }); return; }
        failures++;
        if (failures <= retries) { o.onStatus('retrying', { error: e }); schedule(backoff(failures - 1)); }
        else o.onStatus(online() ? 'error' : 'offline', { error: e });
      } finally {
        inflight = null;
      }
    })();
    await inflight;
    if (!closed && savedSeq < seq && failures === 0) await pump();
  }

  return {
    /** Ghi nhận trạng thái mới (đáp án/câu hiện tại/đánh dấu) và hẹn lưu. */
    update(s: Snapshot) {
      if (closed) return;
      latest = s;
      seq++;
      o.onStatus('pending');
      if (!inflight) schedule(debounceMs);
    },
    /** Lưu ngay (rời trang, ẩn tab, trước khi nộp, bấm Thử lại). Resolve khi đã lưu xong hoặc dừng vì lỗi. */
    async flush(): Promise<void> {
      clear();
      failures = 0;
      for (let guard = 0; guard < 5 && !closed && savedSeq < seq; guard++) {
        if (inflight) { await inflight; continue; }
        const before = savedSeq;
        await pump();
        if (savedSeq === before) return; // lỗi / offline: dừng, trạng thái đã báo qua onStatus
      }
    },
    /** Sau khi tải lại phiên mới nhất từ server (xung đột). */
    reset(v: number) { clear(); version = v; latest = null; savedSeq = seq; failures = 0; },
    get version() { return version; },
    get dirty() { return !closed && savedSeq < seq; },
    dispose() { clear(); closed = true; },
  };
}
export type Autosaver = ReturnType<typeof createAutosaver>;
