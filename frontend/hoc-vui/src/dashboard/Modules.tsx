import { CheckSquare, Clock, Coins, Medal, Repeat, Square, Target } from 'lucide-react';
import type { Dashboard } from '../api';
import { pickAsset } from '../theme/themePacks';
import { useTheme } from '../theme/ThemeContext';
import { ThemedIcon } from '../ui/Img';
import { num, relDay } from '../ui/format';
import { Card } from './Card';

export function PointExchange({ d }: { d: Dashboard }) {
  const { stats } = useTheme().assets;
  return (
    <Card id="exchange" title="Điểm → Xu" icon={<ThemedIcon path={stats.coins} fallback={Repeat} alt="" />}>
      <p className="muted small">Hoàn thành bài kiểm tra, bài tập để nhận điểm. Điểm sẽ được tự động quy đổi thành xu.</p>
      <div className="exchange-rule">
        <strong>{d.exchange.points} điểm</strong><span>=</span><strong><Coins size={18} className="coin-ic" /> {d.exchange.coins} xu</strong>
      </div>
      {d.lastExchange && (
        <div className="exchange-last">
          <div><span className="muted small">{d.lastExchange.label}</span><strong>{d.lastExchange.score}</strong></div>
          <span aria-hidden>→</span>
          <div className="exchange-got"><span className="muted small">Bạn nhận:</span><strong>+{d.lastExchange.coins} xu</strong></div>
        </div>
      )}
    </Card>
  );
}

export function Missions({ missions }: { missions: Dashboard['missions'] }) {
  const { stats } = useTheme().assets;
  return (
    <Card id="missions" title="Nhiệm vụ ngày" icon={<ThemedIcon path={stats.mission} fallback={Target} alt="" />}>
      <ul className="missions">
        {missions.map((m) => (
          <li key={m.id} className={m.done ? 'done' : ''}>
            {m.done ? <CheckSquare className="check" aria-label="Đã xong" /> : <Square className="check" aria-label="Chưa xong" />}
            <div className="mission-body">
              <span>{m.title}</span>
              {m.progress && (
                <span className="mission-progress">
                  <span className="bar"><span style={{ width: `${Math.min(100, (m.progress.current / m.progress.target) * 100)}%` }} /></span>
                  <small>{m.progress.current}/{m.progress.target} {m.progress.unit}</small>
                </span>
              )}
            </div>
            <span className="coin-text">+{m.rewardCoins} xu</span>
          </li>
        ))}
      </ul>
    </Card>
  );
}

export function Badges({ badges }: { badges: Dashboard['badges'] }) {
  const { assets } = useTheme();
  return (
    <Card id="badges" title="Thành tích & Huy hiệu" icon={<Medal />}>
      <ul className="badges">
        {badges.map((b) => (
          <li key={b.id} className={b.earned ? '' : 'locked'}>
            <ThemedIcon path={pickAsset(assets.badges, b.iconKey)} fallback={Medal} alt={b.earned ? `Huy hiệu ${b.title}` : `Chưa đạt: ${b.title}`} />
            <span>{b.title}</span>
          </li>
        ))}
      </ul>
    </Card>
  );
}

export function ActivityFeed({ items }: { items: Dashboard['activity'] }) {
  return (
    <Card id="activity" title="Hoạt động gần đây" icon={<Clock />}>
      {items.length ? (
        <ul className="activity">
          {items.map((a) => (
            <li key={a.id}>
              <span className="activity-ic">{a.kind === 'mission' ? <Clock size={18} /> : <CheckSquare size={18} />}</span>
              <div><strong>{a.title}</strong><span className="muted small">{relDay(a.at)}</span></div>
              <span className="coin-text">+{num(a.coins)} xu</span>
            </li>
          ))}
        </ul>
      ) : <p className="muted">Chưa có hoạt động.</p>}
    </Card>
  );
}
