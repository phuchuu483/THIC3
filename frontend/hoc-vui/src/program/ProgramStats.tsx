import { BookOpen, ClipboardCheck, Layers, PlayCircle, Star, type LucideIcon } from 'lucide-react';
import type { ProgramStats as Stats } from '../api/types';
import { num } from '../ui/format';
import { ProgramImg, useProgramTheme } from './ProgramThemeProvider';

const DEFS: { key: keyof Stats; unit: string; hint: string; icon: LucideIcon }[] = [
  { key: 'subjects', unit: 'môn học', hint: 'Trong khóa học', icon: BookOpen },
  { key: 'lessons', unit: 'bài học', hint: 'Tổng số bài học', icon: Layers },
  { key: 'practices', unit: 'bài thực hành', hint: 'Mô phỏng tình huống', icon: PlayCircle },
  { key: 'tests', unit: 'bài kiểm tra', hint: 'Đánh giá kiến thức', icon: ClipboardCheck },
  { key: 'projects', unit: 'dự án cuối khóa', hint: 'Vận dụng tổng hợp', icon: Star },
];

/** Hàng thống kê: chỉ hiện chỉ số hệ thống có dữ liệu (trường undefined -> ẩn, không hiện số giả). */
export function ProgramStats({ stats }: { stats: Stats }) {
  const pt = useProgramTheme();
  const items = DEFS.filter((d) => typeof stats[d.key] === 'number');
  return (
    <ul className="pc-stats" aria-label="Thống kê khóa học">
      {items.map(({ key, unit, hint, icon: Icon }) => (
        <li key={key} className="pc-stat">
          <span className="pc-stat-ic" aria-hidden>
            <ProgramImg path={pt.assets.stats[key]} placeholder={<Icon strokeWidth={1.8} />} />
          </span>
          <div>
            <strong>{num(stats[key] as number)} {unit}</strong>
            <span>{hint}</span>
          </div>
        </li>
      ))}
    </ul>
  );
}
