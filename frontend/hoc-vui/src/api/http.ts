import type { ApiClient } from './types';
import { ApiError } from './types';

/**
 * Adapter gọi backend thật. Endpoint đề xuất (xem README):
 *   GET  /me
 *   GET  /subjects
 *   GET  /subjects/:id/dashboard
 *   GET  /subjects/:id/shop
 *   POST /subjects/:id/shop/:gameId/purchase   (header Idempotency-Key)
 *   GET  /subjects/:id/shop/catalog            (danh mục, ưu đãi, quyền sở hữu)
 *   POST /subjects/:id/shop/redeem             (header Idempotency-Key; body { kind, id, expectedPriceCoins })
 *   GET  /subjects/:id/wallet/transactions     (lịch sử ví xu)
 *   GET  /subjects/:id/theme                   (bản đã xuất bản)
 *   GET  /admin/subjects/:id/theme/versions    (Admin)
 *   PUT  /admin/subjects/:id/theme             (Admin, server validate + kiểm quyền; header If-Match: "v<version>")
 *   GET  /admin/theme/subjects                 (Admin: trạng thái UI mọi môn { subjectId, published, draft })
 *   GET  /admin/subjects/:id/theme/state       (Admin: { published, draft })
 *   PUT  /admin/subjects/:id/theme/draft       (Admin: { config, expectedRevision })
 *   DELETE /admin/subjects/:id/theme/draft     (Admin)
 *   POST /admin/subjects/:id/theme/rollback    (Admin: { toVersion, expectedVersion })
 *   POST /admin/subjects/:id/theme/clone       (Admin: { targets: subjectId[] } -> chỉ ghi bản nháp)
 *   GET  /programs                              (ngành người dùng được xem)
 *   GET  /programs/:id/overview                 (trang Khóa học: môn + tiến độ của CHÍNH người dùng; server kiểm quyền)
 *   GET  /programs/:id/theme                    (theme ngành đã xuất bản; 404 = chưa cấu hình)
 *   GET  /admin/programs/:id/theme/state        (Admin: { published, draft })
 *   GET  /admin/programs/:id/subjects           (Admin: môn của ngành)
 *   PUT  /admin/programs/:id/theme/draft        (Admin: { config, expectedRevision })
 *   DELETE /admin/programs/:id/theme/draft      (Admin)
 *   PUT  /admin/programs/:id/theme              (Admin; header If-Match: "v<version>")
 *   GET  /admin/programs/:id/theme/versions     (Admin)
 *   POST /admin/programs/:id/theme/rollback     (Admin: { toVersion, expectedVersion })
 *   GET  /programs/:id/assignments?subject=&tab=&status=&sort=&q=&page=&pageSize=   (Bài tập & Kiểm tra; lọc/phân trang ở server)
 *   GET  /programs/:id/assignments/summary?subject=  (KPI, tiến độ, sắp đến hạn, kết quả gần đây; server kiểm quyền user/ngành/môn)
 *   GET  /lessons/:id/attempt-entry              (chế độ được phép + lượt đang làm/đã nộp; không tạo lượt)
 *   POST /lessons/:id/attempts                   (header Idempotency-Key; body { mode }; trả lượt đang làm nếu đã có)
 *   GET  /attempts/:id                           (chỉ chủ sở hữu; kèm serverNow, deadlineAt)
 *   PUT  /attempts/:id/progress                  (lưu nháp { answers, currentIndex, flags, baseVersion }; 409 version_conflict | attempt_closed)
 *   POST /attempts/:id/submit                    (header Idempotency-Key; server chấm + cộng xu trong transaction; nộp lại -> kết quả đã ghi)
 *   GET  /attempts/:id/result
 *   POST /attempts/:id/hints                     (header Idempotency-Key; body { questionId, expectedCostCoins })
 */
export function createHttpClient(baseUrl: string): ApiClient {
  async function req<T>(path: string, init?: RequestInit): Promise<T> {
    const res = await fetch(baseUrl.replace(/\/$/, '') + path, {
      credentials: 'include',
      ...init,
      headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
    });
    if (!res.ok) {
      const text = await res.text();
      let message = text || res.statusText;
      let code: string | undefined;
      let data: unknown;
      try {
        const j = JSON.parse(text);
        if (j && typeof j.message === 'string') message = j.message;
        if (j && typeof j.code === 'string') code = j.code;
        if (j && 'data' in j) data = j.data;
      } catch { /* body không phải JSON */ }
      throw new ApiError(res.status, message, code, data);
    }
    return res.status === 204 ? (null as T) : res.json();
  }
  const enc = encodeURIComponent;
  return {
    getMe: () => req('/me'),
    listSubjects: () => req('/subjects'),
    getDashboard: (id) => req(`/subjects/${enc(id)}/dashboard`),
    listShop: (id) => req(`/subjects/${enc(id)}/shop`),
    purchaseGame: (id, gameId, key) =>
      req(`/subjects/${enc(id)}/shop/${enc(gameId)}/purchase`, { method: 'POST', headers: { 'Idempotency-Key': key } }),
    getShopCatalog: (id) => req(`/subjects/${enc(id)}/shop/catalog`),
    redeem: (id, body, key) =>
      req(`/subjects/${enc(id)}/shop/redeem`, { method: 'POST', headers: { 'Idempotency-Key': key }, body: JSON.stringify(body) }),
    listWalletTransactions: (id) => req(`/subjects/${enc(id)}/wallet/transactions`),
    getPublishedTheme: async (id) => {
      try { return await req(`/subjects/${enc(id)}/theme`); }
      catch (e) { if (e instanceof ApiError && e.status === 404) return null; throw e; }
    },
    listThemeVersions: (id) => req(`/admin/subjects/${enc(id)}/theme/versions`),
    publishTheme: (c, expectedVersion) => req(`/admin/subjects/${enc(c.subjectId)}/theme`, {
      method: 'PUT',
      body: JSON.stringify(c),
      headers: expectedVersion !== undefined ? { 'If-Match': `"v${expectedVersion}"` } : {},
    }),
    listAdminThemeSummaries: () => req('/admin/theme/subjects'),
    getAdminThemeState: (id) => req(`/admin/subjects/${enc(id)}/theme/state`),
    saveThemeDraft: (c, expectedRevision) =>
      req(`/admin/subjects/${enc(c.subjectId)}/theme/draft`, { method: 'PUT', body: JSON.stringify({ config: c, expectedRevision }) }),
    discardThemeDraft: (id) => req(`/admin/subjects/${enc(id)}/theme/draft`, { method: 'DELETE' }),
    rollbackTheme: (id, toVersion, expectedVersion) =>
      req(`/admin/subjects/${enc(id)}/theme/rollback`, { method: 'POST', body: JSON.stringify({ toVersion, expectedVersion }) }),
    cloneThemeConfig: (from, targets) =>
      req(`/admin/subjects/${enc(from)}/theme/clone`, { method: 'POST', body: JSON.stringify({ targets }) }),

    listPrograms: () => req('/programs'),
    getProgramOverview: (id) => req(`/programs/${enc(id)}/overview`),
    getPublishedProgramTheme: async (id) => {
      try { return await req(`/programs/${enc(id)}/theme`); }
      catch (e) { if (e instanceof ApiError && e.status === 404) return null; throw e; }
    },
    getAdminProgramThemeState: (id) => req(`/admin/programs/${enc(id)}/theme/state`),
    listAdminProgramSubjects: (id) => req(`/admin/programs/${enc(id)}/subjects`),
    saveProgramThemeDraft: (c, expectedRevision) =>
      req(`/admin/programs/${enc(c.programId)}/theme/draft`, { method: 'PUT', body: JSON.stringify({ config: c, expectedRevision }) }),
    discardProgramThemeDraft: (id) => req(`/admin/programs/${enc(id)}/theme/draft`, { method: 'DELETE' }),
    publishProgramTheme: (c, expectedVersion) =>
      req(`/admin/programs/${enc(c.programId)}/theme`, { method: 'PUT', body: JSON.stringify(c), headers: { 'If-Match': `"v${expectedVersion}"` } }),
    listProgramThemeVersions: (id) => req(`/admin/programs/${enc(id)}/theme/versions`),
    rollbackProgramTheme: (id, toVersion, expectedVersion) =>
      req(`/admin/programs/${enc(id)}/theme/rollback`, { method: 'POST', body: JSON.stringify({ toVersion, expectedVersion }) }),
    listAssignments: (id, q, opts) => {
      const sp = new URLSearchParams({ tab: q.tab, sort: q.sort, page: String(q.page), pageSize: String(q.pageSize) });
      if (q.subjectId) sp.set('subject', q.subjectId);
      if (q.status) sp.set('status', q.status);
      if (q.q) sp.set('q', q.q);
      return req(`/programs/${enc(id)}/assignments?${sp}`, { signal: opts?.signal });
    },
    getAssignmentsSummary: (id, subjectId, opts) =>
      req(`/programs/${enc(id)}/assignments/summary${subjectId ? `?subject=${enc(subjectId)}` : ''}`, { signal: opts?.signal }),

    getAttemptEntry: (lessonId) => req(`/lessons/${enc(lessonId)}/attempt-entry`),
    startAttempt: (lessonId, mode, key) =>
      req(`/lessons/${enc(lessonId)}/attempts`, { method: 'POST', headers: { 'Idempotency-Key': key }, body: JSON.stringify({ mode }) }),
    getAttempt: (id) => req(`/attempts/${enc(id)}`),
    saveAttemptProgress: (id, body) => req(`/attempts/${enc(id)}/progress`, { method: 'PUT', body: JSON.stringify(body) }),
    submitAttempt: (id, body, key) => req(`/attempts/${enc(id)}/submit`, { method: 'POST', headers: { 'Idempotency-Key': key }, body: JSON.stringify(body) }),
    getAttemptResult: (id) => req(`/attempts/${enc(id)}/result`),
    requestHint: (id, questionId, body, key) =>
      req(`/attempts/${enc(id)}/hints`, { method: 'POST', headers: { 'Idempotency-Key': key }, body: JSON.stringify({ questionId, ...body }) }),
  };
}
