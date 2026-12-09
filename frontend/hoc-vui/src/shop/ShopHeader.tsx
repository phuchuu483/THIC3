import { Store } from 'lucide-react';
import { Img } from '../ui/Img';
import { num } from '../ui/format';
import { useShopAssets } from './images';

/** Tiêu đề trang: banner ảnh không chữ + chữ HTML trên lớp gradient. */
export function ShopHeader({ note }: { note?: string }) {
  const { a } = useShopAssets();
  return (
    <header className={`shop-hero${a?.header ? ' shop-hero--art' : ''}`}>
      {a?.header && (
        <div className="shop-hero-art" aria-hidden>
          <Img path={a.header} alt="" fit="cover" priority />
        </div>
      )}
      <div className="shop-hero-text">
        <span className="shop-hero-icon" aria-hidden><Store strokeWidth={2.2} /></span>
        <div>
          <h1>Cửa hàng đổi xu</h1>
          <p>Dùng xu để mở khóa trò chơi, vật phẩm và nhận các phần thưởng thú vị! ✨</p>
          {note && <span className="shop-mock-chip">{note}</span>}
        </div>
      </div>
    </header>
  );
}

/** Thanh số dư: số xu lấy từ API ví (dashboard.coins), mascot chào + quà minh hoạ. */
export function WalletBanner({ coins }: { coins?: number }) {
  const { a, coins: coinsIcon } = useShopAssets();
  return (
    <section className="shop-wallet" aria-label="Ví xu của bạn">
      <div className="shop-balance">
        {coinsIcon && <Img path={coinsIcon} alt="" className="shop-balance-ic" />}
        <div>
          <span>Số dư của bạn</span>
          <strong aria-live="polite">{coins === undefined ? <span className="skeleton skeleton--text" aria-label="Đang tải số dư" /> : `${num(coins)} xu`}</strong>
        </div>
      </div>
      {a?.walletMascot && (
        <div className="shop-wallet-mascot" aria-hidden>
          <Img path={a.walletMascot} alt="" />
        </div>
      )}
      <p className="shop-bubble">Đổi xu ngay để nhận những phần thưởng siêu thú vị nhé! ♡</p>
      {a?.gifts && (
        <div className="shop-wallet-gifts" aria-hidden>
          <Img path={a.gifts} alt="" fit="cover" />
        </div>
      )}
    </section>
  );
}
