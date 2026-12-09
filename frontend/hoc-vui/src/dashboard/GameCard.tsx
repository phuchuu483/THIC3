import { Link } from 'react-router-dom';
import { Coins, Gamepad2, Lock } from 'lucide-react';
import type { Game } from '../api';
import { pickAsset } from '../theme/themePacks';
import { useTheme } from '../theme/ThemeContext';
import { ThemedIcon } from '../ui/Img';
import { num } from '../ui/format';

/** Thẻ trò chơi dùng chung cho preview trên dashboard và trang cửa hàng. */
export function GameCard({ game, action }: { game: Game; action: React.ReactNode }) {
  const { games } = useTheme().assets;
  return (
    <article className="game">
      {game.tag && <span className={`tag tag--${game.tag}`}>{game.tag === 'hot' ? 'Hot' : 'Mới'}</span>}
      <ThemedIcon path={pickAsset(games, game.iconKey)} fallback={Gamepad2} alt="" className="game-icon" />
      <h3>{game.title}</h3>
      <p className="muted small">{game.description}</p>
      <p className="game-price">{game.owned ? 'Đã sở hữu' : <><Coins size={18} className="coin-ic" /> {num(game.priceCoins)} xu</>}</p>
      {action}
    </article>
  );
}

export function GamePreviewAction({ game }: { game: Game }) {
  if (game.owned && game.playHref) return <Link to={game.playHref} className="btn btn--primary btn--sm"><Gamepad2 size={16} /> Chơi ngay</Link>;
  return <Link to={`/cua-hang#${game.id}`} className="btn btn--primary btn--sm"><Lock size={14} /> Mở khóa</Link>;
}
