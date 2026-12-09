import { useId, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle, BookOpen, ChevronLeft, ChevronRight, ChevronRight as Crumb, CircleCheck, ClipboardCheck, Clock, Eye, History, Home, Info,
  LayoutGrid, ListChecks, Lock, Play, RotateCcw, Search, SlidersHorizontal, Target, Timer, X,
} from 'lucide-react';
import type {
  AssignmentItem, AssignmentsPage, AssignmentsQuery, AssignmentsSummary, AssignmentStatus, AssignmentTab, Program,
} from '../api/types';
import { BannerTools } from '../layout/PageBanner';
import { num } from '../ui/format';
import { ErrorBox } from '../ui/States';
import { AssignImg } from './AssignImg';
import { AssignmentSide } from './AssignmentSide';
import {
  ASSIGNMENT_TABS, assignmentCover, assignmentTopicIcon, dueSoon, formatDue, KIND_LABEL, moduleOn, passRate, SORT_OPTIONS, STATUS_LABEL, STATUS_OPTIONS,
} from './resolveAssignments';
import type { ResolvedAssignmentsTheme } from './types';
import './assignments.css';

export interface AssignmentsViewProps {
  program: Program;
  /** Ngành user được xem: >1 ngành -> hiện bộ lọc ngành. */
  programs?: Program[];
  onProgramChange?: (id: string) => void;
  theme: ResolvedAssignmentsTheme;
  summary?: AssignmentsSummary;
  summaryError?: Error;
  onRetrySummary?: () => void;
  page?: AssignmentsPage;
  listLoading?: boolean;
  listError?: Error;
  onRetryList?: () => void;
  query: AssignmentsQuery;
  onQuery: (patch: Partial<AssignmentsQuery>) => void;
  /** Ô tìm kiếm (giá trị đang gõ; trang tự debounce trước khi gọi API). */
  search: string;
  onSearch: (text: string) => void;
  /** Live Preview Admin: không điều hướng. */
  preview?: boolean;
  dataNote?: string;
}

const TAB_ICON: Record<AssignmentTab, typeof LayoutGrid> = {
  all: LayoutGrid, exercise: BookOpen, test: ClipboardCheck, completed: CircleCheck, todo: Clock, overdue: AlertTriangle,
};

/**
 * Trang Bài tập & Kiểm tra cấp ngành (renderer thuần, dùng chung trang học sinh và Live Preview Admin).
 * Mọi số liệu từ API (summary + danh sách phân trang server). Khu vực chỉ hiện khi hệ thống hỗ trợ và Admin không tắt.
 */
export function AssignmentsView(p: AssignmentsViewProps) {
  const { program, theme, summary, query, preview } = p;
  const caps = summary?.capabilities;
  const showEx = moduleOn(theme, 'exercises');
  const showTe = moduleOn(theme, 'tests');
  const tabs = ASSIGNMENT_TABS.filter((t) => (t.key !== 'overdue' || !!caps?.deadlines) && (t.key !== 'exercise' || showEx) && (t.key !== 'test' || showTe));
  return (
    <div className="as-page">
      <AssignmentsHero program={program} theme={theme} preview={preview} />
      {p.dataNote && <p className="as-note" role="note"><Info size={15} aria-hidden /> {p.dataNote}</p>}
      <div className="as-body">
        <div className="as-main">
          {p.summaryError ? <ErrorBox error={p.summaryError} onRetry={p.onRetrySummary} />
            : <div className="as-stats-wrap">{summary ? <AssignmentStats s={summary} theme={theme} /> : <div className="as-stats as-stats--sk" aria-hidden>{[0, 1, 2, 3, 4].map((i) => <span key={i} className="skeleton as-sk-stat" />)}</div>}</div>}
          <AssignmentTabs tabs={tabs} value={query.tab} onChange={(tab) => p.onQuery({ tab })} />
          <QuickLinks summary={summary} theme={theme} preview={preview} />
          <AssignmentFilters {...p} deadlines={!!caps?.deadlines} />
          <AssignmentList {...p} />
        </div>
        <AssignmentSide summary={summary} theme={theme} preview={preview} onShowUpcoming={() => p.onQuery({ tab: 'todo', sort: 'due' })} showEx={showEx} showTe={showTe} />
      </div>
    </div>
  );
}

/**
 * Banner trang Bài tập: ảnh không chữ (cover, neo vùng mặt mascot) + lớp xanh đậm bên trái;
 * breadcrumb, tiêu đề, tên ngành, mô tả là chữ HTML. Chuông + đồng hồ dùng chung BannerTools.
 */
export function AssignmentsHero({ program, theme, preview }: { program: Program; theme: ResolvedAssignmentsTheme; preview?: boolean }) {
  const hero = theme.assets.hero;
  return (
    <header className={`as-hero${hero ? ' as-hero--art' : ''}`} style={{ '--as-hero-pos': theme.assets.heroPosition ?? '62% 38%' } as React.CSSProperties}>
      {hero && (
        <div className="as-hero-art" aria-hidden>
          <AssignImg path={hero} fit="cover" position="var(--as-hero-pos)" priority />
        </div>
      )}
      <nav className="as-crumbs" aria-label="Đường dẫn">
        {preview ? <span><Home size={16} aria-hidden /><span className="sr-only">Trang chủ</span></span> : <Link to="/" aria-label="Trang chủ"><Home size={16} /></Link>}
        <Crumb size={14} aria-hidden />
        <span aria-current="page">Bài tập &amp; Kiểm tra</span>
      </nav>
      <div className="as-hero-body">
        <span className="as-hero-icon" aria-hidden>
          <AssignImg path={theme.assets.heroIcon} priority placeholder={<ListChecks />} />
        </span>
        <div className="as-hero-text">
          <h1>Bài tập &amp; Kiểm tra</h1>
          <p>Luyện tập, kiểm tra kiến thức và đánh giá kết quả học tập trong ngành <b>{program.name}</b>.</p>
        </div>
      </div>
      <BannerTools />
    </header>
  );
}

function Stat({ icon, theme, fallback: Fallback, value, label, sub }: { icon?: string; theme: ResolvedAssignmentsTheme; fallback: typeof BookOpen; value: ReactNode; label: string; sub: string }) {
  void theme;
  return (
    <li className="as-stat">
      <span className="as-stat-ic" aria-hidden><AssignImg path={icon} placeholder={<Fallback />} /></span>
      <span className="as-stat-text">
        <strong>{value}</strong>
        <b>{label}</b>
        <small>{sub}</small>
      </span>
    </li>
  );
}

/** 5 KPI theo phạm vi ngành/môn đang chọn. Không có mẫu số -> "—". */
export function AssignmentStats({ s, theme }: { s: AssignmentsSummary; theme: ResolvedAssignmentsTheme }) {
  const st = theme.assets.stats;
  const showEx = moduleOn(theme, 'exercises');
  const showTe = moduleOn(theme, 'tests');
  const rate = passRate(s.pass);
  const done = (showEx ? s.completed.exercises : 0) + (showTe ? s.completed.tests : 0);
  return (
    <ul className="as-stats" aria-label="Thống kê bài tập và kiểm tra">
      {showEx && <Stat theme={theme} icon={st.assignments} fallback={BookOpen} value={num(s.exercises)} label="Bài tập" sub="Đang có" />}
      {showTe && <Stat theme={theme} icon={st.tests} fallback={ClipboardCheck} value={num(s.tests)} label="Bài kiểm tra" sub="Đang có" />}
      <Stat theme={theme} icon={st.completed} fallback={CircleCheck} value={num(done)} label="Đã hoàn thành"
        sub={showEx && showTe ? '(Bài tập + Kiểm tra)' : showEx ? '(Bài tập)' : '(Kiểm tra)'} />
      <Stat theme={theme} icon={st.passRate} fallback={Target} value={rate === null ? '—' : `${rate}%`} label="Tỷ lệ đạt"
        sub={s.pass.graded ? `${s.pass.passed}/${s.pass.graded} bài có chấm đạt` : 'Chưa có bài được chấm'} />
      <Stat theme={theme} icon={st.coins} fallback={Target} value={s.coinsEarned === null ? '—' : `+${num(s.coinsEarned)} xu`} label="Đã nhận"
        sub={s.coinsEarned === null ? 'Chưa có sổ xu' : '(Từ bài tập & kiểm tra)'} />
    </ul>
  );
}

export function AssignmentTabs({ tabs, value, onChange }: { tabs: typeof ASSIGNMENT_TABS; value: AssignmentTab; onChange: (t: AssignmentTab) => void }) {
  const onKey = (e: React.KeyboardEvent, i: number) => {
    const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    const next = tabs[(i + d + tabs.length) % tabs.length];
    onChange(next.key);
    (e.currentTarget.parentElement?.querySelector(`[data-tab="${next.key}"]`) as HTMLElement | null)?.focus();
  };
  return (
    <div className="as-tabs" role="tablist" aria-label="Lọc theo loại và trạng thái">
      {tabs.map((t, i) => {
        const Icon = TAB_ICON[t.key];
        const on = t.key === value;
        return (
          <button key={t.key} type="button" role="tab" data-tab={t.key} aria-selected={on} aria-controls="as-list" tabIndex={on ? 0 : -1}
            className={`as-tab${on ? ' is-active' : ''}${t.key === 'overdue' ? ' as-tab--warn' : ''}`} onClick={() => onChange(t.key)} onKeyDown={(e) => onKey(e, i)}>
            <Icon size={20} aria-hidden /> <span>{t.label}</span>
          </button>
        );
      })}
    </div>
  );
}

/** Lối vào Thi thử / Ôn câu sai / Lịch sử làm bài (module có sẵn). Chỉ hiện khi hệ thống có link và Admin không tắt. */
function QuickLinks({ summary, theme, preview }: { summary?: AssignmentsSummary; theme: ResolvedAssignmentsTheme; preview?: boolean }) {
  const l = summary?.links ?? {};
  const items = [
    moduleOn(theme, 'mockExam') && l.mockExam && { href: l.mockExam, label: 'Thi thử', icon: Timer },
    moduleOn(theme, 'wrongAnswers') && l.wrongAnswers && { href: l.wrongAnswers, label: 'Ôn câu sai', icon: RotateCcw },
    moduleOn(theme, 'history') && l.history && { href: l.history, label: 'Lịch sử làm bài', icon: History },
  ].filter(Boolean) as { href: string; label: string; icon: typeof Timer }[];
  if (!items.length) return null;
  return (
    <nav className="as-quick" aria-label="Luyện thêm">
      <span className="as-quick-label">Luyện thêm:</span>
      {items.map(({ href, label, icon: Icon }) => preview
        ? <span key={label} className="as-quick-link"><Icon size={16} aria-hidden /> {label}</span>
        : <Link key={label} to={href} className="as-quick-link"><Icon size={16} aria-hidden /> {label}</Link>)}
    </nav>
  );
}

function AssignmentFilters({ programs, program, onProgramChange, summary, query, onQuery, search, onSearch, deadlines, preview }: AssignmentsViewProps & { deadlines: boolean }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const subjects = summary?.subjects ?? [];
  const statuses = STATUS_OPTIONS.filter((s) => s.key !== 'overdue' || deadlines);
  const sorts = SORT_OPTIONS.filter((s) => s.key !== 'due' || deadlines);
  const active = [query.subjectId, query.status, query.sort !== 'newest' ? query.sort : null].filter(Boolean).length;
  return (
    <div className="card as-filterbar">
      <div className="as-search">
        <Search size={18} aria-hidden />
        <input type="search" value={search} onChange={(e) => onSearch(e.target.value)} placeholder="Tìm bài tập, kiểm tra…" aria-label="Tìm theo tên bài" maxLength={100} />
        {search && <button type="button" className="as-icon-btn" aria-label="Xóa tìm kiếm" onClick={() => onSearch('')}><X size={16} /></button>}
      </div>
      <button type="button" className="as-filter-toggle btn btn--soft btn--sm" aria-expanded={open} aria-controls={`${id}-f`} onClick={() => setOpen((v) => !v)}>
        <SlidersHorizontal size={16} aria-hidden /> Bộ lọc{active ? ` (${active})` : ''}
      </button>
      <div id={`${id}-f`} className={`as-filters${open ? ' is-open' : ''}`}>
        <div className="as-filters-head">
          <b>Bộ lọc</b>
          <button type="button" className="as-icon-btn" aria-label="Đóng bộ lọc" onClick={() => setOpen(false)}><X size={18} /></button>
        </div>
        {programs && programs.length > 1 && onProgramChange && (
          <label className="as-field"><span>Ngành:</span>
            <select value={program.id} onChange={(e) => onProgramChange(e.target.value)} disabled={preview}>
              {programs.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
            </select>
          </label>
        )}
        <label className="as-field"><span>Môn học:</span>
          <select value={query.subjectId ?? ''} onChange={(e) => onQuery({ subjectId: e.target.value || null })} disabled={!subjects.length}>
            <option value="">Tất cả môn học</option>
            {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </label>
        <label className="as-field"><span>Trạng thái:</span>
          <select value={query.status ?? ''} onChange={(e) => onQuery({ status: (e.target.value || null) as AssignmentStatus | null })}>
            <option value="">Tất cả trạng thái</option>
            {statuses.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
          </select>
        </label>
        <label className="as-field"><span>Sắp xếp:</span>
          <select value={query.sort} onChange={(e) => onQuery({ sort: e.target.value as AssignmentsQuery['sort'] })}>
            {sorts.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
          </select>
        </label>
        <button type="button" className="as-filters-done btn btn--primary btn--sm" onClick={() => setOpen(false)}>Xem kết quả</button>
      </div>
      {open && <div className="as-filters-scrim" aria-hidden onClick={() => setOpen(false)} />}
    </div>
  );
}

function AssignmentList({ page, listLoading, listError, onRetryList, theme, query, onQuery, onSearch, preview, summary }: AssignmentsViewProps) {
  const filtered = query.tab !== 'all' || !!query.subjectId || !!query.status || !!query.q;
  let body: ReactNode;
  if (listError) body = <div className="as-list-state"><ErrorBox error={listError} onRetry={onRetryList} /></div>;
  else if (!page) body = <ul className="as-rows" aria-hidden>{[0, 1, 2, 3, 4].map((i) => <li key={i} className="skeleton as-sk-row" />)}</ul>;
  else if (!page.items.length) {
    body = (
      <div className="as-empty" role="status">
        <AssignImg path={theme.assets.emptyState} className="as-empty-img" placeholder={<ListChecks className="as-empty-ic" />} />
        <p><b>{filtered ? 'Không có bài phù hợp bộ lọc.' : 'Chưa có bài tập hoặc bài kiểm tra.'}</b><br />
          {filtered ? 'Thử đổi tab, môn học, trạng thái hoặc từ khóa.' : 'Bài sẽ xuất hiện khi giáo viên/hệ thống mở cho bạn.'}</p>
        {filtered && <button type="button" className="btn btn--soft btn--sm" onClick={() => { onSearch(''); onQuery({ tab: 'all', subjectId: null, status: null, q: undefined }); }}>Xóa bộ lọc</button>}
      </div>
    );
  } else {
    body = (
      <ul className="as-rows">
        {page.items.map((it) => <AssignmentRow key={it.id} it={it} theme={theme} preview={preview} resume={summary?.capabilities.resume ?? true} />)}
      </ul>
    );
  }
  return (
    <section id="as-list" className="card as-list" role="tabpanel" aria-label="Danh sách bài" aria-busy={listLoading || undefined}>
      {body}
      {page && page.total > 0 && <Pagination page={page} onPage={(n) => onQuery({ page: n })} />}
    </section>
  );
}

function Cta({ href, preview, children, variant = 'primary', title }: { href?: string; preview?: boolean; children: ReactNode; variant?: 'primary' | 'ghost' | 'soft'; title?: string }) {
  const cls = `btn btn--sm as-cta as-cta--${variant}`;
  if (!href) return <span className={`${cls} is-disabled`} aria-disabled="true" title={title}>{children}</span>;
  if (preview) return <span className={cls} title={title}>{children}</span>;
  return <Link to={href} className={cls} title={title}>{children}</Link>;
}

/** CTA theo trạng thái + quyền do server trả. Không bypass khoá/quá hạn. */
function RowActions({ it, preview, resume }: { it: AssignmentItem; preview?: boolean; resume: boolean }) {
  const a = it.actions;
  const label = `${KIND_LABEL[it.kind]}: ${it.title}`;
  if (it.status === 'locked') return <Cta preview={preview} variant="soft" title={it.lockedReason}><Lock size={16} aria-hidden /> Đang khóa<span className="sr-only"> – {label}</span></Cta>;
  if (it.status === 'completed' || it.status === 'overdue') {
    return (
      <div className="as-actions">
        {a.review ? <Cta href={a.review} preview={preview} variant="ghost"><Eye size={17} aria-hidden /> Xem lại<span className="sr-only"> – {label}</span></Cta>
          : <span className="as-cta-note">{it.status === 'overdue' ? 'Đã hết hạn' : 'Chưa công bố đáp án'}</span>}
        {a.retry && <Cta href={a.retry} preview={preview} variant="soft" title={it.retryNote}><RotateCcw size={15} aria-hidden /> Làm lại<span className="sr-only"> – {label}</span></Cta>}
      </div>
    );
  }
  if (it.status === 'in_progress') {
    if (resume && a.resume) return <Cta href={a.resume} preview={preview}><Play size={16} aria-hidden /> Tiếp tục<span className="sr-only"> – {label}</span></Cta>;
    return <Cta preview={preview} variant="soft" title="Hệ thống chưa cho phép tiếp tục lượt đang làm">Đang làm</Cta>;
  }
  return <Cta href={a.start} preview={preview} title={a.start ? undefined : 'Chưa mở'}><Play size={16} aria-hidden /> Làm bài<span className="sr-only"> – {label}</span></Cta>;
}

function AssignmentRow({ it, theme, preview, resume }: { it: AssignmentItem; theme: ResolvedAssignmentsTheme; preview?: boolean; resume: boolean }) {
  const cover = assignmentCover(theme, it);
  const topic = assignmentTopicIcon(theme, it);
  const Kind = it.kind === 'test' ? ClipboardCheck : BookOpen;
  const showStatusChip = !it.dueAt || it.status === 'completed' || it.status === 'locked';
  return (
    <li className={`as-row as-row--${it.kind} is-${it.status}`}>
      <span className="as-cover">
        <AssignImg path={cover} fit="cover" placeholder={<span className="as-cover-ph"><Kind aria-hidden /></span>} />
        {topic && <span className="as-topic" aria-hidden><AssignImg path={topic} /></span>}
      </span>
      <span className={`as-kind as-kind--${it.kind}`}><Kind size={15} aria-hidden /> {KIND_LABEL[it.kind]}</span>
      <div className="as-row-main">
        <h3>{KIND_LABEL[it.kind]}: {it.title}</h3>
        <p className="as-row-sub">{it.subjectName}</p>
        <p className="as-row-meta">
          <span><ListChecks size={15} aria-hidden /> {num(it.questionCount)} câu</span>
          <span><Clock size={15} aria-hidden /> {it.durationMinutes ? `${num(it.durationMinutes)} phút` : 'Không giới hạn'}</span>
        </p>
      </div>
      <div className="as-row-state">
        {it.dueAt && !showStatusChip ? (
          <span className={`as-due${it.status === 'overdue' || dueSoon(it.dueAt) ? ' is-urgent' : ''}`}>
            <span>{it.status === 'overdue' ? 'Đã quá hạn:' : 'Hạn nộp:'}</span> <b>{formatDue(it.dueAt)}</b>
          </span>
        ) : (
          <span className={`as-status as-status--${it.status}`}>{it.status === 'completed' && <CircleCheck size={15} aria-hidden />}{STATUS_LABEL[it.status]}</span>
        )}
        {it.result && <span className="as-score">{num(it.result.score)}/{num(it.result.maxScore)} điểm</span>}
      </div>
      <div className="as-row-coins">
        {it.rewardCoins ? <span className="as-coins" title="Xu dự kiến theo chính sách thưởng hiện tại"><AssignImg path={theme.assets.stats.coins} className="as-coin" placeholder={<span className="as-coin-dot" />} />+{num(it.rewardCoins)} xu</span> : null}
      </div>
      <div className="as-row-cta"><RowActions it={it} preview={preview} resume={resume} /></div>
    </li>
  );
}

/** Danh sách số trang: 1 … (p-1) p (p+1) … N */
export function pageList(cur: number, total: number): (number | '…')[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const set = new Set([1, total, cur - 1, cur, cur + 1].filter((n) => n >= 1 && n <= total));
  if (cur <= 3) [2, 3, 4].forEach((n) => set.add(n));
  if (cur >= total - 2) [total - 1, total - 2, total - 3].forEach((n) => set.add(n));
  const nums = [...set].sort((a, b) => a - b);
  const out: (number | '…')[] = [];
  nums.forEach((n, i) => { if (i && n - nums[i - 1] > 1) out.push('…'); out.push(n); });
  return out;
}

function Pagination({ page, onPage }: { page: AssignmentsPage; onPage: (n: number) => void }) {
  const pages = Math.max(1, Math.ceil(page.total / page.pageSize));
  const from = (page.page - 1) * page.pageSize + 1;
  const to = Math.min(page.total, page.page * page.pageSize);
  return (
    <div className="as-pager">
      <span className="as-pager-info">Hiển thị {num(from)} – {num(to)} trong {num(page.total)} bài</span>
      {pages > 1 && (
        <nav className="as-pages" aria-label="Phân trang">
          <button type="button" className="as-page-btn" aria-label="Trang trước" disabled={page.page <= 1} onClick={() => onPage(page.page - 1)}><ChevronLeft size={18} /></button>
          {pageList(page.page, pages).map((n, i) => n === '…'
            ? <span key={`e${i}`} className="as-page-gap" aria-hidden>…</span>
            : <button key={n} type="button" className={`as-page-btn${n === page.page ? ' is-active' : ''}`} aria-current={n === page.page ? 'page' : undefined} aria-label={`Trang ${n}`} onClick={() => onPage(n)}>{n}</button>)}
          <button type="button" className="as-page-btn" aria-label="Trang sau" disabled={page.page >= pages} onClick={() => onPage(page.page + 1)}><ChevronRight size={18} /></button>
        </nav>
      )}
    </div>
  );
}

/** Skeleton giữ khung bố cục (không nhảy layout khi dữ liệu về). */
export function AssignmentsSkeleton() {
  return (
    <div className="as-page as-skeleton" role="status" aria-label="Đang tải bài tập và kiểm tra">
      <div className="skeleton as-sk-hero" />
      <div className="as-body">
        <div className="as-main">
          <div className="as-stats as-stats--sk">{[0, 1, 2, 3, 4].map((i) => <span key={i} className="skeleton as-sk-stat" />)}</div>
          <div className="skeleton as-sk-tabs" />
          <div className="skeleton as-sk-list" />
        </div>
        <div className="as-side"><div className="skeleton as-sk-side" /><div className="skeleton as-sk-side as-sk-side--sm" /></div>
      </div>
    </div>
  );
}
