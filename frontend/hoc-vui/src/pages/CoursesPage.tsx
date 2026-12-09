import { BookOpen } from 'lucide-react';
import { Card } from '../dashboard/Card';
import { LessonGrid } from '../dashboard/LessonGrid';
import { useDashboard } from '../layout/Layout';
import { ErrorBox, Loading } from '../ui/States';

export function CoursesPage() {
  const { dashboard, error, reload } = useDashboard();
  if (error) return <ErrorBox error={error} onRetry={reload} />;
  if (!dashboard) return <Loading />;
  const done = dashboard.lessons.filter((l) => l.status === 'done').length;
  return (
    <div className="page">
      <Card id="all-lessons" title={`Tất cả bài học (${done}/${dashboard.lessons.length} đã hoàn thành)`} icon={<BookOpen />}>
        <LessonGrid lessons={dashboard.lessons} />
      </Card>
    </div>
  );
}
