import { Link } from 'react-router-dom';
import { ArrowRight, BookOpen, Gamepad2, Store } from 'lucide-react';
import type { Dashboard, Subject, User } from '../api';
import { useTheme } from '../theme/ThemeContext';
import { Img, ThemedIcon } from '../ui/Img';
import { ActivityFeed, Badges, Missions, PointExchange } from './Modules';
import { Card } from './Card';
import { GameCard, GamePreviewAction } from './GameCard';
import { LessonGrid } from './LessonGrid';
import { Leaderboard } from './Leaderboard';
import { StatCards } from './StatCards';

/** Dashboard chỉ hiện preview; danh mục đầy đủ ở trang /cua-hang. */
const SHOP_PREVIEW_MAX = 4;

/** Renderer dashboard dùng chung cho học viên và admin preview. Module nào tắt flag thì không render. */
export function DashboardView({ d, subject, user }: { d: Dashboard; subject: Subject; user?: User }) {
  const { assets } = useTheme();
  const f = subject.features;
  const modules = [
    f.pointExchange && <PointExchange key="ex" d={d} />,
    f.missions && d.missions.length > 0 && <Missions key="mi" missions={d.missions} />,
    f.badges && d.badges.length > 0 && <Badges key="ba" badges={d.badges} />,
  ].filter(Boolean);
  const side = [
    f.leaderboard && <Leaderboard key="lb" board={d.leaderboard} user={user} />,
    f.activity && <ActivityFeed key="ac" items={d.activity} />,
  ].filter(Boolean);

  return (
    <div className="dash">
      <StatCards d={d} shopEnabled={f.shop} />
      <div className={`dash-body${side.length ? '' : ' no-side'}`}>
        <div className="dash-main">
          {f.lessons && (
            <Card id="lessons" title="Bài học trong khóa học" icon={<BookOpen />} action={{ to: '/khoa-hoc', label: 'Xem tất cả bài học' }}>
              <LessonGrid lessons={d.lessons} />
            </Card>
          )}
          {modules.length > 0 && <div className="modules">{modules}</div>}
        </div>
        {side.length > 0 && <div className="dash-side">{side}</div>}
      </div>
      {f.shop && d.shopPreview.length > 0 && (
        <section className="card shop" aria-labelledby="shop-title">
          <div className="card-head shop-head">
            <span className="card-head-icon"><ThemedIcon path={assets.stats.shop} fallback={Store} alt="" /></span>
            <div>
              <h2 id="shop-title">Cửa hàng đổi thưởng</h2>
              <p className="muted small">Dùng xu để mở khóa trò chơi và nhận các phần thưởng thú vị!</p>
            </div>
            <Link to="/cua-hang" className="btn btn--soft"><Gamepad2 size={18} /> Vào Cửa hàng ngay <ArrowRight size={16} /></Link>
          </div>
          <div className="shop-row">
            {assets.shopMascot && <div className="shop-mascot" aria-hidden><Img path={assets.shopMascot} alt="" /></div>}
            <div className="games">
              {d.shopPreview.slice(0, SHOP_PREVIEW_MAX).map((g) => <GameCard key={g.id} game={g} action={<GamePreviewAction game={g} />} />)}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
