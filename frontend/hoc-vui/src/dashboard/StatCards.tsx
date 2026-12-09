import { Link } from 'react-router-dom';
import { ChevronRight, Clock, Coins, Flame, Repeat, Award } from 'lucide-react';
import type { Dashboard } from '../api';
import { useTheme } from '../theme/ThemeContext';
import { ThemedIcon } from '../ui/Img';
import { hours, num } from '../ui/format';

export function StatCards({ d, shopEnabled }: { d: Dashboard; shopEnabled: boolean }) {
  const { stats } = useTheme().assets;
  return (
    <div className="stats">
      <div className="stat stat--coins">
        <ThemedIcon path={stats.coins} fallback={Coins} alt="" />
        <div><span>Số xu hiện có</span><strong>{num(d.coins)} xu</strong></div>
        {shopEnabled && <Link to="/cua-hang" className="stat-go" aria-label="Đến cửa hàng"><ChevronRight /></Link>}
      </div>
      <div className="stat">
        <ThemedIcon path={stats.points} fallback={Award} alt="" />
        <div><span>Tổng điểm đã nhận</span><strong>{num(d.points)} điểm</strong></div>
      </div>
      <div className="stat">
        <ThemedIcon path={stats.exchange} fallback={Repeat} alt="" />
        <div><span>Quy đổi điểm → xu</span><strong>{d.exchange.points} điểm = {d.exchange.coins} xu</strong></div>
      </div>
      <div className="stat">
        <ThemedIcon path={stats.streak} fallback={Flame} alt="" />
        <div><span>Chuỗi học (Streak)</span><strong className="hot">{d.streakDays} ngày liên tiếp</strong></div>
      </div>
      <div className="stat">
        <ThemedIcon path={stats.clock} fallback={Clock} alt="" />
        <div><span>Thời gian học hôm nay</span><strong>{hours(d.studyMinutesToday)}</strong></div>
      </div>
    </div>
  );
}
