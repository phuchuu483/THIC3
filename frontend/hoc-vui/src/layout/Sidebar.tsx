import { NavLink, useLocation } from 'react-router-dom';
import { BookOpen, ClipboardCheck, Coins, ExternalLink, Home, LogOut, Palette, Plus, Settings, Store } from 'lucide-react';
import { logout } from '../api/thic3';
import type { Subject, User } from '../api';
import { useTheme } from '../theme/ThemeContext';
import { AvatarImg, Img, ThemedIcon } from '../ui/Img';
import { num } from '../ui/format';

interface Props { user?: User; coins?: number; subject?: Subject; onNavigate: () => void; homeHref?: string; assignmentsHref?: string }

/**
 * Link module cũ "Bài tập" / "Kiểm tra" (Subject.modules) đã gộp vào trang Bài tập & Kiểm tra:
 * ẩn khỏi sidebar khi mục gộp hiện (route cũ vẫn hoạt động, CTA trong trang dùng href do backend trả).
 */
export const MERGED_ASSIGNMENT_MODULE_KEYS = ['training', 'testing', 'exercise', 'exercises', 'test', 'tests', 'assignments', 'bai-tap', 'kiem-tra'];

/** Màn hình bài học / làm bài thuộc mục nào của sidebar: theo trang đã mở bài (state.from), mặc định Khóa học. */
export function lessonNavSection(pathname: string, from?: unknown): 'course' | 'assignments' | null {
  if (!/^\/(bai-hoc|lam-bai)(\/|$)/.test(pathname)) return null;
  return typeof from === 'string' && (from === '/bai-tap' || from.startsWith('/bai-tap/')) ? 'assignments' : 'course';
}

export function Sidebar({ user, coins, subject, onNavigate, homeHref, assignmentsHref }: Props) {
  const { assets } = useTheme();
  const { pathname, state } = useLocation();
  const f = subject?.features;
  // "Trang chủ" sáng ở cả Trang chủ ngành (/nganh/...) lẫn trang chủ môn (/)
  const onHome = pathname === '/' || pathname === '/mon-hoc' || pathname === '/nganh' || pathname.startsWith('/nganh/');
  // Đang học bài mở từ trang Khóa học -> "Khóa học" vẫn sáng (mở từ Bài tập & Kiểm tra -> mục đó sáng)
  const lessonSection = lessonNavSection(pathname, (state as { from?: unknown } | null)?.from);
  const onAssignments = pathname === '/bai-tap' || pathname.startsWith('/bai-tap/') || lessonSection === 'assignments';
  const onCourse = lessonSection === 'course';
  const items = [
    { to: homeHref ?? '/', label: 'Trang chủ', icon: Home, show: true },
    { to: '/khoa-hoc', label: 'Khóa học', icon: BookOpen, show: !!f?.lessons },
    { to: assignmentsHref ?? '/bai-tap', label: 'Bài tập & Kiểm tra', icon: ClipboardCheck, show: !!assignmentsHref },
    { to: '/cua-hang', label: 'Cửa hàng', icon: Store, show: !!f?.shop },
  ].filter((i) => i.show);

  return (
    <aside className="sidebar" aria-label="Điều hướng chính">
      <div className="brand">
        <ThemedIcon path={assets.logo} fallback={Home} alt="" className="brand-logo" />
        <div>
          <div className="brand-name">Học Vui</div>
          <div className="brand-sub">Học · Luyện · Nhận xu · Chơi</div>
        </div>
      </div>

      {user && (
        <div className="profile">
          <div className="avatar">
            <AvatarImg url={user.avatarUrl} path={assets.defaultAvatar} />
          </div>
          <div className="profile-info">
            <div className="profile-name">{user.name}</div>
            <div className="muted">{user.roleLabel}</div>
            <div className="level">
              <span className="level-chip">Lv. {user.level}</span>
              <span className="bar"><span style={{ width: `${Math.round(user.levelProgress * 100)}%` }} /></span>
            </div>
          </div>
        </div>
      )}

      {coins !== undefined && (
        <div className="wallet">
          <ThemedIcon path={assets.stats.coins} fallback={Coins} alt="Xu" className="wallet-icon" />
          <strong>{num(coins)} xu</strong>
          {f?.shop && (
            <NavLink to="/cua-hang" className="wallet-add" aria-label="Dùng xu tại cửa hàng" onClick={onNavigate}>
              <Plus size={16} />
            </NavLink>
          )}
        </div>
      )}

      <nav className="nav">
        {items.map(({ to, label, icon: Icon }) => (
          <NavLink key={to} to={to} end={to === '/'} onClick={onNavigate} className={({ isActive }) => `nav-item${isActive || (label === 'Trang chủ' && onHome) || (label === 'Bài tập & Kiểm tra' && onAssignments) || (label === 'Khóa học' && onCourse) ? ' active' : ''}`}>
            <Icon size={20} strokeWidth={1.8} />
            <span>{label}</span>
          </NavLink>
        ))}
        {subject?.modules?.filter((m) => !(assignmentsHref && MERGED_ASSIGNMENT_MODULE_KEYS.includes(m.key))).map((m) => (
          <a key={m.key} href={m.href} className="nav-item" onClick={onNavigate}>
            <ExternalLink size={20} strokeWidth={1.8} />
            <span>{m.label}</span>
          </a>
        ))}
        {/* Trang quản trị THIC3 (cấu hình giao diện nằm trong đó) */}
        {user?.role === 'admin' && (
          <>
            <a href="/admin?tab=appearance" className="nav-item" onClick={onNavigate}>
              <Palette size={20} strokeWidth={1.8} />
              <span>Cấu hình giao diện</span>
            </a>
            <a href="/admin" className="nav-item" onClick={onNavigate}>
              <Settings size={20} strokeWidth={1.8} />
              <span>Quản trị hệ thống</span>
            </a>
          </>
        )}
        {user && (
          <button type="button" className="nav-item nav-item--button" onClick={() => void logout()}>
            <LogOut size={20} strokeWidth={1.8} />
            <span>Đăng xuất</span>
          </button>
        )}
      </nav>

      {assets.sidebarMascot && (
        <div className="sidebar-mascot" aria-hidden>
          <Img path={assets.sidebarMascot} alt="" />
        </div>
      )}
    </aside>
  );
}
