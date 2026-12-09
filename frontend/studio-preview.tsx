import { useState } from 'react';
import { createPortal } from 'react-dom';
import { Home } from './student';
import type { AdminCourse, HomeData, SubjectUI } from './types';

export function StudioPreview({
  course,
  ui,
  width,
}: {
  course: AdminCourse;
  ui: SubjectUI | null;
  width: number;
}) {
  const [body, setBody] = useState<HTMLElement | null>(null);
  const home: HomeData = {
    course,
    ui,
    calendar: {},
    wrong: [],
    mockPending: false,
    bank: course.total,
    lessons: Array.from({ length: Math.min(6, Math.ceil(course.total / course.size)) }, (_, i) => ({
      number: i + 1,
      count: Math.min(course.size, course.total - i * course.size),
      best: 0,
      completed: false,
      tested: false,
      pending: [],
    })),
    stats: { count: 0, completionPercent: 0, studyHours: 0 },
  };
  return (
    <div className="preview-scroll">
      <iframe
        title={'Dashboard học sinh · ' + course.name}
        width={width}
        height={540}
        src="/ui-preview.html"
        onLoad={(e) => setBody(e.currentTarget.contentDocument?.body ?? null)}
      />
      {body &&
        createPortal(
          <main inert>
            <Home home={home} />
          </main>,
          body
        )}
    </div>
  );
}
