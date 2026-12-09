import { Link } from 'react-router-dom';
import { BookOpen, Play, RotateCcw } from 'lucide-react';
import type { Lesson } from '../api';
import { pickAsset } from '../theme/themePacks';
import { useTheme } from '../theme/ThemeContext';
import { Img, ThemedIcon } from '../ui/Img';

const STATUS: Record<Lesson['status'], { text: string; cta: string; Icon: typeof Play; variant: string }> = {
  done: { text: 'Đã làm', cta: 'Xem lại', Icon: RotateCcw, variant: 'ghost' },
  in_progress: { text: 'Đang làm', cta: 'Tiếp tục', Icon: Play, variant: 'soft' },
  not_started: { text: 'Chưa làm', cta: 'Làm bài', Icon: Play, variant: 'primary' },
};

export function LessonGrid({ lessons }: { lessons: Lesson[] }) {
  const { assets } = useTheme();
  if (!lessons.length) {
    return (
      <div className="empty">
        <Img path={assets.emptyState} alt="" />
        <p>Môn học chưa có bài học nào.</p>
      </div>
    );
  }
  return (
    <ol className="lessons">
      {lessons.map((l) => {
        const s = STATUS[l.status];
        return (
          <li key={l.id} className="lesson">
            <span className="lesson-no">{l.order}</span>
            <ThemedIcon path={pickAsset(assets.lessons, l.iconKey) ?? assets.lessonFallback} fallback={BookOpen} alt="" className="lesson-icon" />
            <h3>{l.title}</h3>
            <p className="muted small">{l.questionCount} câu · {s.text}</p>
            <div className="progress" role="progressbar" aria-valuenow={l.progress} aria-valuemin={0} aria-valuemax={100} aria-label={`Tiến độ ${l.title}`}>
              <span style={{ width: `${l.progress}%` }} />
              <em>{l.progress}%</em>
            </div>
            <Link to={l.href} className={`btn btn--${s.variant} btn--sm`}><s.Icon size={14} /> {s.cta}</Link>
          </li>
        );
      })}
    </ol>
  );
}
