import { useCallback, useEffect, useState } from 'react';
import { api, ApiError, type AdminProgramThemeSummary, type ProgramModuleKey, type Subject } from '../../api';
import { PROGRAM_THEME_PACKS } from '../../program/programThemes';
import type { ProgramThemeConfig } from '../../program/types';
import { validateProgramThemeConfig } from '../../program/validateProgramTheme';

export const emptyProgramConfig = (programId: string): ProgramThemeConfig => ({ programId, themeId: null, override: {}, version: 0, publishedAt: null });

/** So sánh nội dung (bỏ version/thời gian/người). */
export function programConfigKey(c: ProgramThemeConfig | null | undefined): string {
  if (!c) return 'null';
  const r = validateProgramThemeConfig({ ...c, version: 0, publishedAt: null, publishedBy: undefined, note: undefined }, PROGRAM_THEME_PACKS);
  const v = r.ok ? r.value : c;
  const sort = (o: object | undefined) => (o ? Object.fromEntries(Object.entries(o).filter(([, x]) => x !== undefined && x !== '').sort(([a], [b]) => a.localeCompare(b))) : {});
  return JSON.stringify({ t: v.themeId, ot: sort(v.override?.tokens), oa: sort(v.override?.assets), o: v.subjectOrder ?? [], s: Object.fromEntries(Object.entries(v.subjects ?? {}).sort(([a], [b]) => a.localeCompare(b)).map(([k, x]) => [k, sort(x)])), m: sort(v.modules), h: v.home ? { e: v.home.enabled, t: v.home.themeId, a: sort(v.home.assets), w: sort(v.home.widgets) } : null, as: v.assignments ? { t: v.assignments.themeId, k: sort(v.assignments.tokens), a: sort(v.assignments.assets), c: sort(v.assignments.covers), m: sort(v.assignments.modules) } : null, at: v.attempt ? { t: v.attempt.themeId, k: sort(v.attempt.tokens), a: sort(v.attempt.assets), m: sort(v.attempt.modules) } : null });
}

export interface Notice { ok: boolean; text: string; conflict?: boolean }

/** State bản nháp giao diện trang Khóa học của MỘT ngành. Học sinh chỉ đọc bản đã xuất bản. */
export function useProgramThemeEditor(programId: string) {
  const [summary, setSummary] = useState<AdminProgramThemeSummary>();
  const [subjects, setSubjects] = useState<Subject[]>();
  const [supported, setSupported] = useState<Record<ProgramModuleKey, boolean>>();
  const [error, setError] = useState<Error>();
  const [working, setWorking] = useState<ProgramThemeConfig | null>(null);
  const [busy, setBusy] = useState<null | 'save' | 'publish' | 'discard' | 'rollback'>(null);
  const [notice, setNotice] = useState<Notice | null>(null);

  const reload = useCallback(async () => {
    if (!programId) return;
    try {
      const [s, subs, ov] = await Promise.all([api.getAdminProgramThemeState(programId), api.listAdminProgramSubjects(programId), api.getProgramOverview(programId)]);
      setSummary(s);
      setSubjects(subs);
      setSupported(ov.modules);
      setWorking(structuredClone(s.draft?.config ?? s.published ?? emptyProgramConfig(programId)));
      setError(undefined);
    } catch (e) { setError(e as Error); }
  }, [programId]);
  useEffect(() => { setWorking(null); setNotice(null); void reload(); }, [reload]);

  const baseline = summary ? summary.draft?.config ?? summary.published ?? emptyProgramConfig(programId) : null;
  const dirty = !!working && programConfigKey(working) !== programConfigKey(baseline);
  const check = working ? validateProgramThemeConfig(working, PROGRAM_THEME_PACKS) : null;
  const update = useCallback((fn: (c: ProgramThemeConfig) => ProgramThemeConfig) => setWorking((c) => (c ? fn(c) : c)), []);

  const fail = (e: unknown) => setNotice({ ok: false, text: e instanceof Error ? e.message : 'Có lỗi xảy ra', conflict: e instanceof ApiError && e.status === 409 });

  async function act(kind: NonNullable<typeof busy>, fn: () => Promise<string>) {
    if (busy) return;
    setBusy(kind);
    setNotice(null);
    try {
      const text = await fn();
      await reload();
      setNotice({ ok: true, text });
    } catch (e) { fail(e); } finally { setBusy(null); }
  }

  return {
    summary, subjects, supported, error, working, dirty, check, busy, notice, setNotice, reload, update,
    cancel: () => baseline && setWorking(structuredClone(baseline)),
    saveDraft: () => act('save', async () => { await api.saveProgramThemeDraft(working!, summary?.draft?.revision ?? null); return 'Đã lưu bản nháp. Học sinh chưa thấy thay đổi.'; }),
    discardDraft: () => act('discard', async () => { await api.discardProgramThemeDraft(programId); return 'Đã hủy bản nháp.'; }),
    publish: () => act('publish', async () => {
      const r = await api.publishProgramTheme(working!, summary?.published?.version ?? 0);
      return `Đã áp dụng phiên bản v${r.version} cho trang Khóa học của ngành này.`;
    }),
    rollback: (v: number) => act('rollback', async () => {
      const r = await api.rollbackProgramTheme(programId, v, summary?.published?.version ?? 0);
      return `Đã khôi phục: tạo phiên bản v${r.version} từ v${v}.`;
    }),
  };
}
