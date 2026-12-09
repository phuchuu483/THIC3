import { useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, Lock, Play, RotateCcw } from 'lucide-react';
import type { ProgramSubject } from '../api/types';
import { subjectIconPath } from '../theme/subjectIcons';
import { Img } from '../ui/Img';
import { ProgramImg, useProgramTheme } from './ProgramThemeProvider';
import { subjectArt } from './resolveProgramTheme';

const PAGE = 9;

export interface SubjectNav {
  /** Đồng bộ môn hiện tại (ví xu, theme) trước khi mở bài học. */
  onOpen?: (subjectId: string) => void;
  /** Trang Khóa học hiện tại: màn hình bài học quay lại đây (state.from). */
  returnTo?: string;
  /** Môn không còn bài để mở (hiếm) -> về tab Lộ trình học của ngành, không rời trang Khóa học. */
  fallbackHref: string;
}

/** Bài mở khi bấm nút của thẻ môn: bài nên học tiếp > bài đầu (Ôn tập) > Lộ trình học. Không bao giờ là trang môn '/'. */
export function subjectEntryHref(s: ProgramSubject, fallbackHref: string): string {
  return s.nextLesson?.href ?? s.lessons[0]?.href ?? fallbackHref;
}

/** state cho Link sang màn hình bài học để nút Quay lại / kết quả trả về trang Khóa học. */
export const returnState = (returnTo?: string) => (returnTo ? { from: returnTo } : undefined);

/** Lưới môn: 3 cột desktop, 2 tablet, 1 mobile. Nhiều môn -> tải dần theo trang 9 môn. */
export function SubjectCardGrid({ subjects, nav }: { subjects: ProgramSubject[]; nav: SubjectNav }) {
  const [limit, setLimit] = useState(PAGE);
  if (!subjects.length) {
    return (
      <div className="pc-empty" role="status">
        <BookOpen aria-hidden />
        <p><b>Ngành này chưa có môn học khả dụng.</b><br />Môn học sẽ xuất hiện khi được xuất bản và bạn có quyền truy cập.</p>
      </div>
    );
  }
  const shown = subjects.slice(0, limit);
  return (
    <>
      <ul className="pc-grid">
        {shown.map((s) => <li key={s.id}><SubjectCard s={s} nav={nav} /></li>)}
      </ul>
      {subjects.length > limit && (
        <div className="pc-more">
          <button type="button" className="btn btn--ghost" onClick={() => setLimit((n) => n + PAGE)}>
            Xem thêm môn học ({subjects.length - limit})
          </button>
        </div>
      )}
    </>
  );
}

const ACTION = {
  not_started: { label: 'Vào học', icon: Play },
  in_progress: { label: 'Tiếp tục học', icon: Play },
  completed: { label: 'Ôn tập', icon: RotateCcw },
} as const;

const STATUS = { not_started: 'Chưa bắt đầu', in_progress: 'Đang học', completed: 'Đã hoàn thành' } as const;

export function SubjectCard({ s, nav }: { s: ProgramSubject; nav: SubjectNav }) {
  const pt = useProgramTheme();
  const art = subjectArt(pt, s);
  const locked = s.access === 'locked';
  const a = ACTION[s.status];
  const fallbackIcon = <Img path={subjectIconPath(s.iconKey)} alt="" />;
  return (
    <article className={`pc-card${locked ? ' is-locked' : ''}`} aria-labelledby={`pc-s-${s.id}`}>
      <div className="pc-cover">
        <ProgramImg path={art.cover} fit="cover" position={art.position} placeholder={<span className="pc-cover-ph" aria-hidden />} />
        <span className={`pc-status pc-status--${s.status}`}>{locked ? 'Chưa mở' : STATUS[s.status]}</span>
      </div>
      <div className="pc-card-body">
        <div className="pc-card-title">
          <span className="pc-card-icon" aria-hidden>
            <ProgramImg path={art.icon} placeholder={fallbackIcon} />
          </span>
          <h3 id={`pc-s-${s.id}`}>{s.name}</h3>
        </div>
        {s.description && <p className="pc-card-desc">{s.description}</p>}
        <div className="pc-card-progress">
          <span className="pc-bar" role="progressbar" aria-label={`Tiến độ ${s.name}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={s.progress}>
            <span style={{ width: `${s.progress}%` }} />
          </span>
          <b>{s.progress}%</b>
        </div>
        <small className="pc-card-meta">{s.lessonsTotal ? `${s.lessonsDone}/${s.lessonsTotal} bài hoàn thành` : 'Chưa có bài học'}</small>
        {locked ? (
          <button type="button" className="btn btn--soft btn--sm pc-card-btn" disabled><Lock size={15} /> Chưa mở</button>
        ) : (
          <Link to={subjectEntryHref(s, nav.fallbackHref)} state={returnState(nav.returnTo)} className="btn btn--primary btn--sm pc-card-btn" onClick={() => nav.onOpen?.(s.id)} aria-label={`${a.label}: ${s.name}`}>
            <a.icon size={15} fill="currentColor" /> {a.label}
          </Link>
        )}
      </div>
    </article>
  );
}
