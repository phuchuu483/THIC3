import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Layout } from './layout/Layout';
import { AssignmentsPage, LegacyAssignmentsRedirect } from './pages/AssignmentsPage';
import { DashboardPage, HomeIndexPage } from './pages/DashboardPage';
import { ExternalModulePage } from './pages/ExternalModulePage';
import { ProgramCoursePage } from './pages/ProgramCoursePage';
import { ProgramHomePage } from './pages/ProgramHomePage';
import { ShopPage } from './pages/ShopPage';
import { AppStateProvider } from './state/AppState';
import { Loading } from './ui/States';

// Màn hình làm bài tải riêng (code-split)
const LessonEntryPage = lazy(() => import('./pages/LearningAttemptPage').then((m) => ({ default: m.LessonEntryPage })));
const AttemptPage = lazy(() => import('./pages/LearningAttemptPage').then((m) => ({ default: m.AttemptPage })));
const AttemptResultPage = lazy(() => import('./pages/LearningAttemptPage').then((m) => ({ default: m.AttemptResultPage })));
const LoginPage = lazy(() => import('./pages/LoginPage').then((m) => ({ default: m.LoginPage })));

export default function App() {
  return (
    <AppStateProvider>
      {/* Giao diện chính của THIC3: chạy ở gốc "/" (trang admin cũ của THIC3 ở /admin) */}
      <BrowserRouter>
        <Routes>
          <Route path="dang-nhap" element={<Suspense fallback={<Loading />}><LoginPage /></Suspense>} />
          {/* /study là địa chỉ trang học viên cũ của THIC3 -> trang chủ mới */}
          <Route path="study" element={<Navigate to="/" replace />} />
          <Route element={<Layout />}>
            {/* "/" mở Trang chủ ngành khi ngành của môn đã bật; trang chủ môn cũ vẫn ở /mon-hoc */}
            <Route index element={<HomeIndexPage />} />
            <Route path="mon-hoc" element={<DashboardPage />} />
            {/* Khóa học cấp ngành: /khoa-hoc -> ngành của môn đang chọn; tab là route thật */}
            <Route path="khoa-hoc" element={<ProgramCoursePage />} />
            <Route path="khoa-hoc/:programId/:tab?" element={<ProgramCoursePage />} />
            {/* Trang chủ cấp ngành: /nganh -> ngành của môn đang chọn */}
            <Route path="nganh" element={<ProgramHomePage />} />
            <Route path="nganh/:programId" element={<ProgramHomePage />} />
            {/* Bài tập & Kiểm tra cấp ngành: /bai-tap -> ngành của môn đang chọn; bộ lọc trong query string */}
            <Route path="bai-tap" element={<AssignmentsPage />} />
            <Route path="bai-tap/:programId" element={<AssignmentsPage />} />
            {/* Route tương thích của hai mục cũ (Kiểm tra, Bài tập & Kiểm tra) -> trang gộp, giữ query string */}
            <Route path="kiem-tra" element={<LegacyAssignmentsRedirect tab="kiem-tra" />} />
            <Route path="kiem-tra/:programId" element={<LegacyAssignmentsRedirect tab="kiem-tra" />} />
            <Route path="bai-tap-kiem-tra" element={<LegacyAssignmentsRedirect />} />
            <Route path="bai-tap-kiem-tra/:programId" element={<LegacyAssignmentsRedirect />} />
            {/* Làm bài: /bai-hoc/:lessonId giữ deep link cũ (?che-do=training|testing&xem-lai=1&lam-lai=1) -> mở đúng lượt */}
            <Route path="bai-hoc/:lessonId" element={<Suspense fallback={<Loading />}><LessonEntryPage /></Suspense>} />
            <Route path="lam-bai/:attemptId" element={<Suspense fallback={<Loading />}><AttemptPage /></Suspense>} />
            <Route path="lam-bai/:attemptId/ket-qua" element={<Suspense fallback={<Loading />}><AttemptResultPage /></Suspense>} />
            <Route path="cua-hang" element={<ShopPage />} />
            <Route path="*" element={<ExternalModulePage />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </AppStateProvider>
  );
}
