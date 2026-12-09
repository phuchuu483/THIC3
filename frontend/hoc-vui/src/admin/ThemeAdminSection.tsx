import type { ReactNode } from 'react';
import { MemoryRouter, NavLink, Route, Routes } from 'react-router-dom';
import { GraduationCap, Layers, MonitorSmartphone, SlidersHorizontal } from 'lucide-react';
import { AppStateProvider } from '../state/AppState';
import { AdminProgramThemePage } from './program-theme/AdminProgramThemePage';
import { AdminSubjectThemePage } from './subject-theme/AdminSubjectThemePage';
import { ThemePacksPage } from './ThemePacksPage';
// Style giao diện học viên cho bản xem trước (khi build admin THIC3, vite.config.mjs thu phạm vi vào .adm-embed)
import '../styles/global.css';
import './admin.css';

export type ThemeAdminSectionKind = 'appearance' | 'packs';

/**
 * UI cấu hình giao diện của Học vui, nhúng vào nội dung trang admin THIC3 (mục "Cấu hình giao diện" và "Gói chủ đề").
 * Khung trang (sidebar, topbar) là của admin THIC3; ở đây chỉ có nội dung. Các trang Học vui đọc ?mon= / ?nganh=
 * qua router nên chạy trong MemoryRouter riêng, không đổi URL /admin của THIC3.
 */
export function ThemeAdminSection({ section, legacy }: { section: ThemeAdminSectionKind; legacy?: ReactNode }) {
  const start = section === 'packs' ? '/goi-chu-de' : '/giao-dien';
  const tab = ({ isActive }: { isActive: boolean }) => `adm-embed-tab${isActive ? ' active' : ''}`;
  return (
    <AppStateProvider>
      <MemoryRouter initialEntries={[start]}>
        <div className="adm-root adm-embed">
          <nav className="adm-embed-tabs" aria-label="Cấu hình giao diện">
            <NavLink to="/giao-dien" className={tab}><MonitorSmartphone size={18} /> Giao diện theo môn học</NavLink>
            <NavLink to="/khoa-hoc" className={tab}><GraduationCap size={18} /> Giao diện Khóa học (ngành)</NavLink>
            <NavLink to="/goi-chu-de" className={tab}><Layers size={18} /> Gói chủ đề</NavLink>
            {legacy && <NavLink to="/che-do-hoc" className={tab}><SlidersHorizontal size={18} /> Chế độ học theo môn</NavLink>}
          </nav>
          <Routes>
            <Route path="/giao-dien" element={<AdminSubjectThemePage />} />
            <Route path="/khoa-hoc" element={<AdminProgramThemePage />} />
            <Route path="/goi-chu-de" element={<ThemePacksPage />} />
            {legacy && <Route path="/che-do-hoc" element={<div className="adm-embed-legacy">{legacy}</div>} />}
            <Route path="*" element={<AdminSubjectThemePage />} />
          </Routes>
        </div>
      </MemoryRouter>
    </AppStateProvider>
  );
}
