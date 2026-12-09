import { useEffect, useMemo, useState } from 'react';
import { Outlet, useMatch, useOutletContext } from 'react-router-dom';
import { api, type Dashboard } from '../api';
import { applyAssignmentsTheme, resolveAssignmentsTheme } from '../assignments/resolveAssignments';
import type { ResolvedAssignmentsTheme } from '../assignments/types';
import { applyAttemptTheme, resolveAttemptTheme } from '../attempt/resolveAttempt';
import type { ResolvedAttemptTheme } from '../attempt/types';
import { applyHomeTheme, resolveProgramHome } from '../program/home/resolveHome';
import type { ResolvedProgramHome } from '../program/home/types';
import { PROGRAM_THEME_PACKS } from '../program/programThemes';
import { applyProgramTheme, resolveProgramTheme } from '../program/resolveProgramTheme';
import type { ProgramThemeConfig, ResolvedProgramTheme } from '../program/types';
import { applyShopTheme } from '../shop/shopThemes';
import { useApp } from '../state/AppState';
import { useAsync } from '../ui/useAsync';
import { AppShell } from './AppShell';

interface Ctx {
  dashboard?: Dashboard; loading: boolean; error?: Error; reload: () => void;
  /** Theme ngành của trang Khóa học (chỉ có khi đang ở /khoa-hoc/:programId). */
  program?: { id: string; theme: ResolvedProgramTheme; ready: boolean };
  /** Trang chủ ngành (chỉ có khi đang ở /nganh/:programId): theme program-home + thứ tự/ẩn môn của ngành. */
  home?: { id: string; home: ResolvedProgramHome; course: ResolvedProgramTheme; ready: boolean };
  /** Trang Bài tập & Kiểm tra (chỉ có khi đang ở /bai-tap/:programId): theme program-assignments của ngành. */
  assignments?: { id: string; theme: ResolvedAssignmentsTheme; ready: boolean };
  /** Màn hình làm bài (/bai-hoc/*, /lam-bai/*): theme learning-attempt theo ngành của môn đang làm. */
  attempt?: { theme: ResolvedAttemptTheme; ready: boolean };
  /** Chế độ tập trung (thu gọn sidebar) khi làm bài Kiểm tra có tính giờ. */
  setFocus?: (on: boolean) => void;
  /** Đích "Trang chủ": Trang chủ ngành khi ngành của môn đã bật, thiếu = trang chủ môn. */
  homeHref?: string;
  /** Đã biết ngành của môn có bật Trang chủ ngành hay chưa (cấu hình ngành đã tải xong/lỗi). */
  homeReady: boolean;
}

const LAST_HOME_KEY = 'hocvui.lastProgramHome';
function readLastHome(): string | null {
  try {
    const v = localStorage.getItem(LAST_HOME_KEY);
    return v && /^\/nganh\/[^/]+$/.test(v) ? v : null;
  } catch { return null; }
}

export function Layout() {
  const app = useApp();
  // Trang Cửa hàng có tiêu đề riêng; theme Cửa hàng (nếu môn được gán) chỉ áp dụng trong trang này
  const onShop = !!useMatch('/cua-hang');
  // Trang Khóa học có hero ngành riêng; theme ngành (màu, nền, mascot) chỉ áp dụng trong trang này
  const course = useMatch('/khoa-hoc/:programId/*');
  // Trang chủ ngành có banner riêng; theme program-home chỉ áp dụng trong trang này
  const homeMatch = useMatch('/nganh/:programId');
  // Trang Bài tập & Kiểm tra có banner riêng; theme program-assignments chỉ áp dụng trong trang này
  const assignMatch = useMatch('/bai-tap/:programId');
  const onAssignments = !!useMatch('/bai-tap');
  // Màn hình làm bài + kết quả: banner riêng; theme learning-attempt chỉ áp trong các route này
  const lessonMatch = useMatch('/bai-hoc/:lessonId');
  const attemptMatch = useMatch('/lam-bai/:attemptId/*');
  const onAttempt = !!lessonMatch || !!attemptMatch;
  const [focus, setFocus] = useState(false);
  const programId = course?.params.programId;
  const homeId = homeMatch?.params.programId;
  const assignId = assignMatch?.params.programId;
  const pageProgram = programId ?? homeId ?? assignId;
  const subjectProgram = app.subject?.programId;
  const dash = useAsync(() => (app.subject ? api.getDashboard(app.subject.id) : new Promise<Dashboard>(() => {})), [app.subject?.id]);
  // Cấu hình ngành của môn đang chọn: để menu "Trang chủ" biết ngành đã bật Trang chủ ngành chưa
  const subjCfg = useAsync(() => (subjectProgram ? api.getPublishedProgramTheme(subjectProgram) : Promise.resolve(null)), [subjectProgram]);
  // Trang đang xem thuộc ngành khác ngành của môn -> tải riêng (cùng ngành thì dùng lại)
  const otherCfg = useAsync(
    () => (pageProgram && pageProgram !== subjectProgram ? api.getPublishedProgramTheme(pageProgram) : Promise.resolve(null)),
    [pageProgram, subjectProgram],
  );
  const pageCfgState = pageProgram && pageProgram === subjectProgram ? subjCfg : otherCfg;
  const pick = (data: ProgramThemeConfig | null | undefined, id?: string) => (data && data.programId === id ? data : null);

  const program = useMemo(() => {
    if (!programId) return undefined;
    // Lỗi tải theme ngành -> dùng theme mặc định (không chặn trang)
    return { id: programId, theme: resolveProgramTheme(pick(pageCfgState.data, programId), PROGRAM_THEME_PACKS), ready: !pageCfgState.loading || !!pageCfgState.error };
  }, [programId, pageCfgState.data, pageCfgState.loading, pageCfgState.error]);
  const home = useMemo(() => {
    if (!homeId) return undefined;
    const cfg = pick(pageCfgState.data, homeId);
    return { id: homeId, home: resolveProgramHome(cfg), course: resolveProgramTheme(cfg, PROGRAM_THEME_PACKS), ready: !pageCfgState.loading || !!pageCfgState.error };
  }, [homeId, pageCfgState.data, pageCfgState.loading, pageCfgState.error]);
  const assignments = useMemo(() => {
    if (!assignId) return undefined;
    return { id: assignId, theme: resolveAssignmentsTheme(pick(pageCfgState.data, assignId)), ready: !pageCfgState.loading || !!pageCfgState.error };
  }, [assignId, pageCfgState.data, pageCfgState.loading, pageCfgState.error]);
  const sc = pick(subjCfg.data, subjectProgram);
  const attempt = useMemo(() => (onAttempt ? { theme: resolveAttemptTheme(sc), ready: !subjCfg.loading || !!subjCfg.error } : undefined), [onAttempt, sc, subjCfg.loading, subjCfg.error]);
  // Trang chủ ngành mở gần nhất: menu "Trang chủ" quay lại đúng trang đó kể cả khi môn đang chọn thuộc ngành chưa bật
  const [lastHome, setLastHome] = useState<string | null>(() => readLastHome());
  useEffect(() => {
    if (!home?.ready || !home.home.enabled) return;
    const href = `/nganh/${encodeURIComponent(home.id)}`;
    setLastHome(href);
    try { localStorage.setItem(LAST_HOME_KEY, href); } catch { /* bỏ qua */ }
  }, [home?.ready, home?.home.enabled, home?.id]);
  // Chỉ quay lại Trang chủ ngành đã lưu khi người đang đăng nhập còn học môn thuộc ngành đó
  // (máy dùng chung: tài khoản trước có thể đã mở ngành mà tài khoản này không được cấp quyền)
  const lastHomeOk = !!lastHome && app.subjects.some((s) => s.programId && `/nganh/${encodeURIComponent(s.programId)}` === lastHome);
  const homeHref = subjectProgram && sc?.home?.enabled ? `/nganh/${encodeURIComponent(subjectProgram)}` : lastHomeOk ? lastHome! : undefined;
  const homeReady = !!app.subject && (!subjectProgram || !subjCfg.loading || !!subjCfg.error);
  // Mục "Bài tập & Kiểm tra" (gộp Bài tập + Kiểm tra): môn thuộc ngành, có module bài học, Admin không tắt cả hai loại
  const sa = resolveAssignmentsTheme(sc);
  const assignmentsHref = subjectProgram && app.subject?.features.lessons && (sa.modules.exercises || sa.modules.tests)
    ? `/bai-tap/${encodeURIComponent(subjectProgram)}` : undefined;

  const theme = onShop ? applyShopTheme(app.theme)
    : program?.ready ? applyProgramTheme(app.theme, program.theme)
    : home?.ready ? applyHomeTheme(app.theme, home.home)
    : assignments?.ready ? applyAssignmentsTheme(app.theme, assignments.theme)
    : attempt?.ready ? applyAttemptTheme(app.theme, attempt.theme)
    : app.theme;
  return (
    <AppShell
      user={app.user}
      subjects={app.subjects}
      subject={app.subject}
      onSubjectChange={app.setSubjectId}
      theme={theme}
      hideHero={onShop}
      bannerInPage={!!programId || !!homeId || !!assignId || onAssignments || onAttempt}
      focus={onAttempt && focus}
      coins={dash.data?.coins}
      homeHref={homeHref}
      assignmentsHref={assignmentsHref}
    >
      <Outlet context={{ dashboard: dash.data, loading: dash.loading, error: dash.error, reload: dash.reload, program, home, assignments, attempt, setFocus, homeHref, homeReady } satisfies Ctx} />
    </AppShell>
  );
}

export const useDashboard = () => useOutletContext<Ctx>();
