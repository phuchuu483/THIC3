import { Link } from 'react-router-dom';
import { Gamepad2, History, PackageCheck } from 'lucide-react';
import type { Game, ShopOffer, WalletTransaction } from '../api';
import { Card } from '../dashboard/Card';
import { num } from '../ui/format';
import { ErrorBox } from '../ui/States';
import { BundleImage, ProductImage } from './images';
import { expiryLabel, ownedEntries } from './logic';

export function OwnedItems({ items, offers }: { items: Game[]; offers: ShopOffer[] }) {
  const owned = ownedEntries(items, offers);
  return (
    <Card id="shop-owned" title="Vật phẩm của bạn" icon={<PackageCheck />}>
      {owned.length === 0 ? (
        <p className="muted">Bạn chưa đổi vật phẩm nào. Chọn một món bên trên để bắt đầu nhé!</p>
      ) : (
        <ul className="owned-list">
          {owned.map((o) => (
            <li key={o.id}>
              <span className="owned-thumb">{o.isOffer ? <BundleImage iconKey={o.iconKey} /> : <ProductImage iconKey={o.iconKey} />}</span>
              <div>
                <strong>{o.title}</strong>
                <span className="muted small">{expiryLabel(o.expiresAt) ?? 'Vĩnh viễn'}</span>
              </div>
              {o.playHref && <Link to={o.playHref} className="btn btn--soft btn--sm"><Gamepad2 size={16} aria-hidden /> Chơi</Link>}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

export function WalletTransactionHistory({ data, error, onRetry }: { data?: WalletTransaction[]; error?: Error; onRetry: () => void }) {
  return (
    <Card id="shop-history" title="Lịch sử đổi xu" icon={<History />}>
      {error ? <ErrorBox error={error} onRetry={onRetry} /> : !data ? (
        <ul className="tx-list" aria-hidden>{[0, 1, 2].map((i) => <li key={i}><span className="skeleton skeleton--text" /></li>)}</ul>
      ) : data.length === 0 ? (
        <p className="muted">Chưa có giao dịch.</p>
      ) : (
        <ul className="tx-list">
          {data.slice(0, 20).map((t) => (
            <li key={t.id}>
              <div>
                <strong>{t.title}</strong>
                <span className="muted small">{new Date(t.at).toLocaleString('vi-VN')}</span>
              </div>
              <span className={`tx-amount ${t.amount < 0 ? 'is-minus' : 'is-plus'}`}>{t.amount > 0 ? '+' : '−'}{num(Math.abs(t.amount))} xu</span>
              <span className="muted small tx-balance">Còn {num(t.balanceAfter)} xu</span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
