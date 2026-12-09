import { Link } from 'react-router-dom';
import { Gift } from 'lucide-react';
import type { ShopOffer } from '../api';
import { Img } from '../ui/Img';
import { BundleImage, CoinAmount, useShopAssets } from './images';
import { discountPercent, expiryLabel, redeemState } from './logic';
import { RedeemAction } from './ProductCard';

/** Ô khuyến khích: chữ HTML, mascot ôm xu; dẫn về học tập để nhận xu (không bán xu). */
export function PromoCard({ learnHref }: { learnHref?: string }) {
  const { a } = useShopAssets();
  return (
    <section className={`shop-promo${a?.promoMascot ? '' : ' shop-promo--plain'}`} aria-labelledby="shop-promo-title">
      <h2 id="shop-promo-title">Đổi xu<br />nhận quà<br />hấp dẫn!</h2>
      {a?.promoMascot && <div className="shop-promo-mascot" aria-hidden><Img path={a.promoMascot} alt="" /></div>}
      {learnHref && <Link to={learnHref} className="btn btn--soft btn--sm shop-promo-cta">Học thêm để nhận xu</Link>}
    </section>
  );
}

/** Ưu đãi: chỉ render khi backend trả về offer. */
export function BundleOffer({ offers, coins, onOpen }: { offers: ShopOffer[]; coins?: number; onOpen?: (o: ShopOffer) => void }) {
  const { a } = useShopAssets();
  if (!offers.length) return null;
  return (
    <section className="card shop-offers" aria-labelledby="shop-offers-title">
      <div className="card-head">
        <span className="card-head-icon">{a?.bundle ? <Img path={a.bundle} alt="" className="shop-offers-ic" /> : <Gift />}</span>
        <h2 id="shop-offers-title">Ưu đãi đặc biệt</h2>
      </div>
      {offers.map((o) => {
        const pct = discountPercent(o);
        return (
          <article key={o.id} className="offer" aria-labelledby={`o-${o.id}`}>
            {pct && <span className="tag tag--sale offer-sale">-{pct}%</span>}
            <div className="offer-row">
              <BundleImage iconKey={o.iconKey} />
              <div>
                <h3 id={`o-${o.id}`}>{o.title}</h3>
                <p className="product-desc">{o.description}</p>
              </div>
            </div>
            <p className="product-price offer-price">
              {o.owned ? <span className="product-owned">{expiryLabel(o.expiresAt) ?? 'Đã sở hữu'}</span> : <CoinAmount value={o.priceCoins} original={o.originalPriceCoins} />}
            </p>
            <RedeemAction state={redeemState(o, coins)} title={o.title} onOpen={onOpen ? () => onOpen(o) : undefined} />
          </article>
        );
      })}
    </section>
  );
}
