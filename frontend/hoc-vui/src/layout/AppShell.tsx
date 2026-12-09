import { useEffect, useState, type ReactNode } from 'react';
import { Menu, X } from 'lucide-react';
import type { Subject, User } from '../api';
import { assetUrl } from '../theme/assets';
import { themeToCssVars } from '../theme/resolveTheme';
import { ThemeScope } from '../theme/ThemeContext';
import type { ResolvedTheme } from '../theme/types';
import { Header } from './Header';
import { Sidebar } from './Sidebar';

export interface ShellProps {
  user?: User;
  subjects: Subject[];
  subject?: Subject;
  onSubjectChange?: (id: string) => void;
  theme: ResolvedTheme;
  coins?: number;
  children: ReactNode;
  /** Dùng cho admin preview: cùng renderer, không điều hướng. */
  preview?: boolean;
  /** Ẩn banner môn học (trang có tiêu đề riêng, vd. Cửa hàng). Thanh chọn môn + đồng hồ vẫn giữ. */
  hideHero?: boolean;
  /** Trang tự vẽ banner riêng gồm chuông + đồng hồ (vd. Khóa học): ẩn cả banner môn lẫn thanh đồng hồ trên cùng. */
  bannerInPage?: boolean;
  /** Đích của menu "Trang chủ" (Trang chủ ngành khi ngành đã bật). Thiếu = "/" như cũ. */
  homeHref?: string;
  /** Đích mục "Bài tập & Kiểm tra" (gộp hai mục Bài tập + Kiểm tra). Thiếu = ẩn mục. */
  assignmentsHref?: string;
  /** Chế độ tập trung (làm bài Kiểm tra): sidebar thu thành drawer ở mọi kích thước, mở bằng nút menu. */
  focus?: boolean;
}

/** Base Layout dùng chung mọi môn: sidebar + header + nội dung. Màu/ảnh lấy từ theme. */
export function AppShell({ user, subjects, subject, onSubjectChange, theme, coins, children, preview, hideHero, bannerInPage, homeHref, assignmentsHref, focus }: ShellProps) {
  const [drawer, setDrawer] = useState(false);
  useEffect(() => {
    if (!drawer) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setDrawer(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [drawer]);

  return (
    <ThemeScope theme={theme}>
      <div className={`shell-root${preview ? ' is-preview' : ''}`} style={themeToCssVars(theme, assetUrl)} data-theme={theme.id} data-density={theme.density ?? 'comfortable'}>
        <div className={`shell${drawer ? ' drawer-open' : ''}${focus ? ' shell--focus' : ''}`}>
          <button className="drawer-toggle" aria-label={drawer ? 'Đóng menu' : 'Mở menu'} aria-expanded={drawer} onClick={() => setDrawer((v) => !v)}>
            {drawer ? <X /> : <Menu />}
          </button>
          <div className="drawer-scrim" onClick={() => setDrawer(false)} aria-hidden />
          <Sidebar user={user} coins={coins} onNavigate={() => setDrawer(false)} subject={subject} homeHref={homeHref} assignmentsHref={assignmentsHref} />
          <main className="main">
            {!bannerInPage && <Header user={user} subject={subject} subjects={subjects} onSubjectChange={onSubjectChange} showHero={!hideHero} />}
            {children}
          </main>
        </div>
      </div>
    </ThemeScope>
  );
}
