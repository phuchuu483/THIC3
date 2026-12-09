import { Link } from 'react-router-dom';
import { ArrowRight, Award, CheckSquare, Coins, Medal, Play, Square, Target, TrendingUp } from 'lucide-react';
import type { Mission, ProgramAchievement, ProgramCertificate, ProgramContinue, ProgramProgressSummary } from '../api/types';
import { hours, num } from '../ui/format';
import { ProgramImg, useProgramTheme } from './ProgramThemeProvider';

function PanelHead({ id, icon, title, action }: { id: string; icon: React.ReactNode; title: string; action?: React.ReactNode }) {
  return (
    <div className="pc-panel-head">
      <span className="pc-panel-ic" aria-hidden>{icon}</span>
      <h2 id={id}>{title}</h2>
      {action}
    </div>
  );
}

/** Vòng tròn tiến độ SVG. */
export function ProgressRing({ percent, size = 112 }: { percent: number; size?: number }) {
  const r = 44, c = 2 * Math.PI * r;
  return (
    <div className="pc-ring" style={{ width: size, height: size }} role="img" aria-label={`Hoàn thành ${percent}% khóa học`}>
      <svg viewBox="0 0 100 100" aria-hidden>
        <circle cx="50" cy="50" r={r} className="pc-ring-track" />
        <circle cx="50" cy="50" r={r} className="pc-ring-value" strokeDasharray={`${(c * percent) / 100} ${c}`} />
      </svg>
      <strong>{percent}%</strong>
    </div>
  );
}

/** Tiến độ toàn ngành: % bài hoàn thành, số môn hoàn thành (riêng), tổng bài, thời gian học (nếu có), Tiếp tục học. */
export function ProgramProgress({ p, cont, continueHref, onContinue, returnTo, preview }: {
  p: ProgramProgressSummary; cont: ProgramContinue | null; continueHref?: string; onContinue?: () => void;
  /** Trang Khóa học hiện tại: màn hình bài học quay lại đây. */
  returnTo?: string; preview?: boolean;
}) {
  const pt = useProgramTheme();
  return (
    <section className="pc-panel pc-progress" aria-labelledby="pc-progress-title">
      <PanelHead id="pc-progress-title" title="Tiến độ khóa học" icon={<ProgramImg path={pt.assets.stats.progress} placeholder={<TrendingUp />} />} />
      {p.lessonsTotal === 0 ? (
        <p className="pc-muted">Chưa có bài học nào trong ngành để tính tiến độ.</p>
      ) : (
        <div className="pc-progress-body">
          <ProgressRing percent={p.percent} />
          <dl>
            <div><dt>Đã hoàn thành:</dt><dd>{p.subjectsCompleted} / {p.subjectsTotal} môn học</dd></div>
            <div><dt>Bài đã học xong:</dt><dd>{num(p.lessonsDone)} / {num(p.lessonsTotal)} bài</dd></div>
            {p.studyMinutes != null && <div><dt>Thời gian học:</dt><dd>{hours(p.studyMinutes)}</dd></div>}
          </dl>
        </div>
      )}
      <span className="pc-bar pc-bar--lg" aria-hidden><span style={{ width: `${p.percent}%` }} /></span>
      {cont ? (
        preview ? (
          <span className="btn btn--primary pc-continue"><Play size={16} fill="currentColor" /> Tiếp tục học</span>
        ) : (
          <Link to={continueHref ?? cont.href} state={returnTo ? { from: returnTo } : undefined} className="btn btn--primary pc-continue" onClick={onContinue} title={`${cont.subjectName} · ${cont.lessonTitle}`}>
            <Play size={16} fill="currentColor" /> Tiếp tục học
          </Link>
        )
      ) : (
        <p className="pc-muted pc-center">{p.lessonsTotal && p.percent === 100 ? 'Bạn đã hoàn thành toàn bộ bài học 🎉' : 'Chưa có bài học khả dụng.'}</p>
      )}
      {cont && <small className="pc-muted pc-center pc-continue-hint">{cont.subjectName} · {cont.lessonTitle}</small>}
    </section>
  );
}

export function CourseAchievements({ items, allHref, max = 4 }: { items: ProgramAchievement[]; allHref?: string; max?: number }) {
  const pt = useProgramTheme();
  return (
    <section className="pc-panel" aria-labelledby="pc-ach-title">
      <PanelHead
        id="pc-ach-title"
        title="Thành tích trong khóa học"
        icon={<ProgramImg path={pt.assets.stats.achievements} placeholder={<Medal />} />}
        action={allHref ? <Link to={allHref} className="pc-link">Xem tất cả <ArrowRight size={14} /></Link> : undefined}
      />
      {items.length ? (
        <ul className="pc-badges">
          {items.slice(0, max).map((b) => (
            <li key={b.id} className={b.earned ? 'is-earned' : 'is-locked'}>
              <span className="pc-badge-ic"><ProgramImg path={pt.assets.badges[b.iconKey]} alt="" placeholder={<Award />} /></span>
              <span>{b.title}</span>
              <span className="sr-only">{b.earned ? '(đã đạt)' : '(chưa đạt)'}</span>
            </li>
          ))}
        </ul>
      ) : <p className="pc-muted">Chưa có thành tích cho ngành này.</p>}
    </section>
  );
}

/** Nhiệm vụ: chỉ hiển thị trạng thái do service nhiệm vụ trả. Thưởng xu được server cấp (idempotent), client không có nút nhận. */
export function CourseMissions({ items }: { items: Mission[] }) {
  const pt = useProgramTheme();
  return (
    <section className="pc-panel" aria-labelledby="pc-mis-title">
      <PanelHead id="pc-mis-title" title="Nhiệm vụ khóa học" icon={<ProgramImg path={pt.assets.stats.missions} placeholder={<Target />} />} />
      {items.length ? (
        <ul className="pc-missions">
          {items.map((m) => (
            <li key={m.id} className={m.done ? 'is-done' : ''}>
              {m.done ? <CheckSquare className="pc-check" aria-hidden /> : <Square className="pc-check" aria-hidden />}
              <span>{m.title}<span className="sr-only">{m.done ? ' (đã hoàn thành)' : ' (chưa hoàn thành)'}</span></span>
              <b className="pc-coin">
                <ProgramImg path={pt.assets.stats.coins} className="pc-coin-ic" placeholder={<Coins size={16} />} />+{num(m.rewardCoins)} xu
              </b>
            </li>
          ))}
        </ul>
      ) : <p className="pc-muted">Hôm nay chưa có nhiệm vụ.</p>}
    </section>
  );
}

const CERT_LABEL: Record<ProgramCertificate['status'], string | null> = {
  not_available: 'Minh họa · hệ thống chưa phát hành chứng nhận',
  locked: 'Chưa đủ điều kiện',
  eligible: 'Đủ điều kiện nhận',
  issued: 'Đã cấp',
};

/** Chứng nhận hoàn thành ngành (nội bộ Học Vui, không phải chứng chỉ nghề nghiệp được công nhận bên ngoài). */
export function CertificatePanel({ cert }: { cert: ProgramCertificate }) {
  const pt = useProgramTheme();
  return (
    <section className={`pc-panel pc-cert pc-cert--${cert.status}`} aria-labelledby="pc-cert-title">
      {pt.assets.certificateMascot && <span className="pc-cert-mascot" aria-hidden><ProgramImg path={pt.assets.certificateMascot} /></span>}
      <div className="pc-cert-text">
        <h2 id="pc-cert-title">{cert.title}</h2>
        <p>{cert.description}</p>
        {CERT_LABEL[cert.status] && <span className="pc-cert-chip">{CERT_LABEL[cert.status]}</span>}
        {cert.status === 'issued' && cert.href && <a className="btn btn--soft btn--sm" href={cert.href}>Xem chứng nhận</a>}
      </div>
      <span className="pc-cert-art" aria-hidden><ProgramImg path={pt.assets.certificateArt} placeholder={<Award />} /></span>
    </section>
  );
}
