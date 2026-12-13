import {UserRewards,type RewardApi} from './user-rewards';
import {useState} from 'react';
import type { Major, AdminCourse, AdminQuestion, AdminUser, Table } from './types';
import type { ReactNode } from 'react';

import {
  renderList,
  state,
  icon,
  button,
  actionIcon,
  titleName,
  fmtDate,
  disabled,
  input,
  passwordInput,
} from './shared';
const tables = {
  majors: {
    title: 'Tên ngành',
    name: 'ngành',
    columns: ['ID', 'Tên ngành', 'Số môn học', 'Thao tác'],
    rows: (m: Major, number: number) => [number, m.name, m.total],
  },
  courses: {
    title: 'Môn học',
    name: 'môn học',
    columns: [
      'ID',
      'Tên ngành',
      'Tên môn',
      'Số câu mỗi bài',
      'Thời gian Testing',
      'Thời gian thi thử',
      'Trạng thái',
      'Hoạt động',
    ],
    rows: (c: AdminCourse, number: number) => [
      number,
      c.majorName,
      c.name,
      c.size,
      (c.testing_seconds ?? 90) + ' giây/câu',
      (c.mock_minutes ?? 60) + ' phút',
      activePill(c),
    ],
  },
  questions: {
    title: 'Câu hỏi',
    name: 'câu hỏi',
    columns: ['ID', 'Nội dung', 'Tên ngành', 'Môn học', 'Bài tự động', 'Trạng thái', 'Hoạt động'],
    rows: (q: AdminQuestion, number: number) => [
      number,
      q.body,
      q.majorName,
      q.courseName,
      'Bài ' + q.lesson,
      activePill(q),
    ],
  },
  users: {
    title: 'User',
    name: 'User',
    columns: ['Họ', 'Tên', 'Tài khoản', 'Role', 'Trạng thái', 'Điểm', 'Xu', 'Streak', 'Thao tác'],
    rows: (u: AdminUser) => [
      u.last,
      u.first,
      u.username,
      u.role === 'admin' ? 'Admin' : 'User',
      activePill(u, state.user?.id === u.id),
      u.points.toLocaleString('vi-VN'),
      u.coins.toLocaleString('vi-VN'),
      <span className="admin-streak" data-active={u.streak>0} title="Chuỗi ngày học liên tiếp">
        <img src="/assets/streak-flame.png" alt="" width="22" height="24" />
        {u.streak.toLocaleString('vi-VN')} ngày
      </span>,
    ],
  },
};
export function activityLabel(user: AdminUser) {
  if (user.online) return <span className="activity online">Online</span>;
  const minutes = Math.max(0, Math.floor((Date.now() - user.seen) / 60000));
  const lastSeen = !user.seen
    ? ''
    : minutes === 0
      ? 'Vừa xong'
      : minutes < 60
        ? minutes + ' phút trước'
        : fmtDate(user.seen);
  return (
    <>
      <span className="activity">Offline</span>
      <small className="last-seen">{lastSeen}</small>
    </>
  );
}
function activePill(item: { active: number; id: number }, ownAccount = false) {
  const current = item.active ? 'Mở' : 'Khóa';
  const hint = ownAccount ? 'Tài khoản đang đăng nhập' : item.active ? 'Bấm để khóa' : 'Bấm để mở';
  return (
    <button
      type="button"
      className={'pill status-toggle ' + String(item.active ? 'green' : 'amber')}
      data-action="toggle-status"
      data-id={item.id}
      title={hint}
      aria-label={String(current) + ' · ' + String(hint)}
      {...disabled(ownAccount)}
    >
      {current}
    </button>
  );
}
function questionPreview(body: string) {
  const words = body.trim().split(/\s+/u);
  const count = Math.ceil(words.length * 0.75);
  return words.length > count ? words.slice(0, count).join(' ') + '…' : body;
}
function tableBody(openRewards:(id:number)=>void) {
  const t = tables[state.adminTab as Table];
  const search = state.search
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();
  function rowsFor<T extends { id: number }>(items: T[], cells: (item: T, index: number) => ReactNode[]) {
    return items.map((item, i) => ({ item, cells: cells(item, i + 1) }));
  }
  const dataSet = state.adminData;
  if (!dataSet) return null;
  const allowedCourses = new Set(dataSet.courses.filter(c=>(!state.questionMajor || c.major===state.questionMajor) && (!state.questionCourse || c.id===state.questionCourse)).map(c=>c.id));
  const rows =
    state.adminTab === 'majors'
      ? rowsFor(dataSet.majors, tables.majors.rows)
      : state.adminTab === 'courses'
        ? rowsFor(dataSet.courses, tables.courses.rows)
        : state.adminTab === 'questions'
          ? rowsFor(dataSet.questions.filter(q=>allowedCourses.has(q.course)), tables.questions.rows)
          : rowsFor(dataSet.users, tables.users.rows);
  const data = rows.filter(({ cells }) =>
    cells
      .filter((x) => typeof x !== 'object')
      .join(' ')
      .normalize('NFD')
      .replace(/\p{Diacritic}/gu, '')
      .toLowerCase()
      .includes(search),
  );
  state.tablePage=Math.min(state.tablePage,Math.max(0,Math.ceil(data.length/state.limit)-1));
  const start = state.tablePage * state.limit;
  const page = data.slice(start, start + state.limit);
  return (
    <>
      <div className="scroll-table">
        <table data-table={state.adminTab}>
          <thead>
            <tr>{renderList(t.columns.map((c) => <th>{c}</th>))}</tr>
          </thead>
          <tbody>
            {page.length ? renderList(
              page.map(({ item, cells }) => (
                <tr>
                  {renderList(cells.map((value, index) => <td data-label={t.columns[index]}>
                    {state.adminTab === 'questions' && index === 1 && typeof value === 'string'
                      ? <span title={value}>{questionPreview(value)}</span>
                      : value}
                  </td>))}
                  <td data-label={t.columns[t.columns.length - 1]}>
                    <div className="table-actions">
                      {state.adminTab==='users'&&<button type="button" className="icon-button" title="Vật phẩm & thành tích" aria-label="Vật phẩm & thành tích" data-rewards={item.id} onClick={()=>openRewards(item.id)}>{icon('bag')}</button>}
                      {actionIcon('Chỉnh sửa', 'edit', 'edit-item', { 'data-id': item.id })}
                      {actionIcon('Xóa', 'trash', 'delete-item', {
                        'data-id': item.id,
                        ...disabled(state.adminTab === 'users' && item.id === state.user?.id),
                      })}
                    </div>
                  </td>
                </tr>
              )),
            ) : (
              <tr>
                <td colSpan={t.columns.length}>Không tìm thấy mục nào.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <footer className="table-footer">
        <span>
          Hiển thị {data.length ? start + 1 : 0}–{Math.min(start + state.limit, data.length)} trên{' '}
          {data.length} mục
        </span>
        <div>
          {actionIcon('Trang trước', 'left', 'table-page', { 'data-delta': '-1', ...disabled(!start) })}
          {actionIcon('Trang sau', 'right', 'table-page', {
            'data-delta': '1',
            ...disabled(start + state.limit >= data.length),
          })}
        </div>
      </footer>
    </>
  );
}
function tableView(openRewards:(id:number)=>void) {
  const t = tables[state.adminTab as Table];
  return (
    <>
      <div className="admin-title">
        <h1>{t.title}</h1>
        <span>Trang chủ › {t.title}</span>
      </div>
      <section className="tile admin-card">
        {button('Thêm', 'add-item', { kind: 'primary', symbol: 'plus' })}
        {state.adminTab === 'questions'
          ? button('Thêm hàng loạt', 'bulk-add', {
              symbol: 'plus',
              attrs: disabled(!state.adminData!.courses.length),
            })
          : ''}
        {state.adminTab==='questions' && <div className="question-filters">
          <label>Ngành học<select id="question-major" value={state.questionMajor}>
            <option value={0}>Tất cả ngành</option>{state.adminData!.majors.map(m=><option key={m.id} value={m.id}>{m.name}</option>)}</select></label>
          <label>Môn học<select id="question-course" value={state.questionCourse}>
            <option value={0}>Tất cả môn</option>{state.adminData!.courses.filter(c=>!state.questionMajor || c.major===state.questionMajor).map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
        </div>}
        <div className="table-tools">
          <label>
            <select id="table-limit" defaultValue={state.limit} aria-label="Số mục mỗi trang">
              {renderList([10, 20, 50].map((n) => <option value={n}>{n}</option>))}
            </select>{' '}
            mục mỗi trang
          </label>
          <label className="search">
            {icon('search')}
            <input
              id="table-search"
              type="search"
              aria-label="Tìm kiếm"
              placeholder="Tìm kiếm…"
              defaultValue={state.search ?? ''}
            />
          </label>
        </div>
        <div id="table-data">{tableBody(openRewards)}</div>
      </section>
    </>
  );
}
function profile() {
  return (
    <>
      <div className="admin-title">
        <h1>Thay đổi thông tin admin</h1>
      </div>
      <div className="profile-grid">
        <section className="tile admin-card">
          <h2>
            {state.user!.last ?? ''} {titleName()}
          </h2>
          <p>Tài khoản: {state.user!.username ?? ''}</p>
        </section>
        <form className="tile admin-card form-stack" data-form="profile">
          {input('Tên', 'first', state.user!.first)}
          {input('Họ', 'last', state.user!.last)}
          <label className="check">
            <input type="checkbox" id="profile-change" name="change" /> Đổi mật khẩu
          </label>
          <fieldset id="profile-password" disabled>
            {passwordInput('Mật khẩu mới', 'password', true)}
            {passwordInput('Nhập lại mật khẩu', 'confirm', true)}
          </fieldset>
          <button type="submit" className="button primary">
            Thay đổi
          </button>
          <p className="form-error" aria-live="polite"></p>
        </form>
      </div>
    </>
  );
}
function AdminView({api}:{api:RewardApi}) {
  const [owner,setOwner]=useState<number|null>(null);
  if (state.adminTab === 'profile') return profile();
  if (!state.adminData) return <p>Đang tải dữ liệu…</p>;

  if (state.adminTab === 'home') {
    const { courses, questions, users } = state.adminData;
    return <section className="tile admin-card admin-home">
      <div className="admin-title"><h1>Trang chủ</h1></div>
      <div className="admin-home-links">{[
        { tab: 'courses', label: 'Môn học', symbol: 'book', count: courses.length },
        { tab: 'questions', label: 'Câu hỏi', symbol: 'clipboard', count: questions.length },
        { tab: 'users', label: 'Tài khoản', symbol: 'user', count: users.length },
      ].map(item => <button key={item.tab} className="button soft" data-action="admin-tab" data-tab={item.tab}>
        {icon(item.symbol)} {item.label} <strong>{item.count}</strong>
      </button>)}</div>
    </section>;
  }
  const person=state.adminTab==='users'&&state.adminData.users.find(u=>u.id===owner);
  return <>{tableView(setOwner)}{person&&<UserRewards key={person.id} user={person} api={api} close={()=>setOwner(null)}/>}</>;
}

export { tables, profile, AdminView };
