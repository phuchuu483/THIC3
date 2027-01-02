import type { ReactNode, InputHTMLAttributes } from 'react';
import type { State, Course } from './types';
import { Children } from 'react';
function renderList(items: ReactNode[]) {
  return items.length ? Children.toArray(items) : null;
}
const state: State = {
  user: null,
  admin: location.pathname.startsWith('/admin'),
  adminTab: 'home',
  adminData: null,
  courses: [],
  course: null,
  home: null,
  presence: { online: 0, offline: 0 },
  page: 'home',
  lesson: null,
  collapsed: location.pathname.startsWith('/admin') && matchMedia('(max-width: 1050px)').matches,
  menuOpen: !location.pathname.startsWith('/admin'),
  foldedMajors: new Set(),
  search: '',
  limit: 10,
  questionMajor: 0,
  questionCourse: 0,
  questionLesson: 0,
  questionType: '',
  questionStatus: '',
  questionAscending: true,
  tablePage: 0,
  sound: false,
  month: new Date(),
  notes: {},
  history: [],
  selected: null,
  attempt: null,
  review: null,
  busy: false,
  warning: false,
  historyLimit: 10,
  historyPage: 0,
  historySearch: '',
  readback: null,
  readIndex: 0,
  readIndices: [],
  readBookmarks: false,
};
const icons: Record<string, string> = {
  studentCap:'m2 9 10-5 10 5-10 5zM6 11v6q6 4 12 0v-6M22 9v7',
  monitor:'M2 17h20L20 4H4zM2 20h20',
  bulb:'M9 18h6M10 22h4M9 15c0-2-3-3-3-7a6 6 0 0 1 12 0c0 4-3 5-3 7zM1 8h2m18 0h2M2 2l2 2m16 0 2-2',
  gift:'M3 9h18v4H3zM5 13v8h14v-8M12 9v12M12 9C1 9 6 -3 12 9C18 -3 23 9 12 9Z',
  duplicate:'M8 8h13v13H8zM4 16H3V3h13v1',
  upload:'M12 16V3m-5 5 5-5 5 5M3 15v6h18v-6',
  locked:'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3',
  unlocked:'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0',
  calendar:'M4 5h16v16H4zM4 10h16M8 3v4m8-4v4M8 14h.1M12 14h.1M16 14h.1M8 17h.1M12 17h.1',
  expand:'M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7',
  signal:'M2 8a16 16 0 0 1 20 0M5 12a11 11 0 0 1 14 0M8 16a6 6 0 0 1 8 0M12 20h.01',
  signalOff:'M2 2l20 20M2 8l2-1M9 5a16 16 0 0 1 13 3M5 12l3-2M14 10l5 2M8 16a6 6 0 0 1 6-1M12 20h.01',
  resetFilter:'M4 10a8 8 0 1 1 2 8M4 4v6h6',
  medal: 'M7 2h10l3 5-5 5M9 12 4 7l3-5m1 0 5 9m3-9-4 7m5 7a5 5 0 1 1-10 0 5 5 0 0 1 10 0z',
  bag: 'M4 9a8 8 0 0 1 16 0v11a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2zM9 2V1h6v1M7 21v-7a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v7M8 16h8',
  group: 'M3 20v-2c0-3 3-5 7-5s7 2 7 5v2M10 10a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM16 4a3 3 0 0 1 0 6m2 4c2.5.4 4 2 4 4v2',
  grid: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  list: 'M4 5h1m4 0h11M4 12h1m4 0h11M4 19h1m4 0h11',
  folder: 'M3 6a2 2 0 0 1 2-2h5l2 3h7a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z',
  layers: 'm2 8 10-5 10 5-10 5zM2 12l10 5 10-5M2 16l10 5 10-5',
  send: 'm2 10 20-7-7 19-4-8-9-4zm9 4L22 3',
  podium:'M2 21v-8h6v8zM8 21V9h8v12zM16 21v-6h6v6zM12 1l1 2 2.3.3-1.7 1.6.4 2.2-2-1-2 1 .4-2.2-1.7-1.6L11 3z',
  trophy:'M6 3h12v6a6 6 0 0 1-12 0zM6 5H2q0 7 5 7m11-7h4q0 7-5 7m-5 3v5m-5 1h10',
  coins:'M3 6a9 4 0 1 0 18 0 9 4 0 1 0-18 0v12c0 5 18 5 18 0V6M3 12c0 5 18 5 18 0',
  store:'M4 11v10h16V11M4 3h16l2 6q-1 5-5 2-3 3-5 0-3 3-5 0-4 3-5-2zM9 21v-6h6v6M8 4 7 9m9-5 1 5',
  game:'M8 6h8q4-1 5 5l1 6q-1 5-6-1H8q-5 6-6 1l1-6q1-6 5-5M6 11h4m-2-2v4m8-1h.2m2-2h.2',
  mail:'M2 4h20v16H2zM2 5l10 8L22 5',
  task:'M20 12v9H3V4h13M8 11l4 4L22 4',
  house: 'M2 11 12 3l10 8m-3-2v12H5V9m5 12v-7h4v7',
  ticket: 'M3 6h18v4a2 2 0 0 0 0 4v4H3v-4a2 2 0 0 0 0-4V6zm12 2v2m0 2v1m0 2v1',
  download: 'M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4',
  gear: 'M9.5 3h5l.6 2.2 2 .9 2.1-.7 2.4 4.2-1.6 1.6v2.1l1.6 1.6-2.4 4.2-2.2-.6-1.9 1-.6 2.1h-5l-.6-2.2-2-.9-2.1.6-2.4-4.2L4 13.3v-2.1L2.4 9.6l2.4-4.2 2.1.7 2-.9zM15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0z',
  menu: 'M4 5h16v14H4zM9 5v14M6.5 9h0M6.5 13h0',
  logout: 'M10 17l5-5-5-5m5 5H3m10-8h7v16h-7',
  book: 'M12 6C9 4 6 4 3 5v14c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1zm0 0v14',
  fullscreen:'M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5',
  shrink:'M9 4v5H4m16 0h-5V4m0 16v-5h5M4 15h5v5',
  squares:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  flag:'M5 21V4c5-4 9 4 15 0v10c-6 4-10-4-15 0',
  clipboard: 'M9 4H5v17h14V4h-4m-6 0V2h6v4H9V4zm0 10l2 2 4-5',
  history: 'M3 5v5h5m-4.5-.5A8 8 0 1 1 4 17m8-9v5l3 1',
  clock: 'M12 7v5l3 2m5-2a8 8 0 1 1-16 0 8 8 0 0 1 16 0z',
  chart: 'M4 20V4m0 16h16M8 15l3-4 3 2 5-7',
  check: 'M5 12l4 4L19 6',
  cross: 'M6 6l12 12M18 6 6 18',
  minus: 'M5 12h14',
  clip: 'M21 11L12 20a6 6 0 0 1-8-9l9-9a4 4 0 0 1 6 6l-9 9a2 2 0 0 1-3-3l8-8',
  audio: 'M3 10h4l5-4v12l-5-4H3zm12-2a5 5 0 0 1 0 8m2-10a8 8 0 0 1 0 12',
  left: 'M19 12H5m7 7-7-7 7-7',
  right: 'M5 12h14m-7-7 7 7-7 7',
  plus: 'M12 5v14M5 12h14',
  search: 'M16 16l4 4m-2-9a7 7 0 1 1-14 0 7 7 0 0 1 14 0z',
  edit: 'M4 16v4h4l12-12-4-4L4 16zm9-9 4 4',
  trash: 'M4 6h16m-14 0 1 14h10l1-14M9 6V3h6v3m-5 4v6m4-6v6',
  user: 'M4 21v-2c0-3 3-5 8-5s8 2 8 5v2m-8-10a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
  chat: 'M20 11a8 8 0 0 1-8 8c-1 0-2-.2-3-.6L4 20l1.6-5A8 8 0 1 1 20 11z',
  bookmark: 'M6 3h12v18l-6-4-6 4z',
  shield: 'M12 3l8 3v6c0 4-3 7-8 9-5-2-8-5-8-9V6z',
  eye: 'M2 12s4-6 10-6 10 6 10 6-4 6-10 6S2 12 2 12zm13 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0z',
  chevron: 'M6 9l6 6 6-6',
  alert: 'M12 4l9 16H3zm0 6v4m0 3h0',
};
const icon = (name: string) => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d={icons[name] || icons.book} />
  </svg>
);
const button = (
  label: ReactNode,
  action: string,
  { symbol, kind = 'quiet', attrs = {} }: { symbol?: string; kind?: string; attrs?: object } = {},
) => (
  <button type="button" className={'button ' + String(kind)} data-action={action} {...attrs}>
    {symbol ? icon(symbol) : ''}
    {label}
  </button>
);
const actionIcon = (text: string, symbol: string, action: string, attrs: object = {}) => (
  <button
    type="button"
    className="icon-button"
    title={text}
    aria-label={text}
    data-action={action}
    {...attrs}
  >
    {icon(symbol)}
  </button>
);
const progress = (value: number, max = 100) => (
  <progress value={value} max={max} aria-label="Tiến độ"></progress>
);
export function fullName(user?:{first:string;last:string}|null){
  return user ? (user.last+' '+user.first).trim() : '';
}
export function emailInput(email?:string|null){
  return input('Email (không bắt buộc)','email',email??'','email',{maxLength:254,placeholder:'ten@example.com',autoComplete:'email'});
}
export function fullNameInput(user?:{first:string;last:string}){
  return input('Họ và tên','fullName',fullName(user),'text',{required:true,maxLength:141,autoComplete:'name'});
}
const titleName = () => fullName(state.user);
const fmtProgress = (n: number | null) => Math.round(n ?? 0) + '%';
// Ignore floating-point noise in averages without changing the underlying score.
const fmtPercent = (n: number | null) => Math.ceil((n ?? 0) - 1e-10) + '%';
const hourFormat = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1, roundingMode: 'ceil' });
const fmtTime = (n: number) =>
  [Math.floor(n / 60), n % 60].map((v) => String(Math.max(0, v)).padStart(2, '0')).join(':');
const dateTimeFormat = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short' });
const fmtDate = (n: number) => dateTimeFormat.format(n);
const letter = (i: number) => String.fromCharCode(65 + i);
const dayFormatter = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' });
const dayKey = (d: Date) => dayFormatter.format(d);
const monthKey = (d: Date) =>
  String(d.getFullYear()).padStart(4, '0') + '-' + String(d.getMonth() + 1).padStart(2, '0');
const cssActive = (current: unknown, comparison: unknown) => (current === comparison ? ' active' : '');
const checked = (value: unknown) => ({ defaultChecked: Boolean(value) });
const disabled = (value: unknown) => ({ disabled: Boolean(value) });
const courseLabel = (c: Course) => (c.majorName ?? '') + ' › ' + (c.name ?? '');
const resultMetric = (label: string, value: ReactNode, variant = '') => (
  <div className={'metric ' + String(variant)}>
    <small>{label}</small>
    <strong>{value}</strong>
  </div>
);
const pendingChoices = new Map<number, number | null>();
const pendingMarks = new Map<number, boolean>();
function passwordInput(label: string, name: string, requiredFlag = false) {
  return (
    <label>
      {label}
      <span className="password-wrap">
        <input
          type="password"
          name={name}
          autoComplete="new-password"
          maxLength={128}
          minLength={state.user?.role==='admin'?1:8}
          pattern={state.user?.role==='admin'?'1|.{8,}':undefined}
          title={state.user?.role==='admin'?'Dùng ít nhất 8 ký tự hoặc nhập 1.':undefined}
          {...(requiredFlag ? { required: true } : {})}
        />
        {actionIcon('Hiện mật khẩu', 'eye', 'eye')}
      </span>
    </label>
  );
}
function input(
  label: string,
  name: string,
  value: string | number | undefined,
  type = 'text',
  attributes: InputHTMLAttributes<HTMLInputElement> = { required: true },
) {
  return (
    <label>
      {label}
      <input name={name} type={type} defaultValue={value ?? ''} {...attributes} />
    </label>
  );
}
function editFooter() {
  return (
    <div className="dialog-footer">
      {!state.admin && button('Đóng', 'close-modal')}
      <button className="button primary" type="submit">
        {state.admin ? "Lưu" : "Chấp nhận"}
      </button>
    </div>
  );
}

export {
  renderList,
  state,
  icons,
  icon,
  button,
  actionIcon,
  progress,
  titleName,
  fmtPercent, fmtProgress,
  hourFormat,
  fmtTime,
  fmtDate,
  letter,
  dayKey,
  monthKey,
  cssActive,
  checked,
  disabled,
  resultMetric,
  input,
  passwordInput,
  editFooter,
  courseLabel,
  pendingChoices,
  pendingMarks,
};
