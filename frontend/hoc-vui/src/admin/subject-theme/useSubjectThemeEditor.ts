import { useCallback, useEffect, useMemo, useState } from 'react';
import { api, ApiError, type AdminThemeSummary, type Subject } from '../../api';
import { resolveShopTheme } from '../../shop/shopThemes';
import { applyUiFeatures } from '../../theme/features';
import { effectiveUiFlags, isCustomEnabled, resolveTheme } from '../../theme/resolveTheme';
import { THEME_PACKS } from '../../theme/themePacks';
import type { ResolvedTheme, SubjectThemeConfig } from '../../theme/types';
import { validateThemeConfig } from '../../theme/validate';

export type SubjectUiStatus = 'applied' | 'draft' | 'off' | 'default';

export const STATUS_LABEL: Record<SubjectUiStatus, string> = {
  applied: 'Đã áp dụng',
  draft: 'Bản nháp',
  off: 'Đang tắt tùy chỉnh',
  default: 'Mặc định · chưa cấu hình',
};

export function statusOf(s: AdminThemeSummary | undefined): SubjectUiStatus {
  if (!s) return 'default';
  if (s.draft) return 'draft';
  if (s.published) return isCustomEnabled(s.published) ? 'applied' : 'off';
  return 'default';
}

export const emptyConfig = (subjectId: string): SubjectThemeConfig => ({ subjectId, themeId: null, shopThemeId: null, override: {}, customEnabled: true, version: 0, publishedAt: null });

/** So sánh nội dung cấu hình (bỏ version/thời gian/người). */
export function configKey(c: SubjectThemeConfig | null | undefined): string {
  if (!c) return 'null';
  const strip = <T extends object | undefined>(o: T) => (o ? Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== '').sort(([a], [b]) => a.localeCompare(b))) : {});
  return JSON.stringify({
    t: c.themeId ?? null, s: c.shopThemeId ?? null, c: c.customEnabled !== false, d: c.density ?? null, v: c.backgroundVeil ?? null, i: c.subjectIcon ?? null,
    f: strip(c.features), ot: strip(c.override?.tokens), oa: strip(c.override?.assets),
  });
}

/** Môn + theme hiệu lực của một cấu hình (cùng logic với phía học sinh). */
export function previewOf(subject: Subject, config: SubjectThemeConfig | null): { theme: ResolvedTheme; subject: Subject } {
  const theme: ResolvedTheme = { ...resolveTheme(config, THEME_PACKS), shop: isCustomEnabled(config) ? resolveShopTheme(config) : null };
  const { flags, defaults } = effectiveUiFlags(config, THEME_PACKS);
  return { theme, subject: applyUiFeatures(subject, flags, defaults) };
}

export interface Notice { ok: boolean; text: string; conflict?: boolean }

/**
 * State bản nháp của trang Cấu hình giao diện. Bản đang sửa (working) chỉ nằm ở client tới khi "Lưu bản nháp";
 * chuyển tab không mất. Học sinh chỉ đọc bản đã xuất bản.
 */
export function useSubjectThemeEditor(subjectId: string) {
  const [summaries, setSummaries] = useState<AdminThemeSummary[] | undefined>();
  const [error, setError] = useState<Error | undefined>();
  const [working, setWorking] = useState<SubjectThemeConfig | null>(null);
  const [busy, setBusy] = useState<null | 'save' | 'publish' | 'rollback' | 'clone' | 'discard'>(null);
  const [notice, setNotice] = useState<Notice | null>(null);

  const reload = useCallback(async () => {
    try {
      setSummaries(await api.listAdminThemeSummaries());
      setError(undefined);
    } catch (e) { setError(e as Error); }
  }, []);
  useEffect(() => { void reload(); }, [reload]);

  const summary = summaries?.find((s) => s.subjectId === subjectId);
  const baseline: SubjectThemeConfig | null = summary ? (summary.draft?.config ?? summary.published ?? emptyConfig(subjectId)) : null;
  const baselineKey = configKey(baseline);

  // Đổi môn hoặc server có bản mới -> nạp lại bản đang sửa từ nháp/bản xuất bản
  useEffect(() => { setWorking(baseline ? structuredClone(baseline) : null); }, [subjectId, baselineKey, summary?.draft?.revision, summary?.published?.version]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setNotice(null); }, [subjectId]);

  const dirty = !!working && configKey(working) !== baselineKey;
  const check = working ? validateThemeConfig(working, THEME_PACKS) : null;

  const update = useCallback((fn: (c: SubjectThemeConfig) => SubjectThemeConfig) => setWorking((c) => (c ? fn(c) : c)), []);

  const fail = (e: unknown) => {
    const conflict = e instanceof ApiError && e.status === 409;
    setNotice({ ok: false, text: e instanceof Error ? e.message : 'Thao tác thất bại', conflict });
  };

  async function saveDraft() {
    if (!working) return;
    setBusy('save');
    try {
      const d = await api.saveThemeDraft(working, summary?.draft?.revision ?? null);
      setNotice({ ok: true, text: `Đã lưu bản nháp (lần ${d.revision}). Học sinh chưa thấy thay đổi.` });
      await reload();
    } catch (e) { fail(e); } finally { setBusy(null); }
  }

  async function publish() {
    if (!working) return false;
    setBusy('publish');
    try {
      const v = await api.publishTheme(working, summary?.published?.version ?? 0);
      setNotice({ ok: true, text: `Đã áp dụng phiên bản v${v.version} cho học sinh.` });
      await reload();
      return true;
    } catch (e) { fail(e); return false; } finally { setBusy(null); }
  }

  async function discardDraft() {
    setBusy('discard');
    try {
      await api.discardThemeDraft(subjectId);
      setNotice({ ok: true, text: 'Đã bỏ bản nháp, quay về bản đang áp dụng.' });
      await reload();
    } catch (e) { fail(e); } finally { setBusy(null); }
  }

  async function rollback(toVersion: number) {
    setBusy('rollback');
    try {
      const v = await api.rollbackTheme(subjectId, toVersion, summary?.published?.version ?? 0);
      setNotice({ ok: true, text: `Đã khôi phục: tạo phiên bản v${v.version} từ v${toVersion}.` });
      await reload();
    } catch (e) { fail(e); } finally { setBusy(null); }
  }

  async function cloneTo(targets: string[]) {
    setBusy('clone');
    try {
      const r = await api.cloneThemeConfig(subjectId, targets);
      setNotice({ ok: true, text: `Đã nhân bản cấu hình sang bản nháp của ${r.cloned.length} môn. Mở từng môn để xem và áp dụng.` });
      await reload();
    } catch (e) { fail(e); } finally { setBusy(null); }
  }

  const status = useMemo(() => statusOf(summary), [summary]);

  return {
    summaries, summary, error, reload, working, baseline, update, dirty, check, status,
    busy, notice, setNotice, saveDraft, publish, discardDraft, rollback, cloneTo,
    cancel: () => setWorking(baseline ? structuredClone(baseline) : null),
  };
}

export type Editor = ReturnType<typeof useSubjectThemeEditor>;
