import { Crown, Trophy } from 'lucide-react';
import type { Dashboard, User as Me } from '../api';
import { useTheme } from '../theme/ThemeContext';
import { AvatarImg, ThemedIcon } from '../ui/Img';
import { num } from '../ui/format';
import { Card } from './Card';

export function Leaderboard({ board, user }: { board: Dashboard['leaderboard']; user?: Me }) {
  const { assets } = useTheme();
  // Thứ tự hiển thị bục: hạng 2 – 1 – 3
  const podium = [2, 1, 3].map((r) => board.top.find((e) => e.rank === r)).filter(Boolean) as Dashboard['leaderboard']['top'];
  const avatar = (rank: number, url?: string | null) => <AvatarImg url={url} path={assets.rankAvatars?.[rank - 1] ?? assets.defaultAvatar} />;
  // Nhãn đúng đại lượng xếp hạng (không phải số dư ví)
  const unit = board.metric === 'points' ? 'điểm' : 'xu';
  const caption = board.metric
    ? `Xếp theo ${board.metric === 'points' ? 'điểm thành tích' : 'xu kiếm được'} trong tuần${board.scopeLabel ? ` · ${board.scopeLabel}` : ''}`
    : board.scopeLabel;

  return (
    <Card id="board" title="Bảng xếp hạng tuần" icon={<ThemedIcon path={assets.stats.leaderboard} fallback={Trophy} alt="" />} action={board.detailHref ? { to: board.detailHref, label: 'Xem chi tiết' } : undefined}>
      {caption && <p className="muted small board-caption">{caption}</p>}
      {podium.length ? (
        <ol className="podium">
          {podium.map((e) => (
            <li key={e.userId} className={`podium-item rank-${e.rank}`}>
              {e.rank === 1 && <Crown className="crown" aria-hidden />}
              <span className="podium-avatar">{avatar(e.rank, e.avatarUrl)}<b aria-label={`Hạng ${e.rank}`}>{e.rank}</b></span>
              <span className="podium-name">{e.name}</span>
              <span className="podium-coins">{num(e.coins)} {unit}</span>
            </li>
          ))}
        </ol>
      ) : (
        <p className="muted">Chưa có dữ liệu xếp hạng tuần này.</p>
      )}
      {board.me && user && (
        <div className="my-rank">
          <span>Hạng của bạn</span>
          <strong>#{board.me.rank}</strong>
          <span className="my-rank-user">
            <span className="avatar avatar--xs"><AvatarImg url={user.avatarUrl} path={assets.defaultAvatar} /></span>
            {user.name}
          </span>
          <strong className="coin-text">{num(board.me.coins)} {unit}</strong>
        </div>
      )}
    </Card>
  );
}
