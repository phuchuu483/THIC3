import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { X } from 'lucide-react';
import type { Game, ShopOffer } from '../api';
import { num } from '../ui/format';
import { BundleImage, CoinAmount, ProductImage, useShopAssets } from './images';
import { durationLabel, expiryLabel, redeemState } from './logic';
import { RedeemAction } from './ProductCard';

export type RedeemTarget = { kind: 'item'; item: Game } | { kind: 'offer'; offer: ShopOffer };

const DEFAULT_USAGE = 'Dùng cho tài khoản của bạn. Xu đã đổi không quy đổi ngược ra tiền hoặc xu.';

/**
 * Chi tiết + xác nhận đổi xu (native <dialog>: bẫy focus, Esc để đóng).
 * Chỉ gọi onConfirm khi người dùng bấm "Xác nhận"; số dư sau đổi chỉ là ước tính, server quyết định.
 */
export function RedeemDialog({ target, coins, busy, error, learnHref, onConfirm, onClose }: {
  target: RedeemTarget;
  coins?: number;
  busy: boolean;
  error?: string | null;
  learnHref?: string;
  onConfirm: () => void;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const { thumbBackground } = useShopAssets();
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
    return () => d?.close();
  }, []);

  const x = target.kind === 'item' ? target.item : target.offer;
  const state = redeemState(x, coins);
  const canConfirm = state.kind === 'redeemable' && coins !== undefined;
  const includes = target.kind === 'offer' ? target.offer.itemIds.length : 0;

  return (
    <dialog
      ref={ref}
      className="shop-dialog"
      aria-labelledby="redeem-title"
      aria-describedby="redeem-desc"
      onCancel={(e) => { e.preventDefault(); if (!busy) onClose(); }}
      onClick={(e) => { if (e.target === ref.current && !busy) onClose(); }}
    >
      <div className="shop-dialog-body">
        <button type="button" className="icon-btn shop-dialog-close" aria-label="Đóng" onClick={onClose} disabled={busy}><X size={20} /></button>
        <div className="shop-dialog-thumb" style={thumbBackground ? { background: thumbBackground } : undefined}>
          {target.kind === 'item' ? <ProductImage iconKey={x.iconKey} /> : <BundleImage iconKey={x.iconKey} />}
        </div>
        <h2 id="redeem-title">{x.title}</h2>
        <p id="redeem-desc" className="muted">{x.description}</p>

        <dl className="shop-facts">
          <div><dt>Giá</dt><dd><CoinAmount value={x.priceCoins} original={x.originalPriceCoins} /></dd></div>
          {!x.owned && (
            <>
              <div><dt>Số dư hiện tại</dt><dd>{coins === undefined ? '…' : `${num(coins)} xu`}</dd></div>
              {canConfirm && <div><dt>Số dư sau khi đổi</dt><dd><strong>{num(coins - x.priceCoins)} xu</strong></dd></div>}
            </>
          )}
          <div><dt>Thời hạn</dt><dd>{x.owned ? (expiryLabel(x.expiresAt) ?? 'Vĩnh viễn') : durationLabel(x.durationDays)}</dd></div>
          {includes > 0 && <div><dt>Bao gồm</dt><dd>{includes} trò chơi học tập</dd></div>}
          <div><dt>Quyền sử dụng</dt><dd>{x.usageNote ?? DEFAULT_USAGE}</dd></div>
        </dl>

        {state.kind === 'insufficient' && (
          <div className="notice notice--warn" role="status">
            Bạn cần thêm <b>{num(state.missing)} xu</b> để đổi vật phẩm này.
            {learnHref && <> <Link to={learnHref} onClick={onClose}>Học và làm bài để nhận thêm xu</Link>.</>}
          </div>
        )}
        {error && <div className="notice notice--err" role="alert">{error}</div>}

        <div className="shop-dialog-actions">
          {canConfirm ? (
            <>
              <button type="button" className="btn btn--ghost" onClick={onClose} disabled={busy}>Hủy</button>
              <button type="button" className="btn btn--primary" onClick={onConfirm} disabled={busy} aria-busy={busy}>
                {busy ? 'Đang xử lý…' : `Xác nhận đổi ${num(x.priceCoins)} xu`}
              </button>
            </>
          ) : (
            <>
              <button type="button" className="btn btn--ghost" onClick={onClose}>Đóng</button>
              {(state.kind === 'play' || state.kind === 'coming_soon' || state.kind === 'owned') && <RedeemAction state={state} title={x.title} />}
            </>
          )}
        </div>
      </div>
    </dialog>
  );
}
