import { Link } from 'react-router-dom';
import { ArrowRight, BookOpen, CalendarClock, ChevronRight, CircleCheck, CircleMinus, CircleX, ClipboardCheck, Target, Trophy } from 'lucide-react';
import type { AssignmentsSummary } from '../api/types';
import { num } from '../ui/format';
import { AssignImg } from './AssignImg';
import { dueSoon, formatDue, KIND_LABEL, moduleOn, progressOf } from './resolveAssignments';
import type { ResolvedAssignmentsTheme } from './types';

/**
 * Cột phải: Tiến độ, Bài sắp đến hạn (chỉ khi có cơ chế hạn nộp), Kết quả gần đây, banner khích lệ.
 * Không hiển thị deadline / xu / chứng nhận giả khi hệ thống chưa hỗ trợ.
 */
export function AssignmentSide({ summary, theme, preview, onShowUpcoming, showEx, showTe }: {
  summary?: AssignmentsSummary; theme: ResolvedAssignmentsTheme; preview?: boolean; onShowUpcoming: () => void; showEx: boolean; showTe: boolean;
}) {
  if (!summary) return <aside className="as-side" aria-hidden><div className="skeleton as-sk-side" /><div className="skeleton as-sk-side as-sk-side--sm" /></aside>;
  const showUpcoming = summary.capabilities.deadlines && moduleOn(theme, 'upcoming');
  return (
    <aside className="as-side" aria-label="Tiến độ và kết quả">
      <ProgressCard s={summary} theme={theme} showEx={showEx} showTe={showTe} />
      {showUpcoming && <UpcomingCard s={summary} theme={theme} preview={preview} onShowAll={onShowUpcoming} />}
      {moduleOn(theme, 'recentResults') && <RecentCard s={summary} preview={preview} historyOn={moduleOn(theme, 'history')} />}
      {moduleOn(theme, 'encouragement') && <Encouragement theme={theme} coins={summary.capabilities.coinsLedger} />}
    </aside>
  );
}

function ProgressCard({ s, theme, showEx, showTe }: { s: AssignmentsSummary; theme: ResolvedAssignmentsTheme; showEx: boolean; showTe: boolean }) {
  const p = progressOf(s, { exercises: showEx, tests: showTe });
  const pct = p.percent ?? 0;
  const R = 44, C = 2 * Math.PI * R;
  return (
    <section className="card as-card as-progress" aria-labelledby="as-progress-title">
      <h2 id="as-progress-title" className="as-card-title">
        <span className="as-card-ic" aria-hidden><AssignImg path={theme.assets.stats.progress} placeholder={<Target />} /></span> Tiến độ làm bài
      </h2>
      <div className="as-progress-body">
        <div className="as-ring" role="img" aria-label={p.percent === null ? 'Chưa có bài' : `Đã hoàn thành ${p.percent}%`}>
          <svg viewBox="0 0 100 100" aria-hidden>
            <circle cx="50" cy="50" r={R} className="as-ring-track" />
            <circle cx="50" cy="50" r={R} className="as-ring-bar" strokeDasharray={C} strokeDashoffset={C * (1 - pct / 100)} />
          </svg>
          <b>{p.percent === null ? '—' : `${p.percent}%`}</b>
        </div>
        <dl className="as-progress-list">
          <div><dt>Đã hoàn thành:</dt><dd>{num(p.done)} / {num(p.total)} bài</dd></div>
          {showEx && <div><dt>Bài tập:</dt><dd>{num(s.completed.exercises)} / {num(s.exercises)}</dd></div>}
          {showTe && <div><dt>Kiểm tra:</dt><dd>{num(s.completed.tests)} / {num(s.tests)}</dd></div>}
        </dl>
      </div>
      <span className="as-bar" aria-hidden><span style={{ width: `${pct}%` }} /></span>
    </section>
  );
}

function UpcomingCard({ s, theme, preview, onShowAll }: { s: AssignmentsSummary; theme: ResolvedAssignmentsTheme; preview?: boolean; onShowAll: () => void }) {
  return (
    <section className="card as-card" aria-labelledby="as-up-title">
      <div className="as-card-head">
        <h2 id="as-up-title" className="as-card-title">
          <span className="as-card-ic" aria-hidden><AssignImg path={theme.assets.calendar} placeholder={<CalendarClock />} /></span> Bài sắp đến hạn
        </h2>
        {s.upcoming.length > 0 && <button type="button" className="card-link as-link-btn" onClick={onShowAll}>Xem tất cả <ArrowRight size={15} /></button>}
      </div>
      {s.upcoming.length ? (
        <ul className="as-up-list">
          {s.upcoming.map((it) => {
            const Icon = it.kind === 'test' ? ClipboardCheck : BookOpen;
            const href = it.actions.resume ?? it.actions.start;
            const body = (
              <>
                <span className={`as-up-ic as-up-ic--${it.kind}`} aria-hidden><Icon size={20} /></span>
                <span className="as-up-text">
                  <b>{KIND_LABEL[it.kind]}: {it.title}</b>
                  <span className={dueSoon(it.dueAt!) ? 'is-urgent' : ''}>{formatDue(it.dueAt!)}</span>
                </span>
                <ChevronRight size={18} className="as-up-go" aria-hidden />
              </>
            );
            return <li key={it.id}>{href && !preview ? <Link to={href} className="as-up-item">{body}</Link> : <span className="as-up-item">{body}</span>}</li>;
          })}
        </ul>
      ) : <p className="as-muted">Không có bài nào sắp đến hạn.</p>}
    </section>
  );
}

function RecentCard({ s, preview, historyOn }: { s: AssignmentsSummary; preview?: boolean; historyOn: boolean }) {
  const history = historyOn ? s.links.history : undefined;
  return (
    <section className="card as-card" aria-labelledby="as-recent-title">
      <div className="as-card-head">
        <h2 id="as-recent-title" className="as-card-title"><span className="as-card-ic as-card-ic--chart" aria-hidden><span /><span /><span /></span> Kết quả gần đây</h2>
        {history && (preview ? <span className="card-link">Xem chi tiết <ArrowRight size={15} /></span> : <Link to={history} className="card-link">Xem chi tiết <ArrowRight size={15} /></Link>)}
      </div>
      {s.recent.length ? (
        <ul className="as-recent">
          {s.recent.map((r) => {
            const Icon = r.passed === null ? CircleMinus : r.passed ? CircleCheck : CircleX;
            const text = <><span className="as-recent-title">{KIND_LABEL[r.kind]}: {r.title}</span><b>{num(r.score)} / {num(r.maxScore)}</b></>;
            return (
              <li key={r.id} className={`as-recent-row${r.passed === false ? ' is-fail' : r.passed ? ' is-pass' : ''}`}>
                <Icon size={20} aria-label={r.passed === null ? 'Đã chấm' : r.passed ? 'Đạt' : 'Chưa đạt'} />
                {r.href && historyOn && !preview ? <Link to={r.href} className="as-recent-link" title={new Date(r.at).toLocaleString('vi-VN')}>{text}</Link>
                  : <span className="as-recent-link" title={new Date(r.at).toLocaleString('vi-VN')}>{text}</span>}
              </li>
            );
          })}
        </ul>
      ) : <p className="as-muted">Chưa có kết quả được chấm.</p>}
    </section>
  );
}

/** Banner khích lệ: ảnh encouragement.webp (chữ HTML bên phải) hoặc mascot cúp trên nền xanh. */
function Encouragement({ theme, coins }: { theme: ResolvedAssignmentsTheme; coins: boolean }) {
  const art = theme.assets.encouragement;
  const msg = coins ? 'Làm bài tập & kiểm tra đều đặn để củng cố kiến thức và tích lũy xu nhé!' : 'Làm bài tập & kiểm tra đều đặn để củng cố kiến thức nhé!';
  return (
    <section className={`as-cheer${art ? ' as-cheer--art' : ''}`} aria-label="Lời nhắn khích lệ">
      {art ? (
        <span className="as-cheer-art" aria-hidden><AssignImg path={art} fit="cover" position="0% 50%" /></span>
      ) : (
        <span className="as-cheer-mascot" aria-hidden><AssignImg path={theme.assets.encouragementMascot} placeholder={<Trophy />} /></span>
      )}
      <p>{msg}</p>
    </section>
  );
}
