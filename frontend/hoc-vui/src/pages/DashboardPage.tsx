import { Navigate } from 'react-router-dom';
import { DashboardView } from '../dashboard/DashboardView';
import { useDashboard } from '../layout/Layout';
import { useApp } from '../state/AppState';
import { ErrorBox, Loading } from '../ui/States';

export function DashboardPage() {
  const { subject, user } = useApp();
  const { dashboard, error, reload } = useDashboard();
  if (error) return <ErrorBox error={error} onRetry={reload} />;
  if (!dashboard || !subject) return <Loading />;
  return <DashboardView d={dashboard} subject={subject} user={user} />;
}

/** Route "/" (menu "Trang chủ"): ngành của môn đã bật Trang chủ ngành -> mở trang đó, ngược lại trang chủ môn như cũ. */
export function HomeIndexPage() {
  const { homeHref, homeReady } = useDashboard();
  if (!homeReady) return <Loading />;
  if (homeHref) return <Navigate to={homeHref} replace />;
  return <DashboardPage />;
}
