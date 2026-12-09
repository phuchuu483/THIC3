import type { Major, AdminCourse, AdminQuestion, AdminUser, Table, ResultLesson } from './types';
import type { ReactNode } from 'react';

import {
  renderList,
  state,
  icon,
  button,
  actionIcon,
  titleName,
  fmtPercent,
  fmtTime,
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
    columns: ['Họ', 'Tên', 'Tài khoản', 'Role', 'Trạng thái', 'Hoạt động', 'Ngày tạo', 'Thao tác'],
    rows: (u: AdminUser) => [
      u.last,
      u.first,
      u.username,
      u.role === 'admin' ? 'Admin' : 'User',
      activePill(u, state.user?.id === u.id),
      <div data-activity={u.id}>{activityLabel(u)}</div>,
      fmtDate(u.created),
    ],
  },
};
function activityLabel(user: AdminUser) {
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
function tableBody() {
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
function tableView() {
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
        <div id="table-data">{tableBody()}</div>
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
function AdminView() {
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
  if (state.adminTab === 'results') return adminResults();
  return tableView();
}
const resultModes = { training: 'Training', testing: 'Testing', mock: 'Thi Thử' };
const resultLessonName = (a: Pick<ResultLesson, 'course' | 'lesson'>) =>
  a.course + ' · ' + (a.lesson ? 'Bài ' + a.lesson : 'Thi thử');
function adminResults() {
  const options = renderList(
    state.adminData!.users.map((u) => (
      <option value={u.id}>{u.last + ' ' + u.first + ' (' + u.username + ')'}</option>
    )),
  );
  const list = state.resultList;
  const lessons = renderList(
    state.resultLessons.map((a) => {
      const key = a.id + '-' + (a.lesson || 0);
      return <option value={key}>{resultLessonName(a) ?? ''}</option>;
    }),
  );
  let content: ReactNode = 'Đang tải kết quả…';
  if (list && !list.total) content = 'Không có lượt làm phù hợp.';
  if (list?.total) {
    const rows = renderList(
      list.rows.map((a) => (
        <tr>
          <td data-label="Thời gian">{fmtDate(a.ended)}</td>
          <td data-label="Tên">{a.last + ' ' + a.first}</td>
          <td data-label="Bài">{resultLessonName(a) ?? ''}</td>
          <td data-label="Chế độ">{resultModes[a.mode]}</td>
          <td data-label="Điểm">
            <span>{a.correct}/{a.size} ({fmtPercent(a.percent)})</span>
          </td>
          <td data-label="Thời gian làm bài">{fmtTime(Math.round((a.ended - a.started) / 1000))}</td>
          <td data-label="Thao tác">{actionIcon('Xóa lượt làm', 'trash', 'result-delete', { 'data-id': a.id })}</td>
        </tr>
      )),
    );
    content = (
      <>
        <div className="scroll-table">
          <table>
            <thead>
              <tr>
                <th>Thời gian</th>
                <th>Tên</th>
                <th>Bài</th>
                <th>Chế độ</th>
                <th>Điểm</th>
                <th>Thời gian làm bài</th>
                <th>Thao tác</th>
              </tr>
            </thead>
            <tbody>{rows}</tbody>
          </table>
        </div>
        <footer className="table-footer">
          <span>
            {list.total} lượt làm · Trang {list.page + 1}/{Math.ceil(list.total / list.pageSize)}
          </span>
          <div>
            {actionIcon('Trang trước', 'left', 'result-page', {
              'data-delta': '-1',
              ...disabled(list.page === 0),
            })}
            {actionIcon('Trang sau', 'right', 'result-page', {
              'data-delta': '1',
              ...disabled((list.page + 1) * list.pageSize >= list.total),
            })}
          </div>
        </footer>
      </>
    );
  }
  const toolbar = (
    <div className="table-tools">
      <label>
        <select id="result-limit" defaultValue={state.resultLimit} aria-label="Số mục mỗi trang">
          {renderList([10, 20, 50].map((n) => <option value={n}>{n}</option>))}
        </select>{' '}
        mục mỗi trang
      </label>
      <label className="search">
        {icon('search')}
        <input
          id="result-search"
          type="search"
          placeholder="Tìm kiếm…"
          aria-label="Tìm kiếm kết quả"
          maxLength={200}
          defaultValue={state.resultSearch ?? ''}
        />
      </label>
    </div>
  );
  return (
    <>
      <div className="admin-title">
        <h1>Lịch sử kết quả</h1>
      </div>
      <section className="tile admin-card recent-results">
        <h2>Các lượt làm gần đây</h2>
        <div className="result-filters">
          <label>
            Người dùng
            <select id="result-owner" defaultValue={state.resultOwner}>
              <option value="0">Tất cả người dùng</option>
              {options}
            </select>
          </label>
          <label>
            Bài
            <select id="result-lesson" defaultValue={state.resultLesson}>
              <option value={''}>Tất cả bài</option>
              {lessons}
            </select>
          </label>
        </div>
        {button('Xóa tất cả lịch sử của người dùng', 'results-clear', {
          kind: 'danger',
          symbol: 'trash',
          attrs: disabled(!state.resultOwner),
        })}
        {toolbar}
        {content}
      </section>
    </>
  );
}

export { tables, profile, AdminView, resultModes, resultLessonName };
