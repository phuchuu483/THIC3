import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import {
  AlertTriangle, ArrowLeft, ArrowRight, BookOpen, CheckCircle2, Circle, CircleDot, Clock, Coins, Flag, Gauge, HelpCircle,
  Info, Lightbulb, ListChecks, Loader2, Send, Star, WifiOff, X, XCircle, ZoomIn,
} from 'lucide-react';
import type { AttemptAnswer, AttemptQuestion, AttemptSession } from '../api/types';
import { AssignImg } from '../assignments/AssignImg';
import { BannerTools } from '../layout/PageBanner';
import { assetUrl } from '../theme/assets';
import type { SaveInfo } from './useAttemptSession';
import {
  attemptCounts, attemptTopicIcon, attemptUiIcon, canNavigate, DIFFICULTY_LABEL, formatClock, isAnswered, questionNavState,
} from './resolveAttempt';
import type { ResolvedAttemptTheme } from './types';
import './attempt.css';

const num = (n: number) => n.toLocaleString('vi-VN');

/** Icon 3D của theme (contain) hoặc icon thư viện khi theme không có. */
function UiIcon({ at, k, fallback, className = 'at-ic' }: { at: ResolvedAttemptTheme; k: string; fallback: ReactNode; className?: string }) {
  return <span className={className} aria-hidden><AssignImg path={attemptUiIcon(at, k)} placeholder={fallback} /></span>;
}

// ---------------- Banner ----------------

/**
 * Banner màn hình làm bài: ảnh không chữ (cover) + lớp xanh đậm bên trái cho chữ HTML;
 * nút Quay lại, nhãn chế độ, tên môn, tên bài và thanh tiến độ ĐỘNG (render bằng CSS, không dùng ảnh tiến độ tĩnh).
 */
export function AttemptHero({ theme, image, modeLabel, subjectName, lessonTitle, progress, onBack, backLabel = 'Quay lại', preview, children }: {
  theme: ResolvedAttemptTheme; image?: string; modeLabel?: string; subjectName: string; lessonTitle: string;
  progress?: { label: string; value: number; max: number; text: string } | null;
  onBack?: () => void; backLabel?: string; preview?: boolean; children?: ReactNode;
}) {
  const hero = image ?? theme.assets.hero;
  const pct = progress && progress.max ? Math.round((progress.value / progress.max) * 100) : 0;
  return (
    <header className={`at-hero${hero ? ' at-hero--art' : ''}`} style={{ '--at-hero-pos': theme.assets.heroPosition ?? '60% 40%' } as CSSProperties}>
      {hero && <div className="at-hero-art" aria-hidden><AssignImg path={hero} fit="cover" position="var(--at-hero-pos)" priority /></div>}
      <div className="at-hero-top">
        <button type="button" className="at-back" onClick={onBack} disabled={preview || !onBack}>
          <ArrowLeft size={18} aria-hidden /> {backLabel}
        </button>
      </div>
      <div className="at-hero-body">
        {modeLabel && <span className="at-mode-chip">{modeLabel}</span>}
        <h1>{subjectName}</h1>
        <p className="at-hero-lesson">{modeLabel ? `${modeLabel}: ` : ''}{lessonTitle}</p>
        {progress && (
          <div className="at-hero-progress">
            <span className="at-hero-progress-label">{progress.label}: <b>{progress.text}</b></span>
            <span className="at-bar" role="progressbar" aria-label={progress.label} aria-valuemin={0} aria-valuemax={progress.max} aria-valuenow={progress.value} aria-valuetext={progress.text}>
              <span style={{ width: `${pct}%` }} />
            </span>
          </div>
        )}
        {children}
      </div>
      <BannerTools />
    </header>
  );
}

// ---------------- Navigator ----------------

export function QuestionNavigator({ theme, session, answers, flags, current, open, onGoTo }: {
  theme: ResolvedAttemptTheme; session: AttemptSession; answers: Record<string, AttemptAnswer>; flags: string[]; current: number; open: boolean; onGoTo: (i: number) => void;
}) {
  const listRef = useRef<HTMLOListElement>(null);
  const [expanded, setExpanded] = useState(false);
  const c = attemptCounts(session.questions, answers);
  const review = !open && session.questions.some((q) => q.review);
  useEffect(() => {
    // Câu đang xem tự cuộn vào vùng nhìn của panel (không cuộn cả trang)
    const el = listRef.current?.querySelector<HTMLElement>('[aria-current="step"]');
    const box = listRef.current;
    if (!el || !box) return;
    const top = el.offsetTop - box.offsetTop;
    if (top < box.scrollTop || top + el.offsetHeight > box.scrollTop + box.clientHeight) box.scrollTo({ top: Math.max(0, top - box.clientHeight / 2), behavior: 'auto' });
  }, [current]);
  const id = useId();
  return (
    <nav className={`at-nav at-card${expanded ? ' is-expanded' : ''}`} aria-label="Danh sách câu hỏi">
      <h2 className="at-nav-head">
        <button type="button" className="at-nav-toggle" aria-expanded={expanded} aria-controls={id} onClick={() => setExpanded((v) => !v)}>
          <UiIcon at={theme} k="checklist" fallback={<ListChecks />} />
          <span>Danh sách câu hỏi</span>
          <small className="at-nav-count">{c.answered}/{c.total}</small>
        </button>
      </h2>
      <ol className="at-nav-list" id={id} ref={listRef}>
        {session.questions.map((q, i) => {
          const st = questionNavState(q, i, current, answers);
          const flagged = flags.includes(q.id);
          const result = review ? q.review?.correct : undefined;
          const disabled = open ? !(i === current || canNavigate(session.policy, current, i, session.questions.length)) : false;
          const label = `Câu ${q.order}, ${isAnswered(answers[q.id]) ? 'đã trả lời' : 'chưa trả lời'}${i === current ? ', đang xem' : ''}${flagged ? ', đã đánh dấu' : ''}${result === true ? ', đúng' : result === false ? ', sai' : ''}`;
          return (
            <li key={q.id}>
              <button type="button" className={`at-nav-item is-${st}${flagged ? ' is-flagged' : ''}${result === true ? ' is-correct' : result === false ? ' is-wrong' : ''}`}
                aria-current={i === current ? 'step' : undefined} aria-label={label} disabled={disabled} onClick={() => onGoTo(i)}>
                <span className="at-nav-num">{q.order}</span>
                {flagged && <Flag className="at-nav-flag" size={12} aria-hidden />}
                <span className="at-nav-state" aria-hidden>
                  {result === true ? <CheckCircle2 /> : result === false ? <XCircle /> : st === 'answered' ? <CheckCircle2 /> : st === 'current' ? <CircleDot /> : <Circle />}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
      <div className="at-legend">
        <b>Chú thích:</b>
        <ul>
          <li><span className="at-legend-ic is-answered" aria-hidden><CheckCircle2 size={16} /></span> Đã trả lời</li>
          <li><span className="at-legend-ic is-current" aria-hidden><CircleDot size={16} /></span> Đang làm</li>
          <li><span className="at-legend-ic" aria-hidden><Circle size={16} /></span> Chưa trả lời</li>
          {session.policy.allowFlag && <li><span className="at-legend-ic is-flag" aria-hidden><Flag size={14} /></span> Đánh dấu</li>}
          {review && <li><span className="at-legend-ic is-wrong" aria-hidden><XCircle size={16} /></span> Sai</li>}
        </ul>
      </div>
    </nav>
  );
}

// ---------------- Câu hỏi ----------------

function MediaFigure({ media, onZoom }: { media: NonNullable<AttemptQuestion['media']>; onZoom: () => void }) {
  return (
    <figure className="at-media">
      <button type="button" className="at-media-btn" onClick={onZoom} aria-label={`Phóng to hình: ${media.alt}`}>
        <img src={assetUrl(media.src)} alt={media.alt} width={media.width} height={media.height} loading="lazy" decoding="async" />
        <span className="at-media-zoom" aria-hidden><ZoomIn size={16} /></span>
      </button>
    </figure>
  );
}

export function QuestionCard({ theme, session, question, index, answer, flagged, open, hint, hintBusy, onSelect, onText, onToggleFlag, onHint }: {
  theme: ResolvedAttemptTheme; session: AttemptSession; question: AttemptQuestion; index: number; answer?: AttemptAnswer; flagged: boolean; open: boolean;
  hint?: string; hintBusy?: boolean;
  onSelect: (optionId: string) => void; onText: (v: string) => void; onToggleFlag: () => void; onHint?: () => void;
}) {
  const [zoom, setZoom] = useState(false);
  const titleId = useId();
  const multi = question.type === 'multiple';
  const rv = !open ? question.review : null;
  const pol = session.policy;
  const showHint = open && pol.hints.enabled && theme.modules.hints && question.hasHint && !!onHint;
  const topicIcon = attemptTopicIcon(theme, question.topicKey);
  return (
    <article className="at-qcard at-card" aria-labelledby={titleId}>
      <div className="at-qhead">
        <span className="at-qnum"><HelpCircle size={22} aria-hidden /> Câu {index + 1} / {session.questions.length}</span>
        <span className="at-chip at-chip--green"><UiIcon at={theme} k="book" fallback={<BookOpen />} className="at-chip-ic" />{session.modeLabel}</span>
        {topicIcon && <span className="at-chip at-chip--topic" title="Chủ đề"><AssignImg path={topicIcon} className="at-chip-img" /></span>}
        <span className="at-qhead-gap" />
        {question.difficulty && <span className="at-chip"><UiIcon at={theme} k="difficulty" fallback={<Gauge />} className="at-chip-ic" />Mức độ: <b>{DIFFICULTY_LABEL[question.difficulty]}</b></span>}
        {question.points != null && pol.showMaxScore && <span className="at-chip at-chip--gold"><UiIcon at={theme} k="star" fallback={<Star />} className="at-chip-ic" />{num(question.points)} điểm</span>}
        {pol.allowFlag && open && (
          <button type="button" className={`at-flag${flagged ? ' is-on' : ''}`} aria-pressed={flagged} onClick={onToggleFlag}>
            <Flag size={16} aria-hidden /> {flagged ? 'Đã đánh dấu' : 'Đánh dấu'}
          </button>
        )}
      </div>
      <h2 className="at-qtext" id={titleId}>{question.prompt}</h2>
      {multi && <p className="at-qhelp">Câu có thể có nhiều đáp án đúng – chọn tất cả đáp án phù hợp.</p>}
      <div className={`at-qbody${question.media ? ' has-media' : ''}`}>
        {question.type === 'text' ? (
          <label className="at-text">
            <span className="sr-only">Câu trả lời</span>
            <textarea value={answer?.text ?? ''} onChange={(e) => onText(e.target.value)} readOnly={!open} rows={5} maxLength={2000} placeholder="Nhập câu trả lời…" />
          </label>
        ) : (
          <fieldset className="at-options">
            <legend className="sr-only">{multi ? 'Chọn một hoặc nhiều đáp án' : 'Chọn một đáp án'}</legend>
            {question.options?.map((o) => {
              const checked = !!answer?.optionIds?.includes(o.id);
              const isCorrect = rv?.correctOptionIds?.includes(o.id);
              const cls = `at-option${checked ? ' is-selected' : ''}${rv ? (isCorrect ? ' is-correct' : checked ? ' is-wrong' : '') : ''}`;
              return (
                <label key={o.id} className={cls}>
                  <input type={multi ? 'checkbox' : 'radio'} name={`q-${question.id}`} checked={checked} disabled={!open} onChange={() => onSelect(o.id)} className="sr-only" />
                  <span className="at-option-key" aria-hidden>{o.label}</span>
                  <span className="at-option-text">{o.text}</span>
                  {o.media && <img className="at-option-img" src={assetUrl(o.media.src)} alt={o.media.alt} width={o.media.width} height={o.media.height} loading="lazy" />}
                  {rv && isCorrect && <span className="at-option-mark"><CheckCircle2 size={18} aria-hidden /><span className="sr-only">Đáp án đúng</span></span>}
                  {rv && !isCorrect && checked && <span className="at-option-mark"><XCircle size={18} aria-hidden /><span className="sr-only">Bạn chọn – sai</span></span>}
                </label>
              );
            })}
          </fieldset>
        )}
        {question.media && <MediaFigure media={question.media} onZoom={() => setZoom(true)} />}
      </div>
      {rv?.explanation && (
        <div className="at-explain" role="note">
          <Info size={18} aria-hidden /> <span><b>Giải thích:</b> {rv.explanation}</span>
        </div>
      )}
      {(showHint || hint) && (
        <div className="at-hint-row">
          {showHint && !hint && (
            <button type="button" className="at-hint-btn" onClick={onHint} disabled={hintBusy}>
              <UiIcon at={theme} k="hint" fallback={<Lightbulb />} className="at-chip-ic" />
              Gợi ý {pol.hints.costCoins > 0 && <span className="at-hint-cost">(−{num(pol.hints.costCoins)} xu)</span>}
            </button>
          )}
          {hint && <p className="at-hint" role="status"><Lightbulb size={18} aria-hidden /> <span><b>Gợi ý:</b> {hint}</span></p>}
        </div>
      )}
      {zoom && question.media && (
        <Dialog title="Hình ảnh câu hỏi" onClose={() => setZoom(false)} wide>
          <img className="at-zoom-img" src={assetUrl(question.media.src)} alt={question.media.alt} width={question.media.width} height={question.media.height} />
        </Dialog>
      )}
    </article>
  );
}

// ---------------- Cột phải ----------------

/** Đồng hồ: chỉ khi mode có giới hạn. Tính theo deadline server (remaining()), render riêng mỗi giây. */
export function AttemptTimer({ theme, session, remaining, onExpire }: {
  theme: ResolvedAttemptTheme; session: AttemptSession; remaining: () => number | null; onExpire?: () => void;
}) {
  const [ms, setMs] = useState<number | null>(() => remaining());
  const fired = useRef(false);
  useEffect(() => {
    setMs(remaining());
    if (!session.deadlineAt || session.status !== 'in_progress') return;
    const t = setInterval(() => setMs(remaining()), 1000);
    return () => clearInterval(t);
  }, [remaining, session.deadlineAt, session.status]);
  useEffect(() => {
    if (ms === 0 && !fired.current && session.status === 'in_progress') { fired.current = true; onExpire?.(); }
    if (ms && ms > 0) fired.current = false;
  }, [ms, onExpire, session.status]);
  if (!session.policy.timeLimitSeconds || !session.deadlineAt) {
    return (
      <section className="at-timer at-card is-free" aria-label="Thời gian">
        <UiIcon at={theme} k="timer" fallback={<Clock />} className="at-timer-ic" />
        <div><b>Không giới hạn thời gian</b><small>Chế độ {session.modeLabel.toLowerCase()} – làm theo tốc độ của bạn.</small></div>
      </section>
    );
  }
  const low = ms !== null && ms <= 5 * 60_000;
  const crit = ms !== null && ms <= 60_000;
  const mins = ms === null ? null : Math.ceil(ms / 60_000);
  return (
    <section className={`at-timer at-card${low ? ' is-low' : ''}${crit ? ' is-critical' : ''}`} aria-label="Thời gian còn lại">
      <UiIcon at={theme} k="timer" fallback={<Clock />} className="at-timer-ic" />
      <div>
        <small>Thời gian còn lại</small>
        <strong className="at-clock" role="timer" aria-live="off">{ms === null ? '--:--' : formatClock(ms)}</strong>
      </div>
      {/* Thông báo cho trình đọc màn hình chỉ ở mốc 5 phút / 1 phút (không đọc mỗi giây) */}
      <span className="sr-only" aria-live="polite">{mins === 5 ? 'Còn 5 phút' : mins === 1 ? 'Còn 1 phút' : ''}</span>
    </section>
  );
}

const SAVE_TEXT: Record<SaveInfo['status'], string> = {
  idle: 'Bài làm được tự động lưu', pending: 'Có thay đổi – sắp lưu…', saving: 'Đang lưu…', saved: 'Đã lưu', retrying: 'Lỗi kết nối – đang thử lại…',
  error: 'Chưa lưu được', offline: 'Mất kết nối – sẽ lưu khi có mạng', closed: 'Lượt làm đã đóng',
};

export function SaveIndicator({ save, onRetry }: { save: SaveInfo; onRetry?: () => void }) {
  const bad = save.status === 'error' || save.status === 'offline' || save.status === 'retrying';
  const t = save.savedAt ? new Date(save.savedAt).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) : null;
  return (
    <p className={`at-save is-${save.status}`} role="status" aria-live="polite">
      {save.status === 'saving' || save.status === 'retrying' ? <Loader2 size={16} className="at-spin" aria-hidden />
        : save.status === 'offline' ? <WifiOff size={16} aria-hidden />
        : bad ? <AlertTriangle size={16} aria-hidden /> : <CheckCircle2 size={16} aria-hidden />}
      <span>{SAVE_TEXT[save.status]}{save.status === 'saved' && t ? ` lúc ${t}` : ''}{save.status === 'error' && save.error ? `: ${save.error}` : ''}</span>
      {save.status === 'error' && onRetry && <button type="button" className="at-link" onClick={onRetry}>Thử lại</button>}
    </p>
  );
}

export function AttemptSummary({ theme, session, answers, save, onRetrySave }: {
  theme: ResolvedAttemptTheme; session: AttemptSession; answers: Record<string, AttemptAnswer>; save?: SaveInfo; onRetrySave?: () => void;
}) {
  const c = attemptCounts(session.questions, answers);
  const r = session.policy.reward;
  return (
    <section className="at-summary at-card" aria-labelledby="at-sum-h">
      <h2 id="at-sum-h"><Info size={20} aria-hidden /> Thông tin bài làm</h2>
      <dl>
        <div><dt><UiIcon at={theme} k="checklist" fallback={<ListChecks />} className="at-dl-ic" />Tổng số câu:</dt><dd>{num(c.total)} câu</dd></div>
        <div><dt><UiIcon at={theme} k="answered" fallback={<CheckCircle2 />} className="at-dl-ic" />Đã trả lời:</dt><dd>{num(c.answered)} câu</dd></div>
        <div><dt><UiIcon at={theme} k="unanswered" fallback={<Circle />} className="at-dl-ic" />Chưa trả lời:</dt><dd>{num(c.unanswered)} câu</dd></div>
        {session.maxScore != null && <div><dt><UiIcon at={theme} k="star" fallback={<Star />} className="at-dl-ic" />Điểm tối đa:</dt><dd>{num(session.maxScore)} điểm</dd></div>}
        {r?.potentialCoins != null && (
          <div><dt><UiIcon at={theme} k="coins" fallback={<Coins />} className="at-dl-ic" />Xu có thể nhận:</dt><dd className="at-coin">+{num(r.potentialCoins)} xu</dd></div>
        )}
        {session.subjectProgress && (
          <div><dt><UiIcon at={theme} k="book" fallback={<BookOpen />} className="at-dl-ic" />Tiến độ môn:</dt><dd>{session.subjectProgress.lessonsDone}/{session.subjectProgress.lessonsTotal} bài</dd></div>
        )}
      </dl>
      {r?.condition && r.potentialCoins != null && <p className="at-muted at-cond">Điều kiện nhận xu: {r.condition}.</p>}
      {save && session.status === 'in_progress' && <SaveIndicator save={save} onRetry={onRetrySave} />}
    </section>
  );
}

export function AttemptRules({ theme, rules }: { theme: ResolvedAttemptTheme; rules: string[] }) {
  if (!rules.length || !theme.modules.rules) return null;
  return (
    <section className="at-rules at-card" aria-labelledby="at-rules-h">
      <h2 id="at-rules-h"><UiIcon at={theme} k="notice" fallback={<Info />} className="at-dl-ic" /> Lưu ý</h2>
      <ul>{rules.map((r) => <li key={r}>{r}</li>)}</ul>
    </section>
  );
}

// ---------------- Thanh thao tác + hộp thoại ----------------

export function AttemptFooter({ theme, canPrev, canNext, open, submitting, onPrev, onNext, onSubmit, reviewExit }: {
  theme: ResolvedAttemptTheme; canPrev: boolean; canNext: boolean; open: boolean; submitting?: boolean;
  onPrev: () => void; onNext: () => void; onSubmit: () => void; reviewExit?: ReactNode;
}) {
  return (
    <div className="at-footer" role="group" aria-label="Điều hướng câu hỏi">
      <div className="at-footer-nav">
        <button type="button" className="at-btn at-btn--ghost" onClick={onPrev} disabled={!canPrev}>
          <UiIcon at={theme} k="previous" fallback={<ArrowLeft />} className="at-btn-ic" /> Câu trước
        </button>
        <button type="button" className="at-btn at-btn--primary" onClick={onNext} disabled={!canNext}>
          Câu tiếp theo <UiIcon at={theme} k="next" fallback={<ArrowRight />} className="at-btn-ic" />
        </button>
      </div>
      <div className="at-footer-submit">
        {open ? (
          <button type="button" className="at-btn at-btn--submit" onClick={onSubmit} disabled={submitting}>
            {submitting ? <Loader2 size={20} className="at-spin" aria-hidden /> : <Send size={20} aria-hidden />} {submitting ? 'Đang nộp…' : 'Nộp bài'}
          </button>
        ) : reviewExit}
      </div>
    </div>
  );
}

/** Hộp thoại đơn giản: focus vào nút data-autofocus, Esc để đóng, giữ focus trong hộp thoại. */
export function Dialog({ title, children, footer, onClose, wide }: { title: string; children: ReactNode; footer?: ReactNode; onClose: () => void; wide?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const titleId = useId();
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    const box = ref.current;
    (box?.querySelector<HTMLElement>('[data-autofocus]') ?? box?.querySelector<HTMLElement>('button'))?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.stopPropagation(); onClose(); }
      if (e.key === 'Tab' && box) {
        const f = [...box.querySelectorAll<HTMLElement>('button:not(:disabled), [href], input, textarea, [tabindex]:not([tabindex="-1"])')];
        if (!f.length) return;
        const first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    };
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('keydown', onKey); prev?.focus?.(); };
  }, [onClose]);
  return (
    <div className="at-dialog-scrim" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`at-dialog${wide ? ' at-dialog--wide' : ''}`} role="dialog" aria-modal="true" aria-labelledby={titleId} ref={ref}>
        <div className="at-dialog-head">
          <h2 id={titleId}>{title}</h2>
          <button type="button" className="at-icon-btn" aria-label="Đóng" onClick={onClose}><X size={18} /></button>
        </div>
        <div className="at-dialog-body">{children}</div>
        {footer && <div className="at-dialog-foot">{footer}</div>}
      </div>
    </div>
  );
}

export function SubmitConfirmDialog({ theme, session, answers, submitting, error, onCancel, onConfirm }: {
  theme: ResolvedAttemptTheme; session: AttemptSession; answers: Record<string, AttemptAnswer>; submitting: boolean; error?: string | null; onCancel: () => void; onConfirm: () => void;
}) {
  const c = attemptCounts(session.questions, answers);
  return (
    <Dialog title="Nộp bài?" onClose={submitting ? () => {} : onCancel} footer={<>
      <button type="button" className="at-btn at-btn--ghost" data-autofocus onClick={onCancel} disabled={submitting}>Làm tiếp</button>
      <button type="button" className="at-btn at-btn--submit" onClick={onConfirm} disabled={submitting}>
        {submitting ? <Loader2 size={18} className="at-spin" aria-hidden /> : <Send size={18} aria-hidden />} {submitting ? 'Đang nộp…' : 'Nộp bài'}
      </button>
    </>}>
      <div className="at-confirm">
        {theme.assets.guideMascot && <AssignImg path={theme.assets.guideMascot} className="at-confirm-mascot" />}
        <div>
          {session.policy.showUnansweredOnSubmit && c.unanswered > 0
            ? <p className="at-warn"><AlertTriangle size={18} aria-hidden /> Bạn còn <b>{c.unanswered}</b> câu chưa trả lời. Câu bỏ trống được tính là chưa làm.</p>
            : session.policy.showUnansweredOnSubmit ? <p>Bạn đã trả lời đủ <b>{c.total}</b> câu.</p> : null}
          <p>Sau khi nộp, bạn không thể sửa câu trả lời của lượt này. Hệ thống sẽ chấm điểm và cập nhật xu theo chính sách.</p>
          {error && <p className="at-error" role="alert">{error}</p>}
        </div>
      </div>
    </Dialog>
  );
}

export function HintConfirmDialog({ cost, busy, error, onCancel, onConfirm }: { cost: number; busy: boolean; error?: string | null; onCancel: () => void; onConfirm: () => void }) {
  return (
    <Dialog title="Mở gợi ý?" onClose={busy ? () => {} : onCancel} footer={<>
      <button type="button" className="at-btn at-btn--ghost" data-autofocus onClick={onCancel} disabled={busy}>Hủy</button>
      <button type="button" className="at-btn at-btn--primary" onClick={onConfirm} disabled={busy}>{busy ? 'Đang mở…' : `Dùng ${num(cost)} xu`}</button>
    </>}>
      <p>Mở gợi ý cho câu này sẽ trừ <b>{num(cost)} xu</b> trong ví. Mở lại gợi ý đã mua không mất thêm xu.</p>
      {error && <p className="at-error" role="alert">{error}</p>}
    </Dialog>
  );
}

// ---------------- Toàn màn hình làm bài ----------------

export interface AttemptViewProps {
  theme: ResolvedAttemptTheme;
  session: AttemptSession;
  answers: Record<string, AttemptAnswer>;
  flags: string[];
  current: number;
  open: boolean;
  save?: SaveInfo;
  notice?: string | null;
  onDismissNotice?: () => void;
  remaining: () => number | null;
  onExpire?: () => void;
  onSelect: (qid: string, optionId: string) => void;
  onText: (qid: string, text: string) => void;
  onToggleFlag: (qid: string) => void;
  onGoTo: (i: number) => void;
  onSubmit?: () => void;
  submitting?: boolean;
  onBack?: () => void;
  onRetrySave?: () => void;
  onHint?: (qid: string) => void;
  hintBusy?: boolean;
  reviewExit?: ReactNode;
  preview?: boolean;
  dataNote?: string;
}

/** Renderer dùng chung học sinh + Live Preview Admin (preview: không gọi API, không tạo lượt làm). */
export function AttemptView(p: AttemptViewProps) {
  const { session: s, theme, answers, current, open } = p;
  const q = s.questions[current];
  const c = attemptCounts(s.questions, answers);
  const total = s.questions.length;
  const canPrev = open ? canNavigate(s.policy, current, current - 1, total) : current > 0;
  const canNext = current < total - 1;
  return (
    <div className="at-page">
      <AttemptHero
        theme={theme}
        modeLabel={s.modeLabel}
        subjectName={s.subjectName}
        lessonTitle={s.lessonTitle}
        onBack={p.onBack}
        preview={p.preview}
        progress={{ label: open ? 'Tiến độ làm bài' : 'Đã trả lời', value: c.answered, max: c.total, text: `${c.percent}% (${c.answered} / ${c.total} câu)` }}
      />
      {p.dataNote && <p className="at-note"><Info size={14} aria-hidden /> {p.dataNote}</p>}
      {!open && <p className="at-banner-note" role="status"><Info size={18} aria-hidden /> Bạn đang xem lại lượt đã nộp. {s.questions.some((x) => x.review) ? 'Đáp án đúng được đánh dấu xanh.' : 'Đáp án chưa được công bố.'}</p>}
      {p.notice && (
        <p className="at-banner-note is-warn" role="alert">
          <AlertTriangle size={18} aria-hidden /> <span>{p.notice}</span>
          {p.onDismissNotice && <button type="button" className="at-icon-btn" aria-label="Đóng thông báo" onClick={p.onDismissNotice}><X size={16} /></button>}
        </p>
      )}
      <div className="at-body">
        <QuestionNavigator theme={theme} session={s} answers={answers} flags={p.flags} current={current} open={open} onGoTo={p.onGoTo} />
        <div className="at-main">
          {q ? (
            <QuestionCard
              key={q.id}
              theme={theme}
              session={s}
              question={q}
              index={current}
              answer={answers[q.id]}
              flagged={p.flags.includes(q.id)}
              open={open}
              hint={s.hints?.[q.id]}
              hintBusy={p.hintBusy}
              onSelect={(o) => p.onSelect(q.id, o)}
              onText={(v) => p.onText(q.id, v)}
              onToggleFlag={() => p.onToggleFlag(q.id)}
              onHint={p.onHint ? () => p.onHint!(q.id) : undefined}
            />
          ) : <div className="at-card at-empty">Đề chưa có câu hỏi.</div>}
          <AttemptFooter
            theme={theme}
            canPrev={canPrev}
            canNext={canNext}
            open={open}
            submitting={p.submitting}
            onPrev={() => p.onGoTo(current - 1)}
            onNext={() => p.onGoTo(current + 1)}
            onSubmit={() => p.onSubmit?.()}
            reviewExit={p.reviewExit}
          />
        </div>
        <aside className="at-side" aria-label="Thông tin lượt làm">
          {open && <AttemptTimer theme={theme} session={s} remaining={p.remaining} onExpire={p.onExpire} />}
          <AttemptSummary theme={theme} session={s} answers={answers} save={p.save} onRetrySave={p.onRetrySave} />
          <AttemptRules theme={theme} rules={s.policy.rules} />
          {/* Desktop: nút Nộp bài dưới panel phải (như bố cục mẫu); tablet/mobile nằm trong thanh thao tác */}
          <div className="at-side-submit">
            {open ? (
              <button type="button" className="at-btn at-btn--submit" onClick={() => p.onSubmit?.()} disabled={p.submitting}>
                <Send size={20} aria-hidden /> {p.submitting ? 'Đang nộp…' : 'Nộp bài'}
              </button>
            ) : p.reviewExit}
          </div>
        </aside>
      </div>
    </div>
  );
}

export function AttemptSkeleton() {
  return (
    <div className="at-page" aria-busy="true">
      <div className="skeleton at-sk-hero" />
      <div className="at-body">
        <div className="skeleton at-sk-nav" />
        <div className="at-main"><div className="skeleton at-sk-card" /></div>
        <div className="at-side"><div className="skeleton at-sk-side" /><div className="skeleton at-sk-side" /></div>
      </div>
      <span className="sr-only" role="status">Đang tải bài làm…</span>
    </div>
  );
}
