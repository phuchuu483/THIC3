import { AdminInbox } from './admin-inbox';
import { AdminHeaderTools, BellIcon, type SentNotice } from './admin-header-tools';
import { CourseStudio } from './course-studio';
// UI cấu hình giao diện thiết kế bởi Học vui (frontend/hoc-vui), nhúng vào mục Cấu hình giao diện / Gói chủ đề
import { ThemeAdminSection } from './hoc-vui/src/admin/ThemeAdminSection';
import {OnlineStudents} from './online-students';
import { SubmissionManager } from './submission-manager';
import type {
  AdminData,
  AdminUser,
  AdminCourse,
  Table,
  Course,
  Session,
  Thread,
  Conversation,
  Results,
  AttemptDataUnion,
  CompactProgress,
  FinishedAttempt,
  HistoryItem,
  ReviewData,
  Question,
  Feedback,
  HomeData,
  User,
} from './types';
import type {
  ReactNode,
  Dispatch,
  SetStateAction,
  SyntheticEvent,
  FormEvent,
  MouseEvent as ReactMouseEvent,
} from 'react';
import {
  renderList,
  state,
  icons,
  icon,
  button,
  actionIcon,
  titleName,
  fmtPercent,
  fmtTime,
  fmtDate,
  letter,
  dayKey,
  monthKey,
  cssActive,
  checked,
  resultMetric,
  input,
  passwordInput,
  editFooter,
  courseLabel,
  pendingChoices,
  pendingMarks,
} from './shared';
import { Home, Readback, History, ReviewOverview, Review, Attempt } from './student';
import { tables, AdminView, resultModes, resultLessonName } from './admin';
import { createRef, useEffect, useRef, useState } from 'react';
import {StructuredAnswer,draftIssue} from './structured-answer';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { Clock, LiveContent, QuestionOptions } from './controls';
import { GiftCodes } from './gift-codes';
const app = document.querySelector<HTMLElement>('#app')!;
const dialog = document.querySelector<HTMLDialogElement>('#dialog')!;
const notice = document.querySelector<HTMLElement>('#notice')!;
const appRoot = createRoot(app);
const modalRoot = createRoot(dialog);
const inboxContent = createRef<Dispatch<SetStateAction<ReactNode>>>(),
  logContent = createRef<Dispatch<SetStateAction<ReactNode>>>();
let dialogVersion = 0;

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : String(error);
}
function errorStatus(error: unknown) {
  return error instanceof Error && 'status' in error ? error.status : undefined;
}
async function api<T = unknown>(path: string, method = 'GET', body?: unknown): Promise<T> {
  if (method !== 'GET') preparedRead = null;
  const opts: RequestInit = { method, credentials: 'same-origin' };
  if (body !== undefined) {
    opts.headers = { 'Content-Type': 'application/json' };
    opts.body = JSON.stringify(body);
  }
  const response = await fetch('/api' + path, opts);
  if (response.status === 401 && state.user && path !== '/login') {
    state.user = null;
    if (dialog.open) dialog.close();
    render();
    location.replace('/');
  }
  const data: unknown = await response.json();
  if (!response.ok) {
    const message =
      data && typeof data === 'object' && 'error' in data && typeof data.error === 'string'
        ? data.error
        : 'Không thể kết nối.';
    throw Object.assign(new Error(message), { status: response.status });
  }
  return data as T;
}
let flashTimer: number;
function flash(message: string, error = false) {
  notice.textContent = message;
  notice.className = error ? 'visible error' : 'visible';
  clearTimeout(flashTimer);
  flashTimer = setTimeout(() => (notice.className = ''), 3900);
}
async function perform(action: () => unknown) {
  if (state.busy) return;
  state.busy = true;
  try {
    if (!positionSave || (await positionSave)) await action();
  } catch (error) {
    flash(errorMessage(error), true);
  } finally {
    state.busy = false;
  }
}
function setBackground() {
  const isAdmin = state.admin && state.user;
  document.body.className = isAdmin ? 'admin-theme' : 'study-theme';
}
function calendar() {
  const today = dayKey(new Date());
  const y = state.month.getFullYear(),
    m = state.month.getMonth();
  const count = new Date(y, m + 1, 0).getDate(),
    offset = (new Date(y, m, 1).getDay() + 6) % 7;
  const pad = renderList(Array.from({ length: offset }, () => <span></span>));
  const cells = renderList(
    Array.from({ length: count }, (_, i) => {
      const key = [y, String(m + 1).padStart(2, '0'), String(i + 1).padStart(2, '0')].join('-');
      const note = state.notes[key];
      return (
        <button
          type="button"
          className={
            'day level-' +
            String(state.home?.calendar[key] || 0) +
            String(key === today ? ' today' : '') +
            String(note ? ' has-note' : '')
          }
          data-action="day-note"
          data-day={key}
          aria-label={
            String(i + 1) + '/' + String(m + 1) + '/' + String(y) + String(note ? ', có ghi chú' : '')
          }
          {...(key === today ? { 'aria-current': 'date' } : {})}
        >
          {i + 1}
        </button>
      );
    }),
  );
  return (
    <section className="calendar">
      <div className="calendar-head">
        <strong>{icon('history')} Lịch luyện tập</strong>
        <div>
          {actionIcon('Tháng trước', 'left', 'month', { 'data-delta': '-1' })}
          <b>
            {m + 1}/{y}
          </b>
          {actionIcon('Tháng sau', 'right', 'month', { 'data-delta': '1' })}
        </div>
      </div>
      <div className="calendar-grid">
        {renderList(['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'].map((d) => <small>{d}</small>))}
        {pad}
        {cells}
      </div>
      <p className="calendar-key">
        <i></i> Một lượt <i></i> Từ hai lượt cùng bài <span className="note-key">Có ghi chú</span>
      </p>
    </section>
  );
}
function openDayNote(day: string) {
  const title = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'full', timeZone: 'UTC' }).format(
    new Date(day + 'T00:00:00Z'),
  );
  const body = state.notes[day] || '';
  openModal(
    title ?? '',
    <form data-form="day-note" data-day={day}>
      <div className="form-stack modal-fields">
        <label>
          Ghi chú của bạn
          <textarea name="body" rows={5} maxLength={2000} defaultValue={body ?? ''} />
        </label>
        <p className="form-error" aria-live="polite"></p>
      </div>
      <div className="dialog-footer">
        {body ? (
          <button type="submit" className="button danger" value="delete">
            Xóa ghi chú
          </button>
        ) : (
          ''
        )}
        <button type="submit" className="button primary" value="save">
          Lưu ghi chú
        </button>
      </div>
    </form>,
  );
}
function mediaButtons() {
  return (
    <div className="media">
      {button('Nhạc: ' + (state.sound ? 'Bật' : 'Tắt'), 'sound', {
        symbol: 'audio',
        kind: state.sound ? 'primary' : 'quiet',
        attrs: { 'aria-pressed': state.sound },
      })}
    </div>
  );
}
function presenceMarkup() {
  return (
    <div className="presence">
      <div>
        <b data-presence="online">{state.presence.online}</b>
        <small>Online</small>
      </div>
      <div>
        <b data-presence="offline">{state.presence.offline}</b>
        <small>Offline</small>
      </div>
    </div>
  );
}
function courseNavigation() {
  const groups = new Map<number, Course[]>();
  for (const course of state.courses) {
    if (!groups.has(course.major)) groups.set(course.major, []);
    groups.get(course.major)!.push(course);
  }
  return renderList(
    Array.from(groups, ([id, courses]) => {
      const open = !state.foldedMajors.has(id);
      const links = renderList(
        courses.map((c) => (
          <button
            className={'nav-entry' + String(cssActive(state.course?.id, c.id))}
            data-action="course"
            data-id={c.id}
          >
            {c.name ?? ''}
          </button>
        )),
      );
      return (
        <section className="nav-major">
          <button
            type="button"
            className="nav-main major-toggle"
            data-action="toggle-major"
            data-id={id}
            aria-expanded={open}
            aria-controls={'major-courses-' + String(id)}
          >
            {courses[0].majorName ?? ''}
            {icon('chevron')}
          </button>
          <div id={'major-courses-' + String(id)} className="course-accordion" inert={!open}><div className="course-accordion-clip">{links}</div></div>
        </section>
      );
    }),
  );
}
function Sidebar() {
  const menu = state.admin ? (
    <>
      <button className={'nav-entry' + cssActive(state.adminTab, 'home')} data-action="admin-tab" data-tab="home" aria-current={state.adminTab === 'home' ? 'page' : undefined}>
        {icon('house')} Trang chủ
      </button>
      <div className="admin-course-group">
        <button className="nav-main" data-action="menu" aria-expanded={state.menuOpen} aria-controls="admin-course-submenu">
          {icon('book')} Quản lý môn học {icon('chevron')}
        </button>
        <div id="admin-course-submenu" className="course-accordion" inert={!state.menuOpen}>
          <div className="course-accordion-clip">
            <div className="nav-sub">
              {[
                ['majors', 'Tên ngành'],
                ['courses', 'Danh sách môn học'],
                ['questions', 'Câu hỏi'],
              ].map(([t, n]) => (
                <button key={t} className={'nav-entry' + cssActive(state.adminTab, t)} data-action="admin-tab" data-tab={t}>
                  {n}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
      <button
        className={'nav-entry' + String(cssActive(state.adminTab, 'users'))}
        data-action="admin-tab"
        data-tab="users"
      >
        {icon('user')} Quản lý người dùng
      </button>
      <button className={'nav-entry'+cssActive(state.adminTab,'online')} data-action="admin-tab" data-tab="online">{icon('group')}Học sinh online</button>
      <button className={'nav-entry'+cssActive(state.adminTab,'submissions')} data-action="admin-tab" data-tab="submissions">
        {icon('clipboard')} Quản lý bài làm
      </button>
      <button className={'nav-entry' + cssActive(state.adminTab, 'packs')} data-action="admin-tab" data-tab="packs">
        {icon('bookmark')} Gói chủ đề
      </button>
      <button
        className={'nav-entry' + String(cssActive(state.adminTab, 'giftcodes'))}
        data-action="admin-tab"
        data-tab="giftcodes"
      >
        {icon('ticket')} Gift code
      </button>
      <button
        className={'nav-entry' + String(cssActive(state.adminTab, 'results'))}
        data-action="admin-tab"
        data-tab="results"
      >
        {icon('history')} Lịch sử kết quả
      </button>
      <button className={'nav-entry' + cssActive(state.adminTab, 'appearance')} data-action="admin-tab" data-tab="appearance">
        {icon('gear')} Cấu hình giao diện
      </button>
      <a className="nav-entry" href="/">
        {icon('book')} Trang người dùng
      </a>
    </>
  ) : (
    <>
      <button className="nav-main" data-action="menu" aria-expanded={state.menuOpen}>
        {icon('book')} Môn học {icon('chevron')}
      </button>
      <div className="course-accordion" inert={!state.menuOpen}><div className="course-accordion-clip"><div className="nav-sub">{courseNavigation() || <p className="muted">Chưa được cấp môn học.</p>}</div></div></div>
      {mediaButtons()}
      {state.home?.ui?.flags.calendar !== false && calendar()}
      {state.user?.role === 'admin' ? (
        <a className="nav-entry" href="/admin">
          {icon('shield')} Trang admin
        </a>
      ) : (
        ''
      )}
    </>
  );
  return (
    <aside className="sidebar" aria-label="Điều hướng" {...(state.collapsed ? { hidden: true } : {})}>
      {state.admin && <button type="button" className="admin-brand" aria-label="Học Vui · Trang chủ quản trị" data-action="admin-tab" data-tab="home"><img src="/assets/studio-bieu-tuong-dau-chan-meo.png" alt="" /><div><strong>Học Vui</strong><small>Quản trị hệ thống</small></div></button>}
      {!state.admin && <div className="account">
        <b>Xin chào bạn {titleName()}</b>
        {actionIcon('Thông tin cá nhân', 'gear', 'personal-profile')}
        {actionIcon('Đăng xuất', 'logout', 'logout')}
      </div>}
      {!state.admin && presenceMarkup()}
      <nav>{menu}</nav>
      {state.admin && presenceMarkup()}
    </aside>
  );
}
interface InstallEvent extends Event {
  prompt(): Promise<unknown>;
}
let installPrompt: InstallEvent | null;
let installedHere = false;
window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault();
  if ('prompt' in event) installPrompt = event as InstallEvent;
});
window.addEventListener('appinstalled', () => {
  installedHere = true;
  installPrompt = null;
  render();
});
if ('serviceWorker' in navigator && window.isSecureContext) {
  navigator.serviceWorker
    .register('/sw.js')
    .catch((error) => console.warn('Learning service worker:', error));
}
function installButton() {
  if (
    installedHere ||
    (navigator as Navigator & { standalone?: boolean }).standalone ||
    matchMedia('(display-mode: standalone)').matches
  )
    return '';
  return actionIcon('Cài Learning', 'download', 'install-learning');
}
async function installLearning() {
  if (installPrompt) {
    const prompt = installPrompt;
    installPrompt = null;
    try {
      await prompt.prompt();
      return;
    } catch {
      // The browser may withdraw the prompt. Keep manual installation available.
    }
  }
  openModal(
    'Cài Learning',
    <div className="modal-fields">
      <p>
        <b>iPhone hoặc iPad</b>
        <br />
        Mở Learning trong Safari, chọn Chia sẻ → Thêm vào Màn hình chính. Bật “Mở dưới dạng ứng dụng web” nếu
        có, rồi chọn Thêm.
      </p>
      <p>
        <b>Android</b>
        <br />
        Mở Learning trong Chrome, nhấn ⋮ → Cài đặt ứng dụng hoặc Thêm vào màn hình chính, rồi xác nhận.
      </p>
      <p>
        <b>Máy tính</b>
        <br />
        Mở trang trong Chrome hoặc Edge và chọn biểu tượng cài đặt trên thanh địa chỉ nếu có.
      </p>
      <p>Cần kết nối Internet để đăng nhập, làm bài và chat.</p>
    </div>,
  );
}
const events = {
  onClick: handleClick,
  onSubmit: handleSubmit,
  onChange: handleChange,
  onInput: handleInput,
  onPointerOver: prepareRead,
  onFocus: prepareRead,
};

function Login() {
  return (
    <main className="login-view" {...events}>
      <div className="login-media">{mediaButtons()}</div>
      <form className="login-card" data-form="login">
        <h1>Xin chào, ôn tập nhé</h1>
        <label>
          Tên đăng nhập
          <input name="username" autoComplete="username" required maxLength={48} />
        </label>
        <label>
          Mật khẩu
          <span className="password-wrap">
            <input name="password" type="password" autoComplete="current-password" required maxLength={128} />
            {actionIcon('Hiện mật khẩu', 'eye', 'eye')}
          </span>
        </label>
        <label className="check">
          <input type="checkbox" name="remember" /> Ghi nhớ mật khẩu
        </label>
        <button className="button primary wide" type="submit">
          Đăng nhập {icon('right')}
        </button>
        <p className="form-error" aria-live="polite"></p>
      </form>
    </main>
  );
}
const fetchNoticeHistory = () => api<SentNotice[]>('/admin/notices');
function NoticeComposer({ catalog, userId }: { catalog: AdminData; userId?: number }) {
  const [scope, setScope] = useState('user');
  const [target, setTarget] = useState(userId ?? 0);
  const users = catalog.users.filter(user => user.role === 'user');
  const options = scope === 'major' ? catalog.majors : scope === 'course'
    ? catalog.courses.map(course => ({id:course.id, name:courseLabel(course)}))
    : users.map(user => ({id:user.id, name:user.last + ' ' + user.first + ' (' + user.username + ')'}));
  const majorCourses = new Set(catalog.courses.filter(course => course.major === target).map(course => course.id));
  const recipients = users.filter(user => {
    if (scope === 'all') return true;
    if (scope === 'major') return user.grants.some(id => majorCourses.has(id));
    return scope === 'course' ? user.grants.includes(target) : user.id === target;
  }).length;
  return <form data-form="notice"><div className="notice-fields">
    {userId ? <input type="hidden" name="scope" value="user" /> :
      <fieldset className="notice-scopes"><legend>Phạm vi gửi</legend><div>
        {([['all','Tất cả','group'],['major','Theo ngành','layers'],['course','Theo môn','book'],['user','Theo người dùng','user']]).map(([value,label,symbol]) =>
          <label key={value}><input type="radio" name="scope" value={value} checked={scope===value}
            onChange={() => {setScope(value); setTarget(0);}} />
            <span>{icon(symbol)}{label}{scope===value && <i>{icon('check')}</i>}</span>
          </label>)}
      </div></fieldset>}
    {userId ? <input type="hidden" name="recipient" value={userId} /> : scope !== 'all' &&
      <label>{scope === 'major' ? 'Ngành học' : scope === 'course' ? 'Môn học' : 'Người dùng'}
        <select name="recipient" required value={target || ''} onChange={e => setTarget(Number(e.target.value))}>
          <option value="">Chọn đối tượng nhận…</option>
          {options.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
      </label>}
    <label htmlFor="notice-body">Nội dung thông báo
      <textarea id="notice-body" name="body" rows={4} maxLength={2000} placeholder="Nhập nội dung thông báo…" required />
    </label>
    <p className="form-error" role="alert" />
    </div><footer className="notice-footer">
      <div role="status">{icon('group')}<span><b>{recipients} người nhận</b><small>Dự kiến</small></span></div>
      {button('Hủy','close-modal')}
      <button className="button primary" type="submit" disabled={!recipients}>{icon('send')}Gửi thông báo</button>
    </footer>
  </form>;
}
function UserNoticeBell() {
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState(false);
  const [feed, setFeed] = useState<{ unread: number; items: { id: number; body: string; sent: number; seen: number }[] } | null>(null);
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let version = 0;
    async function refresh() {
      const current = ++version;
      try {
        const result = await api<NonNullable<typeof feed>>(open ? '/notices?list=1' : '/notices');
        if (current === version) { setFeed(result); setFailed(false); }
      } catch { if (current === version) setFailed(true); }
    }
    void refresh();
    window.addEventListener('user-notices-refresh', refresh);
    return () => { version++; window.removeEventListener('user-notices-refresh', refresh); };
  }, [open]);
  useEffect(() => {
    if (!open) return;
    function outside(event: Event) {
      if (event.target instanceof Node && !root.current?.contains(event.target)) setOpen(false);
    }
    function escape(event: KeyboardEvent) {
      if (event.key === 'Escape') { root.current?.querySelector('button')?.focus(); setOpen(false); }
    }
    document.addEventListener('pointerdown', outside);
    document.addEventListener('focusin', outside);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('focusin', outside);
      document.removeEventListener('keydown', escape);
    };
  }, [open]);
  const count = feed?.unread ?? 0;
  async function markRead(id: number) {
    try {
      await api('/notices/read', 'POST', { id });
      window.dispatchEvent(new Event('user-notices-refresh'));
    } catch (error) { flash(errorMessage(error), true); }
  }
  return <div className="admin-header-tools user-notices" ref={root}>
    <button type="button" className={'admin-bell' + (count ? ' has-notices' : '')} onClick={() => setOpen(!open)}
      aria-expanded={open} aria-controls="user-notices-list" aria-label={count ? count + ' thông báo mới từ admin' : 'Thông báo từ admin'}>
      <BellIcon />{count > 0 && <span className="bell-count">{count > 99 ? '99+' : count}</span>}
    </button>
    {<section hidden={!open} inert={!open} className="admin-flyout" id="user-notices-list" aria-label="Thông báo từ admin">
      <strong>Thông báo từ admin</strong>
      {failed ? <p>Chưa tải được thông báo.</p> : !feed || (!feed.items.length && count) ? <p>Đang tải…</p> :
        !feed.items.length ? <p>Bạn chưa có thông báo.</p> : feed.items.map(item =>
          <article key={item.id}><time>{fmtDate(item.sent)}</time><p>{item.body}</p>
            {!item.seen && <button type="button" onClick={() => void markRead(item.id)}>Đánh dấu đã đọc</button>}
          </article>)}
    </section>}
  </div>;
}
function ChatLauncher({ admin }: { admin: boolean }) {
  const [unread, setUnread] = useState(0);
  useEffect(() => {
    let request = 0;
    const update = async () => {
      const current = ++request;
      const result = await api<{ unread: number }>(admin ? '/admin/chat-unread' : '/chat/unread');
      if (current === request) setUnread(result.unread);
    };
    const updateCount = () => { void update().catch(() => {}); };
    const sync = (reset: boolean) => {
      if (reset && !admin) window.dispatchEvent(new Event('user-notices-refresh'));
      updateCount();
      void refreshChat(reset).catch((error) => flash(errorMessage(error), true));
    };
    const visible = () => { if (!document.hidden) sync(true); };
    const events = new EventSource('/api/chat/events');
    function refreshSubmissions() {
      if(!admin) return;
      window.dispatchEvent(new Event('submissions-refresh'));
      if(state.adminTab==='results') void loadResults(state.resultList?.page??0).catch(()=>{});
    }
    events.onopen = () => {sync(true);refreshSubmissions();};
    events.onmessage = (event) => {
      if(event.data==='submission'){refreshSubmissions();return;}
      if (event.data === 'notice') {
        if (!admin) window.dispatchEvent(new Event('user-notices-refresh'));
        return;
      }
      if (event.data === 'read' && !dialog.querySelector('[data-inbox]')) updateCount();
      else sync(event.data === 'reset');
    };
    updateCount();
    window.addEventListener('chat-unread-refresh', updateCount);
    document.addEventListener('visibilitychange', visible);
    return () => {
      request++;
      events.close();
      window.removeEventListener('chat-unread-refresh', updateCount);
      document.removeEventListener('visibilitychange', visible);
    };
  }, [admin]);
  const title = admin ? 'Hộp thư người dùng' : 'Chat với admin';
  return <div className={'chat-control' + (unread ? ' has-unread' : '')}>
    {actionIcon(unread ? title + ' · ' + unread + ' tin nhắn chưa đọc' : title, 'chat', 'chat')}
    {unread > 0 && <span className="chat-unread-count" aria-hidden="true">{unread > 99 ? '99+' : unread}</span>}
  </div>;
}

function Layout({ children }: { children: ReactNode }) {
  return (
    <div {...events} className={'layout ' + String(state.collapsed ? 'is-collapsed' : '')}>
      <Sidebar />
      <div className="content">
        <header className="topbar">
          {actionIcon(state.collapsed ? 'Hiện sidebar' : 'Ẩn sidebar', 'menu', 'sidebar', {
            'aria-expanded': !state.collapsed,
          })}
          {state.admin ? (
            <>
              <div className="admin-banner-title">
                {state.adminTab === 'appearance' ? <><h1>Cấu hình giao diện</h1><p>Tùy chỉnh giao diện người học theo môn học và trang Khóa học theo ngành.</p></> : state.adminTab === 'packs' ? <><h1>Gói chủ đề</h1><p>Các gói giao diện dùng lại cho nhiều môn học.</p></> : state.adminTab === 'online' ? <><h1>Học sinh online</h1><p>Theo dõi học sinh đang trực tuyến và bài các em đang làm.</p></> : <strong>Quản trị hệ thống</strong>}
              </div>
              <AdminHeaderTools name={titleName()} fetchHistory={fetchNoticeHistory} />
            </>
          ) : (
            <div className="clock-controls">
              {installButton()}
              <div id="clock" className="clock">
                {<Clock icon={icon('clock')} />}
              </div>
              <UserNoticeBell key={state.user?.id} />
            </div>
          )}
        </header>
        <main
          id="main-content"
          key={state.admin ? state.adminTab : state.page + ':' + (state.course?.id ?? '')}
        >
          {children}
        </main>
      </div>
      <ChatLauncher key={String(state.user?.id) + ':' + state.admin} admin={state.admin} />
    </div>
  );
}
matchMedia('(max-width: 1050px)').addEventListener('change', (event) => {
  if (!event.matches || state.collapsed) return;
  state.collapsed = true;
  const sidebar = app.querySelector<HTMLElement>('.sidebar');
  if (sidebar) {
    sidebar.hidden = true;
    app.querySelector<HTMLElement>('.layout')?.classList.add('is-collapsed');
    const toggle = app.querySelector<HTMLButtonElement>('[data-action=sidebar]');
    if (!toggle) return;
    toggle.setAttribute('aria-expanded', 'false');
    toggle.setAttribute('aria-label', 'Hiện sidebar');
    toggle.title = 'Hiện sidebar';
  }
});
function refreshReview(r: ReviewData) {
  if (state.page === 'review' && state.review === r && state.user) render();
}
async function chooseReviewAnswer(choice: number) {
  const r = state.review;
  if (!r || !state.course) return;
  const q = r.items[r.position];
  if (!q || r.results[r.position] || r.saving.has(q.id)) return;
  r.saving.add(q.id);
  if (Number.isInteger(q.answer))
    r.results[r.position] = { choice, feedback: { ...q, correct: choice === q.answer } };
  refreshReview(r);
  try {
    const feedback = await api<Feedback>('/courses/' + state.course.id + '/review' + r.filter, 'POST', {
      question: q.id,
      choice,
    });
    r.results[r.items.indexOf(q)] = { choice, feedback };
  } catch (error) {
    const index = r.items.indexOf(q);
    if (errorStatus(error) === 404) {
      const current = r.items[r.position];
      r.items.splice(index, 1);
      r.results.splice(index, 1);
      r.position =
        current === q ? Math.max(0, Math.min(index, r.items.length - 1)) : r.items.indexOf(current);
      flash('Câu này không còn trong danh sách ôn.');
    } else {
      delete r.results[index];
      flash('Chưa lưu được câu trả lời. ' + errorMessage(error), true);
    }
  } finally {
    r.saving.delete(q.id);
    refreshReview(r);
  }
}
function openModal(
  title: ReactNode,
  content: ReactNode,
  { wide = false, close = 'close-modal', type = '' } = {},
) {
  dialog.className = wide ? 'wide-dialog' : '';
  dialog.dataset.type = type;
  const body = (
    <>
      <header className="dialog-head">
        <h2 id="dialog-title">{title}</h2>
        {actionIcon('Đóng', 'cross', close)}
      </header>
      {content}
    </>
  );
  flushSync(() =>
    modalRoot.render(
      <div className="modal-content" {...events} key={++dialogVersion}>
        {body}
      </div>,
    ),
  );
  if (!dialog.open) dialog.showModal();
}
const chatEmoji = [
  ['😆', 'Vui vẻ'],
  ['🙄', 'Đảo mắt'],
  ['😍', 'Trái tim'],
  ['👍', 'Đồng ý'],
  ['🙏', 'Cảm ơn'],
  ['🎉', 'Chúc mừng'],
  ['🤔', 'Suy nghĩ'],
  ['👋', 'Chào'],
  ['✅', 'Hoàn tất'],
  ['😡', 'Tức giận'],
  ['😱', 'Sợ hãi'],
  ['😢', 'Buồn'],
  ['🤨', 'Khó hiểu'],
];
function openChat(owner?: { id: number; name: string }) {
  if (state.admin && !owner) {
    openModal(<><span className="mail-icon">✉</span><span>Hộp thư người dùng<small>Quản lý, trao đổi và gửi thông báo cho người dùng trong hệ thống</small></span></>,
      <div data-mail-root=""><LiveContent ref={inboxContent} /></div>, {type:'chat'});
  } else if (owner) {
    openModal('Chat với ' + owner.name, chatPanel(owner), {type:'chat'});
  } else {
    openModal(<><img src="/assets/admin-profile-avatar.png" alt=""/>
      <span>Quản trị viên (Admin)<small data-presence="">Đang kết nối…</small></span>
      <details className="support-info"><summary aria-label="Thông tin hỗ trợ">ⓘ</summary>
        <span>Hãy ghi rõ tên môn học, bài tập và lỗi bạn gặp. Không gửi mật khẩu qua chat.</span>
      </details></>,
      <><aside className="support-art">
        <div>{icon('chat')}</div>
        <h3>Liên hệ với<br/>Quản trị viên</h3>
        <p>Gửi tin nhắn, câu hỏi hoặc báo lỗi để được hỗ trợ nhanh chóng.</p>
        <ul><li>{icon('chat')}Hỗ trợ kỹ thuật</li><li>{icon('book')}Giải đáp thắc mắc</li><li>{icon('alert')}Tiếp nhận báo lỗi</li></ul>
      </aside>{chatPanel()}</>, {type:'chat'});
  }
  return refreshChat();
}

function chatPanel(owner?: {id:number;name:string}, draft = '') {
  return (
    <div className="chat-panel">
      {owner ? (
        <div className="chat-send chat-controls">
          {!dialog.querySelector('[data-mail-root]') && button('Về hộp thư', 'chat', { symbol: 'left' })}
          <button className="button" type="button" data-action="compose-notice" data-id={owner.id} data-name={owner.name} hidden>Gửi thông báo</button>
          <button
            type="button"
            className="button"
            data-action="chat-permission"
            data-id={owner.id}
            hidden
          ></button>
          {button('Xóa đoạn chat', 'delete-chat', {
            kind: 'danger',
            symbol: 'trash',
            attrs: { 'data-id': owner.id, 'data-name': owner.name ?? '' },
          })}
        </div>
      ) : (
        ''
      )}
      <div
        className="chat-log"
        role="log"
        aria-label="Nội dung trò chuyện"
        data-path={owner ? '/admin/chats/' + owner.id : '/chat'}
        data-owner-name={owner?.name ?? ''}
        data-last="0"
      >
        <LiveContent ref={logContent} />
      </div>
      <p className="muted" role="status" data-chat-status="" hidden>
        Admin đã tắt quyền gửi tin nhắn của bạn.
      </p>
      <form data-form="chat" hidden>
        <label htmlFor="chat-message">Tin nhắn</label>
        <textarea
          aria-label="Tin nhắn"
          id="chat-message"
          defaultValue={draft}
          name="body"
          maxLength={2000}
          rows={2}
          required
          placeholder={owner ? "Nhập nội dung phản hồi…" : "Nhập tin nhắn…"}
        ></textarea>
        <div className="chat-send">
          <button
            type="button"
            className="icon-button"
            data-action="chat-emoji"
            title="Chọn emoji"
            aria-label="Chọn emoji"
            aria-controls="chat-emoji-list"
            aria-expanded="false"
          >
            😊
          </button>
          <p className="form-error" aria-live="polite"></p>
          <button className="button primary" type="submit" aria-label="Gửi tin nhắn">
            {owner ? 'Gửi' : <span aria-label="Gửi tin nhắn" title="Gửi tin nhắn">{icon('send')}</span>}
          </button>
        </div>
        <div id="chat-emoji-list" hidden>
          {renderList(
            chatEmoji.map(([emoji, label]) => (
              <button
                type="button"
                className="icon-button"
                data-action="insert-emoji"
                data-emoji={emoji}
                aria-label={label}
              >
                {emoji}
              </button>
            )),
          )}
        </div>
      </form>
    </div>
  );

}
async function acknowledgeChat(log: HTMLElement) {
  const through = Number(log.dataset.received || 0);
  if (document.hidden || !dialog.open || !log.isConnected || through <= Number(log.dataset.read || 0)) return;
  await api(log.dataset.path + '?read=1', 'POST', { through });
  log.dataset.read = String(Math.max(through, Number(log.dataset.read || 0)));
  window.dispatchEvent(new Event('chat-unread-refresh'));
}
let chatRefresh = 0;
async function refreshChat(reset = false, threadOnly = false) {
  if (!dialog.open || dialog.dataset.type !== 'chat') return;
  const request = ++chatRefresh;
  const inbox = dialog.querySelector('[data-mail-root]');
  if (inbox && !threadOnly) {
    const chats = await api<Thread[]>('/admin/chats');
    if (!inbox.isConnected || request !== chatRefresh) return;
    inboxContent.current?.(<AdminInbox threads={chats} panel={chatPanel}
      refresh={()=>void refreshChat(false,true).catch(error=>flash(errorMessage(error),true))} />);
  }
  const log = dialog.querySelector<HTMLElement>('.chat-log');
  if (!log) return;
  if (reset) log.dataset.reset = 'yes';
  const full = log.dataset.reset === 'yes';
  const { messages, adminName, adminOnline, chatAllowed, canManageChat } = await api<Conversation>(
    log.dataset.path + '?thread=1&after=' + (full ? 0 : log.dataset.last),
  );
  if (!dialog.open || !log.isConnected || request !== chatRefresh) return;
  const toggle = dialog.querySelector<HTMLButtonElement>('[data-action="chat-permission"]');
  if (toggle) {
    const compose = dialog.querySelector<HTMLButtonElement>('[data-action="compose-notice"]');
    if (compose) compose.hidden = !canManageChat;
    toggle.hidden = !canManageChat;
    toggle.dataset.allowed = String(chatAllowed);
    toggle.textContent = chatAllowed ? 'Tắt quyền chat' : 'Cho phép chat';
  }
  const canSend = Boolean(toggle) || chatAllowed;
  dialog.querySelector<HTMLElement>('[data-form="chat"]')!.hidden = !canSend;
  dialog.querySelector<HTMLElement>('[data-chat-status]')!.hidden = canSend;
  if (full) {
    logContent.current?.(null);
    log.dataset.last = '0';
    delete log.dataset.day;
    delete log.dataset.received;
    delete log.dataset.read;
    delete log.dataset.reset;
  }
  const presence = dialog.querySelector<HTMLElement>('[data-presence]');
  if (presence) {
    presence.textContent = adminOnline ? 'Đang hoạt động' : 'Hiện ngoại tuyến';
    presence.dataset.online = String(adminOnline);
    presence.title = adminName || 'Quản trị viên';
  }
  const fresh = messages.filter((m) => m.id > Number(log.dataset.last));
  if (!fresh.length) {
    if (!log.childElementCount) logContent.current?.(<p className="muted">Chưa có tin nhắn.</p>);
    return acknowledgeChat(log);
  }
  const stick = log.scrollHeight - log.clientHeight - log.scrollTop < 50;
  if (log.dataset.last === '0') logContent.current?.(null);
  let previousDay = log.dataset.day;
  const entries = fresh.map((m) => {
    const mine = Boolean(m.reply) === state.admin;
    if (!state.admin) {
      const date = new Date(m.sent);
      const day = dayKey(date);
      const divider = day !== previousDay;
      previousDay = day;
      return <div className="support-entry" key={m.id}>
        {divider && <div className="support-date"><span>{day.split('-').reverse().join('/')}</span></div>}
        <div className={'support-line'+(mine?' outgoing':'')}>
          {mine ? <span className="support-initial" aria-label="Bạn">{titleName().slice(0,1).toUpperCase() || 'U'}</span>
            : <img src="/assets/admin-profile-avatar.png" alt="Quản trị viên"/>}
          <div><p>{m.body}</p><time dateTime={date.toISOString()}>{date.toLocaleTimeString('vi-VN',{hour:'2-digit',minute:'2-digit',timeZone:'Asia/Ho_Chi_Minh'})}{mine && <span title="Đã gửi"> ✓</span>}</time></div>
        </div>
      </div>;
    }
    return <div key={m.id} className={'chat-bubble'+(mine?' mine':'')}>
      <small>{mine ? 'Bạn' : (log.dataset.ownerName ?? '')} · {fmtDate(m.sent)}</small>
      <p>{m.body ?? ''}</p>
    </div>;
  });
  if (previousDay) log.dataset.day = previousDay;
  logContent.current?.((previous) => [
    previous,
    entries,
  ]);
  log.dataset.last = String(fresh[fresh.length - 1].id);
  for (const message of fresh) {
    if (Boolean(message.reply) !== state.admin) log.dataset.received = String(message.id);
  }
  if (stick) log.scrollTop = log.scrollHeight;
  await acknowledgeChat(log);
}
function renderAttempt() {
  const a = state.attempt;
  if (!a) return;
  if (a.ended !== null) return displayResult(a);
  const grid = state.page === 'attempt' && document.querySelector<HTMLElement>('#main-content .exam-grid');
  if (grid) render();
  else {
    state.page = 'attempt';
    render();
    window.scrollTo(0, 0);
  }
  tick();
}
async function displayResult(a: FinishedAttempt) {
  state.attempt = null;
  state.warning = false;
  state.page = 'home';
  if (state.course) {
    try {
      if (state.course) await loadHome(state.course.id);
    } catch (error) {
      flash(errorMessage(error), true);
      render();
    }
  }
  if (a.mode === 'training') {
    openModal(
      'Training · Bài ' + a.lesson,
      <div className="result">
        <h3>Đã hoàn thành lượt luyện tập</h3>
        <strong className="score">{fmtPercent(a.percent)}</strong>
        <p>{a.correct} / {a.size} câu đúng · {fmtTime(a.duration)}</p>
        <div className="result-actions">{button('Đóng', 'close-modal', { kind: 'primary' })}</div>
      </div>,
    );
    return;
  }
  const pass = a.percent >= 90;
  const message = pass ? 'Òi ơi, ' + titleName() + ' giỏi quá taaa' : 'Chưa đạt, Làm lại nhe';
  openModal(
    a.mode === 'mock' ? 'Kết quả Thi Thử' : 'Kết quả Testing · Bài ' + a.lesson,
    <div className="result">
      <strong className="score">{fmtPercent(a.percent)}</strong>
      <div className={'result-message ' + String(pass ? 'success' : 'retry')}>
        {message}
        <img src={'/assets/' + String(pass ? 'passed' : 'retry') + '.webp'} alt={''} width="39" height="39" />
      </div>
      <div className="result-metrics">
        {resultMetric('Số câu đúng', a.correct + ' / ' + a.size)}
        {resultMetric('Số câu sai', a.wrong + ' / ' + a.size, 'wrong')}
        {resultMetric('Thời gian làm bài', fmtTime(a.duration))}
      </div>
      <div className="result-actions">
        {button('Đóng', 'close-modal', { kind: a.wrong ? 'quiet' : 'primary' })}
        {a.wrong && state.home?.ui?.flags.review !== false
          ? button('Ôn lại ' + a.wrong + ' câu sai', 'review-attempt', {
              kind: 'primary',
              attrs: { 'data-id': a.id },
            })
          : ''}
      </div>
    </div>,
    { wide: true },
  );
}
function warnSubmit() {
  if (!state.attempt) return;
  const missing = state.attempt.answers.filter((x) => x === null).length;
  if (!missing || state.attempt.mode === 'training') return submit();
  state.warning = true;
  openModal(
    'Bạn chưa làm hết bài',
    <div className="warning">
      <span className="warning-icon">{icon('alert')}</span>
      <p>
        Bạn còn <b>{missing} câu</b> chưa trả lời.
      </p>
      <p>Các câu chưa trả lời sẽ được tính sai.</p>
      <div className="result-actions">
        {button('Quay lại làm bài', 'cancel-submit')}
        {button('Tiếp tục nộp', 'confirm-submit', { kind: 'primary' })}
      </div>
    </div>,
    { close: 'cancel-submit', type: 'warning' },
  );
}
async function submit() {
  return updateAttempt('/submit', 'POST', {});
}
function toggleBookmark() {
  const a = state.attempt;
  if (!a || a.ended || state.busy) return;
  const i = a.position;
  pendingMarks.set(i, !(pendingMarks.get(i) ?? a.marks.includes(i)));
  scheduleProgress(a, i);
}
let positionSave: Promise<boolean> | null = null;
function chooseAnswer(choice: number) {
  const a = state.attempt;
  if (!a || state.busy || a.ended) return;
  const index = a.position;
  if (a.mode === 'training' && (a.answers[index] !== null || pendingChoices.has(index))) return;
  pendingChoices.set(index, choice);
  scheduleProgress(a, a.position);
}
function canAdvance(target:number) {
 const review=state.page==='review'?state.review:null;
 const attempt=state.page==='attempt'?state.attempt:null;
 const owner=review??attempt;
 if(!owner) return true;
 for(let i=owner.position;i<target;i++){
  const q=review?review.items[i]:attempt!.questions[i];
  if(!q) break;
  const choice=review?review.results[i]?.choice:pendingChoices.get(i)??attempt!.answers[i];
  const issue=draftIssue(owner,q) || (choice==null?'Em hãy hoàn tất câu này trước khi tiếp tục.':'');
  if(issue){flash('Câu '+(i+1)+'. '+issue,true);return false;}
 }
 return true;
}
function moveToQuestion(index: number) {
  const a = state.attempt;
  if (
    !a ||
    state.busy ||
    a.ended ||
    !Number.isInteger(index) ||
    index < 0 ||
    index >= a.size ||
    a.position === index
  )
    return;
  if (!canAdvance(index)) return;
  const previous = a.position;
  a.position = index;
  scheduleProgress(a, previous);
}
function scheduleProgress(a: AttemptDataUnion, previous: number) {
  if (!positionSave) {
    positionSave = Promise.resolve()
      .then(() => saveLatestProgress(a, previous))
      .finally(() => {
        positionSave = null;
      });
  }
  renderAttempt();
}
async function saveLatestProgress(a: AttemptDataUnion, saved: number) {
  try {
    while (a === state.attempt && (saved !== a.position || pendingChoices.size || pendingMarks.size)) {
      const position = a.position;
      const index = pendingChoices.keys().next().value ?? pendingMarks.keys().next().value;
      const choice = index === undefined ? undefined : pendingChoices.get(index),
        mark = index === undefined ? undefined : pendingMarks.get(index);
      const r = await api<AttemptDataUnion | CompactProgress>('/attempts/' + a.id, 'PATCH', {
        position,
        index,
        choice,
        mark,
        started: a.started,
        version: a.version,
        compact: true,
      });
      if (index !== undefined && pendingChoices.get(index) === choice) pendingChoices.delete(index);
      if (index !== undefined && mark !== undefined && pendingMarks.get(index) === mark)
        pendingMarks.delete(index);
      if (r.ended || r.updated) {
        pendingMarks.clear();
        pendingChoices.clear();
        state.attempt = r;
        await renderAttempt();
        if (r.updated) flash('Danh sách câu hỏi đã thay đổi.');
        return false;
      }
      saved = r.position;
      const changed =
        JSON.stringify(r.answers) !== JSON.stringify(a.answers) ||
        JSON.stringify(r.marks) !== JSON.stringify(a.marks);
      Object.assign(a, { answers: r.answers, marks: r.marks });
      if (r.compact) {
        for (const { index, ...feedback } of r.feedback) Object.assign(a.questions[index], feedback);
      } else a.questions = r.questions;
      if (changed || index !== undefined) renderAttempt();
    }
    return true;
  } catch (error) {
    pendingMarks.clear();
    pendingChoices.clear();
    if (a === state.attempt) {
      if (errorStatus(error) === 404 || errorStatus(error) === 410) {
        state.attempt = null;
        state.warning = false;
        if (dialog.open) dialog.close();
        await loadHome(a.course);
      } else {
        a.position = saved;
        try {
          state.attempt = await api<AttemptDataUnion>('/attempts/' + a.id);
        } catch {
          /* Use the last acknowledged position while offline. */
        }
        await renderAttempt();
      }
    }
    flash('Không lưu được thay đổi của bài làm. ' + errorMessage(error), true);
    return false;
  }
}
window.addEventListener('beforeunload', (event) => {
  if (state.user && (positionSave || state.review?.saving?.size)) event.preventDefault();
});
async function updateAttempt(suffix: string, method: string, body: object) {
  const a = state.attempt;
  if (!a) return;
  try {
    const result = await api<AttemptDataUnion | CompactProgress>('/attempts/' + a.id + suffix, method, {
      ...body,
      version: a.version,
      started: a.started,
      compact: method === 'PATCH',
    });
    if (result.compact) {
      for (const { index, ...feedback } of result.feedback) Object.assign(a.questions[index], feedback);
      Object.assign(a, { position: result.position, answers: result.answers, marks: result.marks });
    } else state.attempt = result;
  } catch (error) {
    if (errorStatus(error) !== 404 && errorStatus(error) !== 410) throw error;
    state.attempt = null;
    state.warning = false;
    if (dialog.open) dialog.close();
    if (state.course) await loadHome(state.course.id);
    flash('Lượt làm này không còn khả dụng.');
    return;
  }
  if (state.attempt?.updated) {
    state.warning = false;
    if (dialog.open && dialog.dataset.type === 'warning') dialog.close();
    flash('Danh sách câu hỏi đã thay đổi. Bài làm đã được cập nhật.');
  }
  await renderAttempt();
}
let clockOffset = 0;
async function start(mode: string | undefined, lesson: number | null) {
  if (!state.course) return;
  const sizeInput = mode === 'mock' && document.querySelector<HTMLInputElement>('#mock-size');
  if (sizeInput && !sizeInput.reportValidity()) return;
  const result = await api<AttemptDataUnion>('/attempts', 'POST', {
    course: state.course.id,
    mode,
    lesson,
    size: sizeInput ? sizeInput.valueAsNumber : undefined,
  });
  state.attempt = result;
  rememberStudyLocation();
  clockOffset = result.serverTime - Date.now();
  await renderAttempt();
}
function tick() {
  const a = state.attempt;
  if (!a?.deadline) return;
  const remaining = Math.max(0, Math.ceil((a.deadline - Date.now() - clockOffset) / 1000));
  const timer = document.querySelector<HTMLElement>('#countdown');
  if (timer) timer.textContent = fmtTime(remaining);
  if (!remaining) perform(submit);
}
async function refreshActivity() {
  const users = state.adminData?.users;
  if (!users || state.adminTab !== 'users') return;
  const updates = new Map(
    (await api<Pick<AdminUser, 'id' | 'seen' | 'online'>[]>('/admin/activity')).map((u) => [u.id, u]),
  );
  if (users !== state.adminData?.users) return;
  for (const user of users) {
    const update = updates.get(user.id);
    if (update) Object.assign(user, update);
  }
  if (state.adminTab === 'users') render();
}
let resultRequest = 0,
  searchTimer: number;
async function loadResults(page = 0) {
  const request = ++resultRequest;
  const owner = state.resultOwner,
    lesson = state.resultLesson;
  const search = state.resultSearch;
  const list = await api<Results>(
    '/admin/results?' +
      new URLSearchParams({
        owner: String(owner),
        lesson,
        page: String(page),
        search,
        limit: String(state.resultLimit),
      }),
  );
  if (request !== resultRequest || state.resultSearch !== search || state.adminTab !== 'results') return;
  state.resultLessons = list.lessons;
  if (lesson && !list.lessons.some((a) => a.id + '-' + (a.lesson || 0) === lesson)) {
    state.resultLesson = '';
    return loadResults();
  }
  const field = document.activeElement instanceof HTMLInputElement ? document.activeElement : null;
  const selection =
    field?.id === 'result-search' ? ([field.selectionStart, field.selectionEnd] as const) : null;
  state.resultList = list;
  render();
  if (selection) {
    const input = document.querySelector<HTMLInputElement>('#result-search');
    input?.focus({ preventScroll: true });
    input?.setSelectionRange(...selection);
  }
}
function coursePreview(item?: AdminCourse) {
  const div = dialog.querySelector<HTMLElement>('#course-preview');
  if (!div) return;
  const size = Number(dialog.querySelector<HTMLInputElement>('[name=size]')?.value);
  if (!Number.isSafeInteger(size) || size < 1 || size > 200) {
    div.textContent = 'Nhập số câu từ 1 đến 200.';
    return;
  }
  const total = item?.total || 0;
  const extent = item?.extent || 0;
  const old = item ? Math.ceil(extent / item.size) : 0;
  const next = Math.ceil(extent / size);
  const remainder = extent % size;
  const detail =
    total === extent && total && remainder
      ? (next - 1 > 0 ? next - 1 + ' bài × ' + size + ' câu và ' : '') + '1 bài × ' + remainder + ' câu.'
      : '';
  div.textContent =
    total + ' câu đang mở · ' + (item && old !== next ? old + ' bài → ' : '') + next + ' bài. ' + detail;
}
function openBulkQuestions() {
  if (!state.adminData) return;
  const courses = renderList(
    state.adminData.courses.map((c) => <option value={c.id}>{courseLabel(c)}</option>),
  );
  const example =
    'Mục tiêu của quản lý tồn kho là gì?\nA. Cân bằng chi phí và mức phục vụ\nB. Luôn giữ tồn kho tối đa\nĐáp án: A\nGiải thích: Cần đáp ứng nhu cầu với chi phí hợp lý.';
  openModal(
    'Thêm hàng loạt câu hỏi',
    <form data-form="bulk-questions">
      <div className="form-stack modal-fields">
        <label>
          Môn học
          <select name="course" required>
            {courses}
          </select>
        </label>
        <label>
          Danh sách câu hỏi
          <textarea name="questions" rows={12} required placeholder={example ?? ''}></textarea>
        </label>
        <small>
          Mỗi câu theo mẫu trên, cách nhau một dòng trống. Có thể thêm dòng “Nguồn: …” sau phần giải thích.
          Câu mới được mở và xếp bài theo thứ tự nhập.
        </small>
        <p className="form-error" aria-live="polite"></p>
      </div>
      {editFooter()}
    </form>,
    { wide: true, type: 'edit' },
  );
}
function parseBulkQuestions(text: string) {
  return text
    .trim()
    .split(/\r?\n[ \t]*\r?\n(?:[ \t]*\r?\n)*/)
    .map((block, index) => {
      const [body, ...lines] = block.split(/\r?\n/).map((line) => line.trim());
      const options = [];
      while (lines.length) {
        const option = /^([A-Z])[.)]\s*(.+)$/i.exec(lines[0]);
        if (!option) break;
        if (option[1].toUpperCase() !== letter(options.length))
          throw Error('Câu ' + (index + 1) + ': ghi lựa chọn lần lượt A, B, C…');
        options.push(option[2]);
        lines.shift();
      }
      const answer = /^Đáp án\s*:\s*([A-Z])\s*$/iu.exec(lines.shift() || '');
      const explanation = /^Giải thích\s*:\s*(.+)$/iu.exec(lines.shift() || '');
      const sourceLine = lines.shift();
      const source = sourceLine && /^Nguồn\s*:\s*(.+)$/iu.exec(sourceLine);
      if (!answer || !explanation || lines.length || (sourceLine && !source))
        throw Error('Câu ' + (index + 1) + ': kiểm tra định dạng đáp án, giải thích và nguồn theo mẫu.');
      return {
        body,
        options,
        answer: answer[1].toUpperCase().charCodeAt(0) - 65,
        explanation: explanation[1],
        source: source?.[1] || '',
      };
    });
}
function isTable(tab: unknown): tab is Table {
  return typeof tab === 'string' && Object.hasOwn(tables, tab);
}
function editItem(id: number) {
  const tab = state.adminTab;
  if (!isTable(tab) || !state.adminData) return;
  const t = tables[tab];
  const item = state.adminData[tab].find((x) => x.id === id);
  let fields: ReactNode = '';
  if (tab === 'majors')
    fields = input('Tên ngành', 'name', state.adminData.majors.find((x) => x.id === id)?.name);
  else if (tab === 'courses') {
    const item = state.adminData.courses.find((x) => x.id === id);
    const sizeField = input('Số câu mỗi bài', 'size', item?.size || 20, 'number', {
      required: true,
      min: '1',
      max: '200',
      step: '1',
    });
    const testingField = input(
      'Thời gian Testing (giây/câu)',
      'testingSeconds',
      item?.testing_seconds ?? '',
      'number',
      { min: '1', max: '86400', step: '1', placeholder: '90 giây/câu' },
    );
    const mockField = input('Thời gian thi thử (phút)', 'mockMinutes', item?.mock_minutes ?? 60, 'number', {
      required: true,
      min: '1',
      max: '1440',
      step: '1',
    });
    const majors = state.adminData.majors;
    if (!majors.length) return flash('Hãy thêm ngành trước khi tạo môn học.', true);
    const majorField = (
      <label>
        Tên ngành
        <select name="major" defaultValue={item?.major} required>
          {renderList(majors.map((m) => <option value={m.id}>{m.name ?? ''}</option>))}
        </select>
      </label>
    );
    fields = (
      <>
        {majorField}
        {input('Tên môn học', 'name', item?.name)}
        <div className="course-fields">
          {sizeField}
          {testingField}
          {mockField}
        </div>
        <p className="feedback" id="course-preview"></p>
      </>
    );
  } else if (tab === 'questions') {
    const item = state.adminData.questions.find((x) => x.id === id);
    if (!state.adminData.courses.length) {
      flash('Hãy thêm môn học trước.', true);
      return;
    }
    fields = (
      <>
        <label>
          Môn học
          <select name="course" defaultValue={item?.course}>
            {renderList(state.adminData.courses.map((c) => <option value={c.id}>{courseLabel(c)}</option>))}
          </select>
        </label>
        <p className="muted small">
          {item ? 'Bài tự động: Bài ' + item.lesson : 'Hệ thống sẽ tự xếp bài sau khi lưu.'}
        </p>
        <label>
          Câu hỏi
          <textarea name="body" required maxLength={4000} rows={2} defaultValue={item?.body ?? ''} />
        </label>
        <fieldset>
          <legend>Câu trả lời</legend>
          <small>Chọn đáp án đúng</small>
          {item?.interaction?<StructuredAnswer key={item.id} q={item} selected={item.answer} editing/>:<div id="option-list">
            <QuestionOptions
              values={item?.options ?? ['', '', '', '']}
              correct={item?.answer}
              plus={icon('plus')}
              trash={icon('trash')}
            />
          </div>}
        </fieldset>
        <label>
          Diễn giải đáp án
          <textarea
            name="explanation"
            required
            maxLength={6000}
            rows={2}
            defaultValue={item?.explanation ?? ''}
          />
        </label>
      </>
    );
  } else {
    const item = state.adminData.users.find((x) => x.id === id);
    fields = (
      <>
        {input('Họ', 'last', item?.last)}
        {input('Tên', 'first', item?.first)}
        {input('Tài khoản', 'username', item?.username, 'text', {
          required: true,
          maxLength: 48,
          autoComplete: 'off',
        })}
        <label>
          Role
          <select name="role" defaultValue={item?.role}>
            <option value="user">User</option>
            <option value="admin">Admin</option>
          </select>
        </label>
        {passwordInput(item ? 'Mật khẩu mới' : 'Mật khẩu', 'password', !item)}
        {passwordInput('Nhập lại mật khẩu', 'confirm', !item)}
        <fieldset>
          <legend>Quyền truy cập môn học</legend>
          <div className="grant-list">
            {renderList(
              state.adminData.courses.map((c) => (
                <label className="check">
                  <input
                    type="checkbox"
                    name="grants"
                    defaultValue={c.id}
                    {...checked(item?.grants.includes(c.id))}
                  />{' '}
                  {courseLabel(c)}
                </label>
              )),
            ) || <p>Chưa có môn học.</p>}
          </div>
        </fieldset>
      </>
    );
  }
  openModal(
    (item ? 'Chỉnh sửa ' : 'Thêm ') + t.name,
    <form data-form="admin-item" data-tab={tab} data-id={item?.id || ''}>
      <div className="form-stack modal-fields">
        {fields}
        <p className="form-error" aria-live="polite"></p>
      </div>
      {editFooter()}
    </form>,
    { type: 'edit' },
  );
  if (tab === 'courses') coursePreview(state.adminData.courses.find((x) => x.id === id));

  if (tab === 'users') syncAccountPassword(dialog.querySelector('form')!);
}
function syncAccountPassword(form: HTMLFormElement) {
  const minimum = form.querySelector<HTMLSelectElement>('[name=role]')!.value === 'user' ? 1 : 8;
  form.querySelector<HTMLInputElement>('[name=password]')!.minLength = minimum;
  form.querySelector<HTMLInputElement>('[name=confirm]')!.minLength = minimum;
}
function promptDelete(id: number) {
  if (!state.adminData || !isTable(state.adminTab)) return;
  const row = state.adminData[state.adminTab].find((x) => x.id === id);
  if (!row) return;
  openModal(
    'Xác nhận xóa',
    <div className="warning">
      <p>
        {state.adminTab === 'majors' ? (
          <>
            Xóa ngành <b>{'name' in row ? row.name : ''}</b>?
          </>
        ) : state.adminTab === 'users' ? (
          <>
            Xóa vĩnh viễn tài khoản <b>{'username' in row ? row.username : ''}</b> cùng toàn bộ bài đang làm,
            lịch sử kết quả, câu sai, tin nhắn và quyền truy cập môn học? Thao tác này không thể hoàn tác.
          </>
        ) : state.adminTab === 'questions' ? (
          <>
            Xóa vĩnh viễn câu hỏi <b>{'body' in row ? row.body : ''}</b> khỏi ngân hàng câu hỏi?
          </>
        ) : (
          <>
            Xóa vĩnh viễn môn <b>{'name' in row ? row.name : ''}</b> cùng toàn bộ câu hỏi, bài đang làm, lịch
            sử kết quả, câu sai và quyền truy cập môn này của mọi tài khoản? Thao tác này không thể hoàn tác.
          </>
        )}
      </p>
      <div className="result-actions">
        {button('Đóng', 'close-modal')}
        {button('Xóa', 'delete-confirm', { kind: 'danger', attrs: { 'data-id': id } })}
      </div>
    </div>,
  );
}
let audio: AudioContext,
  musicInterval: number,
  chordIndex = 0;
function playChord() {
  const progression = [
    [48, 55, 60, 64, 67],
    [45, 52, 57, 60, 64],
    [41, 48, 53, 57, 60],
    [43, 50, 55, 59, 62],
  ];
  progression[chordIndex++ % progression.length].forEach((n, i) => {
    const time = audio.currentTime + i * 0.45;
    const note = audio.createOscillator();
    const gain = audio.createGain();
    note.type = i % 2 ? 'sine' : 'triangle';
    note.frequency.value = 440 * 2 ** ((n - 69) / 12);
    gain.gain.setValueAtTime(0, time);
    gain.gain.linearRampToValueAtTime(0.025, time + 0.25);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 3.7);
    note.connect(gain).connect(audio.destination);
    note.start(time);
    note.stop(time + 3.8);
  });
}
async function toggleSound() {
  if (state.sound) {
    clearInterval(musicInterval);
    await audio.suspend();
  } else {
    audio ||= new AudioContext();
    await audio.resume();
    playChord();
    musicInterval = setInterval(playChord, 4200);
  }
  state.sound = !state.sound;
  refreshMedia();
}
function refreshMedia() {
  setBackground();
  render();
}
const activityTab=Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('');
let activityQueue=Promise.resolve();
function reportAttempt(attempt:number|null){
 activityQueue=activityQueue.then(async()=>{await api('/session/activity','POST',{tab:activityTab,attempt});}).catch(()=>{});
}
function Learning() {
 const viewing=state.user?.role==='user' && state.page==='attempt' ? state.attempt?.id : null;
 useEffect(()=>{
  if(!viewing)return;
  const report=()=>reportAttempt(document.hidden?null:viewing);
  report();const timer=setInterval(()=>{if(!document.hidden)report();},15000);
  document.addEventListener('visibilitychange',report);
  return ()=>{clearInterval(timer);document.removeEventListener('visibilitychange',report);reportAttempt(null);};
 },[viewing]);
  if (!state.user) return <Login />;
  if (state.admin)
    return (
      <Layout>
        {state.adminTab === 'online' ? <OnlineStudents api={api} courses={state.adminData?.courses ?? []}/> : state.adminTab === 'submissions' && state.adminData ? <SubmissionManager api={api} courses={state.adminData.courses} /> : state.adminTab === 'giftcodes' && state.adminData ? (
          <GiftCodes
            gifts={state.adminData.giftcodes}
            api={api}
            icons={icons}
            flash={flash}
            refresh={loadAdmin}
          />
        ) : (
          state.adminData && (state.adminTab === 'appearance' || state.adminTab === 'packs') ?
          <ThemeAdminSection
            section={state.adminTab}
            // Bật/tắt Training, Testing, Thi thử, Ôn câu sai theo môn: máy chủ kiểm tra theo cấu hình này (studio.requireFeature)
            legacy={<CourseStudio majors={state.adminData.majors} courses={state.adminData.courses} api={api} flash={flash} managePacks={false} />}
          /> : <AdminView />
        )}
      </Layout>
    );
  const views = {
    home: Home,
    history: History,
    readback: Readback,
    reviewOverview: ReviewOverview,
    review: Review,
    attempt: Attempt,
  };
  const Page = views[state.page];
  return (
    <Layout>
      <Page onAnswer={state.page==="review"?chooseReviewAnswer:chooseAnswer}/>
    </Layout>
  );
}
function render() {
  setBackground();
  flushSync(() => appRoot.render(<Learning />));
}
function rememberStudyLocation() {
  const a = state.attempt;
  history.replaceState(
    { study: { user: state.user?.id, course: state.course?.id, attempt: a?.id, started: a?.started } },
    '',
  );
}
async function loadHome(id: number) {
  try {
    state.home = await api<HomeData>('/courses/' + id);
    state.course = state.home.course;
    if(state.home.ui?.sidebar === false) state.collapsed=true;
  } catch (error) {
    if (errorStatus(error) !== 404) throw error;
    state.courses = await api<Course[]>('/courses');
    state.course = null;
    state.home = null;
  }
  state.attempt = null;
  state.page = 'home';
  rememberStudyLocation();
  render();
}
async function loadAdmin() {
  state.adminData = await api<AdminData>('/admin/data');
  state.tablePage = 0;
  render();
}
async function loadHistory(lesson: number, mode?: string) {
  state.lesson = mode === 'mock' ? null : lesson;
  state.history = await openRead<HistoryItem[]>(historyPath(lesson, mode));
  state.historyPage = 0;
  state.historyLimit = 10;
  state.historySearch = '';
  state.selected = state.history[0];
  state.page = 'history';
  render();
}
async function openReview(filter: string) {
  if (!state.course) return;
  const items = await openRead<Question[]>('/courses/' + state.course.id + '/review' + filter);
  if (dialog.open) dialog.close();
  state.review = { items, filter, position: 0, results: [], marks: new Set(), saving: new Set() };
  state.page = 'review';
  render();
}
async function boot() {
  const study = location.pathname === '/study' || location.pathname === '/study/';
  const saved = study ? history.state?.study : null;
  const params = new URLSearchParams({ study: '1', notesMonth: monthKey(state.month) });
  if (saved?.course && saved.user) {
    params.set('course', saved.course);
    params.set('owner', saved.user);
  }
  const data = await api<Session>('/session' + (study ? '?' + params : ''));
  state.notes = data.notes || {};
  state.user = data.user;
  if (!data.user) {
    state.admin = false;
    return render();
  }
  state.presence = data.presence;
  if (location.pathname === '/' || location.pathname === '/index.html') {
    location.replace(state.user?.role === 'admin' ? '/admin' : '/study');
    return;
  }
  if (state.admin && state.user?.role === 'admin') {
    // Mở thẳng một mục qua /admin?tab=... (vd. nút Cấu hình giao diện ở trang học viên)
    const tab = new URLSearchParams(location.search).get('tab');
    if (tab && (isTable(tab) || ['home', 'online', 'submissions', 'giftcodes', 'results', 'profile', 'appearance', 'packs'].includes(tab))) state.adminTab = tab as typeof state.adminTab;
    await loadAdmin();
    if (state.adminTab === 'users') await refreshActivity();
    if (state.adminTab === 'results') await loadResults();
    return;
  }
  state.admin = false;
  if (data.courses) {
    state.courses = data.courses;
    state.home = data.home ?? null;
    state.course = data.home?.course || null;
    if(data.home?.ui?.sidebar === false) state.collapsed=true;
    if (saved?.user === state.user?.id && saved.course === state.course?.id && saved.attempt) {
      try {
        const a = await api<AttemptDataUnion>('/attempts/' + saved.attempt);
        if (a.course === saved.course && a.started === saved.started && !a.ended) {
          state.attempt = a;
          clockOffset = a.serverTime - Date.now();
          return renderAttempt();
        }
      } catch (error) {
        if (errorStatus(error) !== 404 && errorStatus(error) !== 410) throw error;
      }
    }
    rememberStudyLocation();
    return render();
  }
  state.courses = await api<Course[]>('/courses');
  if (state.courses.length) return loadHome(state.courses[0].id);
  render();
}
async function handleAction(action: string | undefined, element: HTMLElement) {
  const id = Number(element.dataset.id);
  const index = Number(element.dataset.index);
  const lesson = Number(element.dataset.lesson);
  switch (action) {
    case 'install-learning':
      return installLearning();
    case 'eye': {
      const field = element.parentElement?.querySelector('input');
      if (!field) return;
      field.type = field.type === 'password' ? 'text' : 'password';
      element.setAttribute('aria-label', field.type === 'password' ? 'Hiện mật khẩu' : 'Ẩn mật khẩu');
      break;
    }
    case 'sound':
      return toggleSound();
    case 'logout':
      await api('/logout', 'POST', {});
      location.replace('/');
      break;
    case 'personal-profile': {
      const u = state.user;
      if (!u) return;
      const fields = (
        <>
          {input('Họ', 'last', u.last, 'text', { required: true, maxLength: 70 })}
          {input('Tên', 'first', u.first, 'text', { required: true, maxLength: 70 })}
          {input('Tên tài khoản', 'username', u.username, 'text', {
            required: true,
            maxLength: 48,
            autoComplete: 'username',
          })}
        </>
      );
      openModal(
        'Thông tin cá nhân',
        <form data-form="personal-profile">
          <div className="form-stack modal-fields">
            {fields}
            <label className="check">
              <input type="checkbox" id="profile-change" name="change" /> Đổi mật khẩu
            </label>
            <fieldset id="profile-password" disabled>
              {passwordInput('Mật khẩu mới', 'password', true)}
              {passwordInput('Nhập lại mật khẩu', 'confirm', true)}
            </fieldset>
            <p className="form-error" aria-live="polite"></p>
          </div>
          {editFooter()}
        </form>,
      );
      break;
    }
    case 'sidebar':
      state.collapsed = !state.collapsed;
      render();
      break;
    case 'toggle-major': {
      const open = state.foldedMajors.has(id);
      if (open) state.foldedMajors.delete(id);
      else state.foldedMajors.add(id);
      render();
      break;
    }
    case 'menu':
      state.menuOpen = !state.menuOpen;
      render();
      break;
    case 'month': {
      const next = new Date(
        state.month.getFullYear(),
        state.month.getMonth() + Number(element.dataset.delta),
        1,
      );
      state.notes = await api<Record<string, string>>('/calendar-notes?month=' + monthKey(next));
      state.month = next;
      render();
      break;
    }
    case 'day-note':
      return openDayNote(element.dataset.day!);
    case 'course':
      if (matchMedia('(max-width: 1050px)').matches) state.collapsed = true;
      return loadHome(id);
    case 'home':
      return state.course ? loadHome(state.course.id) : undefined;
    case 'admin-tab':
      const tab = element.dataset.tab;
      if (!isTable(tab) && tab !== 'online' && tab !== 'submissions' && tab !== 'giftcodes' && tab !== 'results' && tab !== 'profile' && tab !== 'appearance' && tab !== 'packs' && tab !== 'home') return;
      state.adminTab = tab;
      state.search = '';
      state.tablePage = 0;
      if (matchMedia('(max-width:1050px)').matches) state.collapsed = true;
      render();
      if (state.adminTab === 'users') await refreshActivity();
      if (state.adminTab === 'results') await loadResults();
      break;
    case 'result-page':
      return loadResults((state.resultList?.page ?? 0) + Number(element.dataset.delta));
    case 'results-clear': {
      const owner = state.adminData?.users.find((u) => u.id === state.resultOwner);
      if (!owner) break;
      openModal(
        'Xóa tất cả lịch sử kết quả?',
        <div className="warning">
          <p>
            Xóa vĩnh viễn tất cả lượt đã nộp, lượt đang làm và toàn bộ câu sai cần ôn của{' '}
            <b>{owner.last + ' ' + owner.first + ' (' + owner.username + ')'}</b>, ở tất cả các môn? Thống kê
            và tiến độ làm bài sẽ được đặt lại.
          </p>
          <div className="result-actions">
            {button('Hủy', 'close-modal')}
            {button('Xóa tất cả', 'results-clear-confirm', {
              kind: 'danger',
              attrs: { 'data-id': owner.id },
            })}
          </div>
        </div>,
      );
      break;
    }
    case 'results-clear-confirm': {
      const { deleted, mistakes } = await api<{ deleted: number; mistakes: number }>(
        '/admin/users/' + id + '/results',
        'DELETE',
        {},
      );
      dialog.close();
      await loadResults();
      flash('Đã xóa ' + deleted + ' lượt làm bài và ' + mistakes + ' mục ôn sai.');
      break;
    }
    case 'result-delete': {
      const a = state.resultList?.rows.find((row) => row.id === id);
      if (!a) return;
      openModal(
        'Xóa lượt làm bài?',
        <div className="warning">
          <p>
            Xóa kết quả {resultModes[a.mode]} môn <b>{resultLessonName(a) ?? ''}</b> của{' '}
            <b>{a.username ?? ''}</b> lúc {fmtDate(a.ended)}? Lượt này sẽ bị xóa khỏi lịch sử và thống kê. Các
            câu sai chỉ thuộc lượt này cũng được gỡ khỏi danh sách ôn.
          </p>
          <div className="result-actions">
            {button('Hủy', 'close-modal')}
            {button('Xóa lượt làm', 'result-confirm', { kind: 'danger', attrs: { 'data-id': id } })}
          </div>
        </div>,
      );
      break;
    }
    case 'result-confirm': {
      const a = state.resultList?.rows.find((row) => row.id === id);
      if (!a) return;
      await api('/admin/users/' + a.user + '/results/' + id, 'DELETE', { ended: a.ended });
      dialog.close();
      await loadResults(state.resultList?.page ?? 0);
      flash('Đã xóa lượt làm bài.');
      break;
    }
    case 'table-page':
      state.tablePage += Number(element.dataset.delta);
      render();
      break;
    case 'studio-add-major':
      state.adminTab='majors'; render(); editItem(0); break;
    case 'studio-add-course':
      state.adminTab='courses'; render(); editItem(0); break;
    case 'add-item':
    case 'edit-item':
      editItem(id);
      break;
    case 'bulk-add':
      return openBulkQuestions();
    case 'toggle-status': {
      const table = state.adminTab;
      if (!state.adminData || !isTable(table) || table === 'majors') return;
      const row = state.adminData[table].find((item) => item.id === id);
      if (!row) return;
      const status = await api<{ active: number }>('/admin/' + table + '/' + id, 'PATCH', {
        active: !row.active,
      });
      row.active = status.active;
      const tableData = document.querySelector<HTMLElement>('#table-data');
      render();
      tableData
        ?.querySelector<HTMLButtonElement>('[data-action=toggle-status][data-id="' + id + '"]')
        ?.focus({ preventScroll: true });
      flash(row.active ? 'Đã mở mục.' : 'Đã khóa mục.');
      break;
    }
    case 'delete-item':
      promptDelete(id);
      break;
    case 'delete-confirm': {
      const tab = state.adminTab;
      await api('/admin/' + tab + '/' + id, 'DELETE', {});
      if (tab === 'users') {
        if (state.resultOwner === id) state.resultOwner = 0;
        state.resultList = null;
      }
      if (tab === 'courses') {
        if (state.resultLesson.startsWith(id + '-')) state.resultLesson = '';
        state.resultLessons = state.resultLessons.filter((lesson) => lesson.id !== id);
        state.resultList = null;
      }
      dialog.close();
      await loadAdmin();
      flash(
        tab === 'majors'
          ? 'Đã xóa ngành.'
          : tab === 'users'
            ? 'Đã xóa tài khoản và dữ liệu liên quan.'
            : tab === 'questions'
              ? 'Đã xóa câu hỏi.'
              : 'Đã xóa môn học và dữ liệu liên quan.',
      );
      break;
    }
    case 'start':
      return start(element.dataset.mode, Number.isFinite(lesson) ? lesson : null);
    case 'submit':
      if(state.attempt && !canAdvance(state.attempt.position+1)) return;
      return warnSubmit();
    case 'cancel-submit':
      state.warning = false;
      dialog.close();
      return renderAttempt();
    case 'confirm-submit':
      return submit();
    case 'close-attempt':
      state.attempt = null;
      state.warning = false;
      if (dialog.open) dialog.close();
      return state.course ? loadHome(state.course.id) : undefined;
    case 'close-modal':
      dialog.close();
      break;
    case 'history':
      return loadHistory(lesson, element.dataset.mode);
    case 'history-page':
      state.historyPage = index;
      render();
      break;
    case 'history-item': {
      state.selected = state.history.find((x) => x.id === id) ?? null;
      render();
      document
        .querySelector<HTMLButtonElement>('[data-action="history-item"][aria-current="true"]')
        ?.focus({ preventScroll: true });
      break;
    }
    case 'read-attempt': {
      const a = await openRead<AttemptDataUnion>('/attempts/' + id);
      if (!a.ended || a.started !== state.selected?.started || a.id !== state.selected.id)
        throw Error('Lượt làm này không còn trong lịch sử.');
      state.readBookmarks = element.dataset.bookmarks === 'true';
      state.readIndices = a.questions
        .map((_, i) => i)
        .filter((i) => !state.readBookmarks || a.marks.includes(i));
      if (!state.readIndices.length) return flash('Lượt này không có câu đã đánh dấu.');
      state.readback = a;
      state.readIndex = state.readIndices[0];
      state.page = 'readback';
      render();
      window.scrollTo(0, 0);
      break;
    }
    case 'read-step': {
      if (!state.readIndices.includes(index)) break;
      state.readIndex = index;
      render();
      break;
    }
    case 'back-history':
      state.page = 'history';
      render();
      break;
    case 'review-overview':
      state.page = 'reviewOverview';
      render();
      break;
    case 'review-lesson':
      return openReview(lesson ? '?lesson=' + lesson : '');
    case 'review-attempt':
      return openReview('?attempt=' + id);
    case 'review-position':
      if (!state.review) return;
      if(!canAdvance(index)) return;
      state.review.position = index;
      render();
      break;
    case 'review-mark': {
      const r = state.review;
      if (!r) return;
      const id = r.items[r.position].id;
      if (r.marks.has(id)) r.marks.delete(id);
      else r.marks.add(id);
      render();
      break;
    }
    case 'review-finish':
      if (!state.review) return;
      state.review.position = state.review.items.length;
      render();
      break;
    case 'review-prev':
      if (!state.review) return;
      state.review.position--;
      render();
      break;
    case 'review-next':
      if (!state.review) return;
      if(!canAdvance(state.review.position+1)) return;
      state.review.position++;
      render();
      break;
    case 'chat':
      return openChat();
    case 'edit-notice':
    case 'delete-notice': {
      const remove=element.dataset.action==='delete-notice';
      return openModal(remove?'Xóa thông báo đã gửi':'Sửa thông báo đã gửi',
        <form data-form="change-notice" data-id={id} data-remove={remove} data-sent={element.dataset.sent} data-previous={element.dataset.body}>
          <div className="notice-fields">
            {remove ? <><p>Thông báo sẽ bị xóa khỏi lịch sử và danh sách thông báo của người nhận.</p>
              <blockquote className="notice-excerpt">{element.dataset.body}</blockquote></> :
              <label>Nội dung thông báo<textarea name="body" rows={4} maxLength={2000} required defaultValue={element.dataset.body} /></label>}
            <small>{element.dataset.count} người nhận ban đầu</small>
            <p className="form-error" role="alert" />
          </div><footer className="notice-footer">{button('Hủy','close-modal')}
            <button className={'button '+(remove?'danger':'primary')} type="submit">{remove?'Xóa thông báo':'Lưu thay đổi'}</button>
          </footer>
        </form>,{type:'notice'});
    }
    case 'compose-notice':
    case 'compose-group-notice': {
      const catalog = state.adminData ?? await api<AdminData>('/admin/data');
      return openModal(<><span className="notice-heading-icon"><BellIcon /></span>{id ? 'Gửi thông báo cho ' + element.dataset.name : 'Gửi thông báo'}</>,
        <NoticeComposer catalog={catalog} userId={id || undefined} />, {type:'notice'});
    }
    case 'chat-thread':
      return openChat({ id, name: element.dataset.name ?? '' });
    case 'chat-permission': {
      await api('/admin/chats/' + id, 'PATCH', { chatAllowed: element.dataset.allowed !== 'true' });
      return refreshChat();
    }
    case 'delete-chat': {
      if (
        !window.confirm(
          'Xóa toàn bộ đoạn chat với ' + element.dataset.name + '? Tin nhắn sẽ bị xóa ở cả hai phía.',
        )
      )
        return;
      await api('/admin/chats/' + id, 'DELETE', {});
      await openChat();
      flash('Đã xóa đoạn chat.');
      break;
    }
    case 'chat-emoji': {
      const list = dialog.querySelector<HTMLElement>('#chat-emoji-list');
      if (!list) return;
      list.hidden = !list.hidden;
      element.setAttribute('aria-expanded', String(!list.hidden));
      break;
    }
    case 'insert-emoji': {
      const input = dialog.querySelector<HTMLTextAreaElement>('#chat-message'),
        emoji = element.dataset.emoji;
      if (!input || !emoji) return;
      if (input.value.length - input.selectionEnd + input.selectionStart + emoji.length <= input.maxLength)
        input.setRangeText(emoji, input.selectionStart, input.selectionEnd, 'end');
      dialog.querySelector<HTMLElement>('#chat-emoji-list')!.hidden = true;
      dialog
        .querySelector<HTMLButtonElement>('[data-action="chat-emoji"]')
        ?.setAttribute('aria-expanded', 'false');
      input.focus();
      break;
    }
  }
}
function historyPath(lesson: number | string | undefined, mode?: string) {
  if (!state.course) throw Error('Chưa chọn môn học.');
  return '/courses/' + state.course.id + '/history?' + (mode === 'mock' ? 'mode=mock' : 'lesson=' + lesson);
}
let preparedRead: { path: string; time: number; request: Promise<unknown> } | null;
function prepareRead(event: SyntheticEvent) {
  if (!(event.target instanceof HTMLElement || event.target instanceof SVGElement)) return;
  const el = event.target.closest<HTMLButtonElement>('[data-action]');
  if (!el || el.disabled || !state.course || state.busy) return;
  const { action, lesson, mode, id } = el.dataset;
  let path;
  if (action === 'history') path = historyPath(lesson, mode);
  else if (action === 'read-attempt') path = '/attempts/' + id;
  else if (action === 'review-lesson' || action === 'review-attempt')
    path =
      '/courses/' +
      state.course.id +
      '/review' +
      (action === 'review-attempt' ? '?attempt=' + id : Number(lesson) ? '?lesson=' + lesson : '');
  if (!path || (preparedRead?.path === path && performance.now() - preparedRead.time < 2000)) return;
  const entry = { path, time: performance.now(), request: api(path) };
  preparedRead = entry;
  entry.request.catch(() => {
    if (preparedRead === entry) preparedRead = null;
  });
}
async function openRead<T>(path: string): Promise<T> {
  const entry = preparedRead;
  preparedRead = null;
  return entry?.path === path && performance.now() - entry.time < 2000
    ? ((await entry.request) as T)
    : api<T>(path);
}

function handleClick(event: ReactMouseEvent) {
  if (!(event.target instanceof Element)) return;
  const el = event.target.closest<HTMLElement>('[data-action]');
  if (!el || el.matches(':disabled')) return;
  if (!el.dataset.action) return;
  if (el.dataset.action === 'review-choice') {
    chooseReviewAnswer(Number(el.dataset.index));
    return;
  }
  if (state.page === 'review' && state.review?.saving.size && !el.dataset.action.startsWith('review-')) {
    flash('Đang lưu câu trả lời…');
    return;
  }
  if (el.dataset.action === 'position') {
    moveToQuestion(Number(el.dataset.index));
    return;
  }
  if (el.dataset.action === 'bookmark') {
    toggleBookmark();
    return;
  }
  if (el.dataset.action === 'choose') {
    chooseAnswer(Number(el.dataset.index));
    return;
  }
  if (['start', 'history', 'review-attempt', 'review-lesson', 'read-attempt'].includes(el.dataset.action)) {
    el.setAttribute('aria-busy', 'true');
    perform(() => handleAction(el.dataset.action, el)).finally(() => el.removeAttribute('aria-busy'));
  } else perform(() => handleAction(el.dataset.action, el));
}
document.addEventListener('keydown', (event) => {
  if (!(event.target instanceof HTMLElement)) return;
  if (
    !dialog.open &&
    state.page === 'readback' &&
    !event.altKey &&
    !event.ctrlKey &&
    !event.metaKey &&
    !event.shiftKey &&
    !event.target.closest?.('input,textarea,select,[contenteditable=true]') &&
    ['ArrowLeft', 'ArrowRight'].includes(event.key)
  ) {
    event.preventDefault();
    const offset = state.readIndices.indexOf(state.readIndex) + (event.key === 'ArrowRight' ? 1 : -1);
    const index = state.readIndices[offset];
    if (index !== undefined)
      app
        .querySelector<HTMLButtonElement>('.number-key[data-action="read-step"][data-index="' + index + '"]')
        ?.click();
    return;
  }
  if (
    !dialog.open &&
    event.target.matches?.('tr[data-action="history-item"]') &&
    ['Enter', ' '].includes(event.key)
  ) {
    event.preventDefault();
    event.target.click();
    return;
  }
  if (
    !dialog.open &&
    state.admin &&
    ['questions', 'courses', 'majors'].includes(state.adminTab) &&
    ['ArrowRight', 'ArrowLeft'].includes(event.key)
  ) {
    if (
      event.defaultPrevented ||
      event.isComposing ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey
    )
      return;
    if (event.target.isContentEditable || event.target.closest?.('input,textarea,select,.structured-answer button')) return;
    const delta = event.key === 'ArrowRight' ? 1 : -1;
    const control = document.querySelector<HTMLButtonElement>(
      `#table-data [data-action="table-page"][data-delta="${delta}"]`,
    );
    if (control) {
      event.preventDefault();
      if (!event.repeat && !control.disabled) control.click();
    }
    return;
  }
  if (
    event.target instanceof HTMLTextAreaElement &&
    event.target.id === 'chat-message' &&
    event.key === 'Enter' &&
    !event.shiftKey &&
    !event.ctrlKey &&
    !event.altKey &&
    !event.metaKey &&
    !event.isComposing &&
    event.keyCode !== 229
  ) {
    event.preventDefault();
    if (!event.repeat && event.target.value.trim()) event.target.form?.requestSubmit();
    return;
  }
  const attemptPage = state.page === 'attempt' && state.attempt;
  if (dialog.open || state.admin || (!attemptPage && state.page !== 'review')) return;
  if (
    event.defaultPrevented ||
    event.isComposing ||
    event.altKey ||
    event.ctrlKey ||
    event.metaKey ||
    event.shiftKey
  )
    return;
  const answerControl=event.target.closest('.exercise .structured-answer');
  if (event.target.isContentEditable || (!answerControl && event.target.closest('input,textarea,select'))) return;
  if (
    attemptPage &&
    state.attempt?.mode !== 'mock' &&
    event.key === 'Enter' &&
    !event.target.closest?.('.sidebar,.topbar,.chat-control,.structured-answer,.choice')
  ) {
    event.preventDefault();
    if (!event.repeat)
      app.querySelector<HTMLButtonElement>('#main-content [data-action="submit"]:enabled')?.click();
    return;
  }
  if (!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(event.key)) return;
  const step = ['ArrowRight','ArrowDown'].includes(event.key) ? 1 : -1;
  const scope = app;
  let selector;
  if (state.page === 'review') {
    const r = state.review;
    if (!r || r.position + step < 0 || r.position + step >= r.items.length || !r.items[r.position]) return;
    selector = step > 0 ? '[data-action="review-next"]' : '[data-action="review-prev"]';
  } else {
    if (!state.attempt) return;
    selector = `[data-action="position"][data-index="${state.attempt.position + step}"]`;
  }
  const control = scope.querySelector<HTMLButtonElement>('.exercise-footer ' + selector);
  event.preventDefault();
  if (!event.repeat && control && !control.disabled) control.click();
});
dialog.addEventListener('cancel', (event) => {
  if (dialog.dataset.type !== 'warning') return;
  event.preventDefault();
  perform(() => handleAction('cancel-submit', dialog));
});
function handleInput(event: SyntheticEvent) {
  if (!(event.target instanceof HTMLInputElement)) return;
  if (event.target.id === 'history-search') {
    state.historySearch = event.target.value;
    state.historyPage = 0;
    render();
  }
  if (event.target.id === 'result-search') {
    state.resultSearch = event.target.value;
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      if (state.adminTab === 'results') loadResults().catch((error) => flash(errorMessage(error), true));
    }, 200);
  }
  if (event.target.id === 'table-search') {
    state.search = event.target.value;
    state.tablePage = 0;
    render();
  }
  if (event.target.name === 'size' && dialog.open) {
    const id = Number(event.target.form?.dataset.id);
    coursePreview(state.adminData?.courses.find((c) => c.id === id));
  }
}
function handleChange(event: SyntheticEvent) {
  if (!(event.target instanceof HTMLSelectElement || event.target instanceof HTMLInputElement)) return;
  if(event.target.id==='question-major' || event.target.id==='question-course'){
    if(event.target.id==='question-major'){state.questionMajor=Number(event.target.value);state.questionCourse=0;}
    else state.questionCourse=Number(event.target.value);
    state.tablePage=0;render();return;
  }
  if (event.target.name === 'role' && event.target.form?.dataset.tab === 'users') {
    syncAccountPassword(event.target.form);
  }
  if (['result-owner', 'result-lesson', 'result-limit'].includes(event.target.id)) {
    if (event.target.id === 'result-owner') state.resultOwner = Number(event.target.value);
    else if (event.target.id === 'result-limit') state.resultLimit = Number(event.target.value);
    else state.resultLesson = event.target.value;
    state.resultList = null;
    render();
    loadResults().catch((error) => flash(errorMessage(error), true));
  }
  if (event.target.id === 'history-limit') {
    state.historyLimit = Number(event.target.value);
    state.historyPage = 0;
    render();
  }
  if (event.target.id === 'table-limit') {
    state.limit = Number(event.target.value);
    state.tablePage = 0;
    render();
  }
  if (event.target instanceof HTMLInputElement && event.target.id === 'profile-change')
    document.querySelector<HTMLFieldSetElement>('#profile-password')!.disabled = !event.target.checked;
}
function handleSubmit(event: FormEvent) {
  if (!(event.target instanceof HTMLFormElement)) return;
  const form = event.target;
  if (!form.dataset.form) return;
  event.preventDefault();
  perform(async () => {
    const info = new FormData(form);
    const data: Record<string, string> = Object.fromEntries(
      Array.from(info, ([key, value]) => [key, String(value)] as const),
    );
    const errorNode = form.querySelector<HTMLElement>('.form-error');
    if (!errorNode) return;
    errorNode.textContent = '';
    try {
      if (form.dataset.form === 'day-note') {
        const day = form.dataset.day!,
          previous = state.notes[day] || '';
        const { body } = await api<{ body: string }>('/calendar-notes/' + day, 'PUT', {
          body:
            ((event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null)?.value === 'delete'
              ? ''
              : data.body,
          previous,
        });
        if (body) state.notes[day] = body;
        else delete state.notes[day];
        dialog.close();
        render();
        flash(body ? 'Đã lưu ghi chú.' : 'Đã xóa ghi chú.');
        return;
      }
      if (form.dataset.form === 'change-notice') {
        const remove=form.dataset.remove==='true';
        await api('/admin/notices/'+form.dataset.id,remove?'DELETE':'PATCH',{
          previous:form.dataset.previous,sent:Number(form.dataset.sent),body:data.body
        });
        dialog.close();
        flash(remove?'Đã xóa thông báo.':'Đã cập nhật thông báo.');
        return;
      }
      if (form.dataset.form === 'notice') {
        const {delivered} = await api<{delivered:number}>('/admin/notices', 'POST', {
          scope:data.scope, recipient:data.recipient ? Number(data.recipient) : undefined, body:data.body
        });
        dialog.close();
        flash('Đã gửi thông báo cho ' + delivered + ' người dùng.');
        return;
      }
      if (form.dataset.form === 'chat') {
        const log = dialog.querySelector<HTMLElement>('.chat-log');
        if (!log?.dataset.path) return;
        const draft = form.querySelector<HTMLTextAreaElement>('[name=body]')!.value;
        await api(log.dataset.path!, 'POST', { body: draft });
        const input = form.querySelector<HTMLTextAreaElement>('[name=body]')!;
        if (input.value === draft) {
          input.defaultValue = '';
          form.reset();
        }
        await refreshChat();
        log.scrollTop = log.scrollHeight;
        return;
      }
      if (form.dataset.form === 'login') {
        const user = await api<User>('/login', 'POST', { ...data, remember: info.has('remember') });
        return location.replace(user.role === 'admin' ? '/admin' : '/study');
      }
      if (form.dataset.form === 'bulk-questions') {
        const questions = parseBulkQuestions(data.questions);
        const batch = { course: Number(data.course), questions };
        if (new TextEncoder().encode(JSON.stringify(batch)).length > 100000)
          throw Error('Danh sách vượt 100 KB. Hãy chia thành các nhóm nhỏ hơn.');
        const { added } = await api<{ added: number }>('/admin/questions/bulk', 'POST', batch);
        dialog.close();
        await loadAdmin();
        flash('Đã thêm ' + added + ' câu hỏi.');
        return;
      }
      if (['profile', 'personal-profile'].includes(form.dataset.form ?? '')) {
        state.user = await api<User>('/profile', 'POST', { ...data, change: info.has('change') });
        if (dialog.open) dialog.close();
        render();
        flash('Đã lưu thông tin cá nhân.');
        return;
      }
      const tab = form.dataset.tab,
        id = form.dataset.id;
      if (tab === 'courses')
        Object.assign(data, {
          major: Number(data.major),
          size: Number(data.size),
          mockMinutes: Number(data.mockMinutes),
          testingSeconds: data.testingSeconds ? Number(data.testingSeconds) : null,
        });
      if (tab === 'questions') {
        if (!info.has('correct')) throw new Error('Chọn một đáp án đúng.');
        Object.assign(data, {
          course: Number(data.course),
          options: info.getAll('option'),
          answer: Number(data.correct),
        });
      }
      if (tab === 'users') Object.assign(data, { grants: info.getAll('grants').map(Number) });
      await api('/admin/' + tab + (id ? '/' + id : ''), id ? 'PUT' : 'POST', data);
      dialog.close();
      await loadAdmin();
      flash('Đã lưu thay đổi.');
    } catch (error) {
      errorNode.textContent = errorMessage(error);
    }
  });
}
let checkingSession = false;
async function checkActiveSession() {
  if (!state.user || document.hidden || checkingSession) return;
  checkingSession = true;
  try {
    await api('/session/active');
  } catch {
    /* Retry on the next check or when the tab becomes visible. */
  } finally {
    checkingSession = false;
  }
}
setInterval(checkActiveSession, 5000);
document.addEventListener('visibilitychange', checkActiveSession);
window.addEventListener('pageshow', checkActiveSession);
setInterval(tick, 1000);
setInterval(async () => {
  if (!state.user || document.hidden) return;
  try {
    const fresh = await api<Session>('/session');
    if (!fresh.user) return location.replace('/');
    state.presence = fresh.presence;
    for (const key of ['online', 'offline'] as const)
      document
        .querySelectorAll('[data-presence=' + key + ']')
        .forEach((el) => (el.textContent = String(fresh.presence[key])));
    if (state.admin) await refreshActivity();
  } catch {
    /* The next heartbeat retries. */
  }
}, 30000);
boot().catch((error) => appRoot.render(<main className="loading">{errorMessage(error)}</main>));
