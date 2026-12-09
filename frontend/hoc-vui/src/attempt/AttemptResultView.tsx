import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BookOpen, CheckCircle2, Circle, Clock, Coins, Eye, Home, Info, Lock, Play, RotateCcw, Star, Target, XCircle } from 'lucide-react';
import type { AttemptEntry, AttemptMode, AttemptResult } from '../api/types';
import { AssignImg } from '../assignments/AssignImg';
import { AttemptHero } from './AttemptView';
import { attemptCover, attemptUiIcon, formatDuration } from './resolveAttempt';
import type { ResolvedAttemptTheme } from './types';
import './attempt.css';

const num = (n: number) => n.toLocaleString('vi-VN');

function Tile({ icon, label, value, tone }: { icon: ReactNode; label: string; value: ReactNode; tone?: 'green' | 'red' | 'gold' }) {
  return (
    <li className={`at-tile${tone ? ` is-${tone}` : ''}`}>
      <span className="at-tile-ic" aria-hidden>{icon}</span>
      <span className="at-tile-text"><strong>{value}</strong><small>{label}</small></span>
    </li>
  );
}

/** Link nội bộ trong app; preview -> span (không điều hướng). */
function Act({ to, preview, className, children }: { to: string; preview?: boolean; className: string; children: ReactNode }) {
  return preview ? <span className={className}>{children}</span> : <Link to={to} className={className}>{children}</Link>;
}

/**
 * Màn hình kết quả: banner result-hero, mascot cúp (đạt / không có ngưỡng) hoặc mèo suy nghĩ (chưa đạt),
 * điểm + đúng/sai/bỏ qua (chỉ khi server cho phép), thời gian, xu THỰC NHẬN theo ledger, tiến độ môn, hành động hợp lệ.
 */
export function AttemptResultView({ theme, r, onBack, preview, dataNote }: { theme: ResolvedAttemptTheme; r: AttemptResult; onBack?: () => void; preview?: boolean; dataNote?: string }) {
  const pending = r.status === 'pending';
  const failed = r.passed === false;
  const mascot = failed || pending ? theme.assets.supportMascot : theme.assets.resultMascot;
  const pct = r.score != null && r.maxScore ? Math.round((r.score / r.maxScore) * 100) : null;
  const sp = r.subjectProgress;
  const spPct = sp && sp.lessonsTotal ? Math.round((sp.lessonsDone / sp.lessonsTotal) * 100) : 0;
  const ic = (k: string, fb: ReactNode) => <AssignImg path={attemptUiIcon(theme, k)} placeholder={fb} />;
  const title = pending ? 'Đã nộp bài – chờ công bố kết quả' : failed ? 'Chưa đạt lần này' : r.passed ? 'Chúc mừng, bạn đã đạt!' : 'Hoàn thành bài làm!';
  const message = pending ? 'Điểm và đáp án sẽ hiển thị khi giáo viên/hệ thống công bố.'
    : failed ? 'Không sao cả – xem lại các câu sai, ôn thêm một chút rồi thử lại ở lượt sau nhé.'
    : 'Bài làm đã được ghi nhận. Tiếp tục giữ nhịp học nhé!';
  return (
    <div className="at-page at-result">
      <AttemptHero theme={theme} image={theme.assets.resultHero ?? theme.assets.hero} modeLabel={r.modeLabel} subjectName={r.subjectName} lessonTitle={r.lessonTitle} onBack={onBack} preview={preview} backLabel="Quay lại" />
      {dataNote && <p className="at-note"><Info size={14} aria-hidden /> {dataNote}</p>}
      <section className="at-result-card at-card" aria-labelledby="at-res-h">
        {mascot && <div className="at-result-mascot" aria-hidden><AssignImg path={mascot} /></div>}
        <div className="at-result-main">
          <h2 id="at-res-h">{title}</h2>
          <p className="at-muted">{message}</p>
          {r.score != null && r.maxScore != null && (
            <p className="at-score" aria-label={`Điểm ${r.score} trên ${r.maxScore}`}>
              <strong>{num(r.score)}</strong><span>/ {num(r.maxScore)} điểm</span>
              {pct != null && <em>{pct}%</em>}
              {r.passed != null && <span className={`at-pass${r.passed ? ' is-pass' : ' is-fail'}`}>{r.passed ? 'Đạt' : 'Chưa đạt'}</span>}
            </p>
          )}
          <ul className="at-tiles">
            {r.correct != null && <Tile icon={<CheckCircle2 />} label="Câu đúng" value={num(r.correct)} tone="green" />}
            {r.wrong != null && <Tile icon={<XCircle />} label="Câu sai" value={num(r.wrong)} tone="red" />}
            {r.skipped != null && <Tile icon={<Circle />} label="Bỏ qua" value={num(r.skipped)} />}
            <Tile icon={ic('timer', <Clock />)} label="Thời gian làm" value={formatDuration(r.durationSeconds)} />
            <Tile icon={ic('coins', <Coins />)} label="Xu thực nhận" value={`${r.coinsAwarded > 0 ? '+' : ''}${num(r.coinsAwarded)} xu`} tone="gold" />
          </ul>
          {r.coinsNote && <p className="at-muted at-coins-note">{r.coinsNote}</p>}
          {sp && (
            <div className="at-subject-progress">
              <span><BookOpen size={16} aria-hidden /> Tiến độ môn: <b>{sp.lessonsDone}/{sp.lessonsTotal} bài</b> hoàn thành</span>
              <span className="at-bar" role="progressbar" aria-label="Tiến độ môn học" aria-valuemin={0} aria-valuemax={sp.lessonsTotal} aria-valuenow={sp.lessonsDone}><span style={{ width: `${spPct}%` }} /></span>
            </div>
          )}
          <div className="at-result-actions">
            {r.actions.review && <Act to={r.actions.review} preview={preview} className="at-btn at-btn--ghost"><Eye size={18} aria-hidden /> Xem lại</Act>}
            {r.actions.wrongAnswers && <Act to={r.actions.wrongAnswers} preview={preview} className="at-btn at-btn--ghost"><Target size={18} aria-hidden /> Ôn câu sai</Act>}
            {r.actions.retry && <Act to={r.actions.retry} preview={preview} className="at-btn at-btn--ghost"><RotateCcw size={18} aria-hidden /> Làm lại</Act>}
            {r.actions.nextLesson && <Act to={r.actions.nextLesson.href} preview={preview} className="at-btn at-btn--primary">Bài tiếp theo: {r.actions.nextLesson.title} <ArrowRight size={18} aria-hidden /></Act>}
            {r.actions.course && <Act to={r.actions.course} preview={preview} className={`at-btn ${r.actions.nextLesson ? 'at-btn--ghost' : 'at-btn--primary'}`}><Home size={18} aria-hidden /> Quay về khóa học</Act>}
          </div>
        </div>
      </section>
    </div>
  );
}

const fmtLimit = (s: number | null) => (s ? `${Math.round(s / 60)} phút` : 'Không giới hạn');

/**
 * Chọn chế độ / xác nhận bắt đầu. Không tự bắt đầu Kiểm tra/Thi thử có tính giờ: đồng hồ chỉ chạy khi bấm "Bắt đầu".
 * Tiến độ ở đây là tiến độ MÔN (số bài), khác tiến độ lượt làm.
 */
export function AttemptEntryView({ theme, entry, focus, notice, busy, error, onStart, onOpen, onReview, onBack, preview }: {
  theme: ResolvedAttemptTheme; entry: AttemptEntry; focus?: AttemptMode | null; notice?: string | null; busy?: AttemptMode | null; error?: string | null;
  onStart: (m: AttemptMode) => void; onOpen: (id: string) => void; onReview: (id: string) => void; onBack?: () => void; preview?: boolean;
}) {
  const sp = entry.subjectProgress;
  const cover = attemptCover(theme, entry.topicKey);
  const modes = focus ? [...entry.modes].sort((a, b) => (a.mode === focus ? -1 : b.mode === focus ? 1 : 0)) : entry.modes;
  return (
    <div className="at-page at-entry">
      <AttemptHero theme={theme} subjectName={entry.subjectName} lessonTitle={entry.lessonTitle} onBack={onBack} preview={preview}
        progress={{ label: 'Tiến độ môn học', value: sp.lessonsDone, max: sp.lessonsTotal, text: `${sp.lessonsDone} / ${sp.lessonsTotal} bài hoàn thành` }} />
      {notice && <p className="at-banner-note is-warn" role="status"><Info size={18} aria-hidden /> {notice}</p>}
      {error && <p className="at-banner-note is-warn" role="alert"><Info size={18} aria-hidden /> {error}</p>}
      <div className="at-entry-body">
        <section className="at-entry-modes" aria-label="Chọn chế độ làm bài">
          {cover && <div className="at-entry-cover" aria-hidden><AssignImg path={cover} fit="cover" /></div>}
          <ul>
            {modes.map((m) => (
              <li key={m.mode} className={`at-mode at-card${focus === m.mode ? ' is-focus' : ''}`}>
                <div className="at-mode-head">
                  <span className="at-mode-chip">{m.label}</span>
                  {m.activeAttemptId && <span className="at-chip at-chip--green">Đang làm dở</span>}
                </div>
                <p>{m.description}</p>
                <dl className="at-mode-facts">
                  <div><dt><ListIcon theme={theme} /> Số câu</dt><dd>{m.questionCount ? `${m.questionCount} câu` : '—'}</dd></div>
                  <div><dt><AssignImg path={attemptUiIcon(theme, 'timer')} className="at-fact-ic" placeholder={<Clock size={16} />} /> Thời gian</dt><dd>{fmtLimit(m.timeLimitSeconds)}</dd></div>
                  {m.rewardCoins != null && <div><dt><AssignImg path={attemptUiIcon(theme, 'coins')} className="at-fact-ic" placeholder={<Coins size={16} />} /> Xu tối đa</dt><dd className="at-coin">+{m.rewardCoins} xu</dd></div>}
                </dl>
                {m.timeLimitSeconds && !m.activeAttemptId && m.canStart && <p className="at-muted at-mode-warn">Đồng hồ bắt đầu chạy khi bạn bấm “Bắt đầu” và không dừng khi rời trang.</p>}
                <div className="at-mode-actions">
                  {m.activeAttemptId ? (
                    <button type="button" className="at-btn at-btn--primary" disabled={preview} onClick={() => onOpen(m.activeAttemptId!)}><Play size={16} aria-hidden /> Tiếp tục làm bài</button>
                  ) : m.canStart ? (
                    <button type="button" className="at-btn at-btn--primary" disabled={preview || !!busy} onClick={() => onStart(m.mode)}>
                      <Play size={16} aria-hidden /> {busy === m.mode ? 'Đang mở…' : m.lastSubmittedAttemptId ? 'Làm lại' : 'Bắt đầu'}
                    </button>
                  ) : (
                    <span className="at-locked"><Lock size={16} aria-hidden /> {m.lockedReason ?? 'Chưa mở'}</span>
                  )}
                  {m.lastSubmittedAttemptId && (
                    <button type="button" className="at-btn at-btn--ghost" disabled={preview} onClick={() => onReview(m.lastSubmittedAttemptId!)}><Star size={16} aria-hidden /> Kết quả gần nhất</button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </section>
        <aside className="at-entry-guide at-card">
          {theme.assets.guideMascot && <AssignImg path={theme.assets.guideMascot} className="at-entry-mascot" />}
          <h2>Trước khi bắt đầu</h2>
          <ul>
            <li>Bài tập: luyện tập, không tính giờ, được làm lại.</li>
            <li>Kiểm tra: tính giờ theo máy chủ, tự nộp khi hết giờ.</li>
            <li>Bài làm được tự động lưu – có thể rời trang và quay lại đúng câu.</li>
          </ul>
        </aside>
      </div>
    </div>
  );
}

function ListIcon({ theme }: { theme: ResolvedAttemptTheme }) {
  return <AssignImg path={attemptUiIcon(theme, 'checklist')} className="at-fact-ic" placeholder={<BookOpen size={16} />} />;
}
