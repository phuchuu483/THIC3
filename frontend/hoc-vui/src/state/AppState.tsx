import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api, type Subject, type User } from '../api';
import { resolveShopTheme } from '../shop/shopThemes';
import { applyUiFeatures } from '../theme/features';
import { effectiveUiFlags, resolveTheme } from '../theme/resolveTheme';
import { THEME_PACKS } from '../theme/themePacks';
import type { ResolvedTheme } from '../theme/types';
import { useAsync } from '../ui/useAsync';

interface AppState {
  user?: User;
  subjects: Subject[];
  subject?: Subject;
  setSubjectId: (id: string) => void;
  theme: ResolvedTheme;
  refreshTheme: () => void;
}

const Ctx = createContext<AppState | null>(null);
const SUBJECT_KEY = 'hocvui.subject';

export function AppStateProvider({ children }: { children: ReactNode }) {
  const me = useAsync(() => api.getMe(), []);
  const subs = useAsync(() => api.listSubjects(), []);
  const [subjectId, setSubjectIdState] = useState<string | null>(() => localStorage.getItem(SUBJECT_KEY));

  const subjects = subs.data ?? [];
  const rawSubject = subjects.find((s) => s.id === subjectId) ?? subjects[0];

  useEffect(() => { if (rawSubject) localStorage.setItem(SUBJECT_KEY, rawSubject.id); }, [rawSubject]);

  // Học sinh chỉ đọc bản ĐÃ XUẤT BẢN; bản nháp Admin không ảnh hưởng
  const themeCfg = useAsync(() => (rawSubject ? api.getPublishedTheme(rawSubject.id) : Promise.resolve(null)), [rawSubject?.id]);
  const theme = useMemo<ResolvedTheme>(() => ({ ...resolveTheme(themeCfg.data, THEME_PACKS), shop: resolveShopTheme(themeCfg.data) }), [themeCfg.data]);
  // Feature flag (tắt module) theo cấu hình môn: menu/widget tự ẩn và reflow. Backend vẫn kiểm quyền riêng.
  const subject = useMemo(() => {
    if (!rawSubject) return undefined;
    const cfg = themeCfg.data && themeCfg.data.subjectId === rawSubject.id ? themeCfg.data : null;
    const { flags, defaults } = effectiveUiFlags(cfg, THEME_PACKS);
    return applyUiFeatures(rawSubject, flags, defaults);
  }, [rawSubject, themeCfg.data]);

  const value: AppState = {
    user: me.data,
    subjects,
    subject,
    setSubjectId: setSubjectIdState,
    theme,
    refreshTheme: themeCfg.reload,
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useApp() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useApp ngoài AppStateProvider');
  return v;
}
