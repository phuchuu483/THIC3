import { useRef, type KeyboardEvent } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Clock3, Gamepad2, LayoutGrid } from 'lucide-react';
import type { Game, ShopCategory } from '../api';
import { Img } from '../ui/Img';
import { CoinAmount, ProductImage, useShopAssets } from './images';
import { ALL, discountPercent, expiryLabel, redeemState, type RedeemState } from './logic';

export function CategoryTabs({ categories, value, onChange, controls }: {
  categories: ShopCategory[]; value: string; onChange: (key: string) => void; controls: string;
}) {
  const { category } = useShopAssets();
  const tabs = [{ key: ALL, label: 'Tất cả', iconKey: 'all' }, ...categories];
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  // Bàn phím: mũi tên trái/phải/Home/End chuyển tab (WAI-ARIA tabs)
  function onKey(e: KeyboardEvent, i: number) {
    const last = tabs.length - 1;
    const next = e.key === 'ArrowRight' ? (i === last ? 0 : i + 1) : e.key === 'ArrowLeft' ? (i === 0 ? last : i - 1) : e.key === 'Home' ? 0 : e.key === 'End' ? last : -1;
    if (next < 0) return;
    e.preventDefault();
    onChange(tabs[next].key);
    refs.current[next]?.focus();
  }
  return (
    <div className="shop-tabs" role="tablist" aria-label="Danh mục cửa hàng">
      {tabs.map((t, i) => {
        const icon = category(t.iconKey);
        const selected = value === t.key;
        return (
          <button
            key={t.key}
            ref={(el) => { refs.current[i] = el; }}
            role="tab"
            id={`shop-tab-${t.key}`}
            aria-selected={selected}
            aria-controls={controls}
            tabIndex={selected ? 0 : -1}
            className="shop-tab"
            onClick={() => onChange(t.key)}
            onKeyDown={(e) => onKey(e, i)}
          >
            {icon ? <Img path={icon} alt="" className="shop-tab-ic" /> : t.key === ALL ? <LayoutGrid size={20} aria-hidden /> : null}
            <span>{t.label}</span>
          </button>
        );
      })}
    </div>
  );
}

export function RedeemAction({ state, title, onOpen, compact }: { state: RedeemState; title: string; onOpen?: () => void; compact?: boolean }) {
  const cls = `btn ${compact ? 'btn--sm ' : ''}`;
  switch (state.kind) {
    case 'play':
      return <Link to={state.href} className={`${cls}btn--primary shop-btn`}><Gamepad2 size={18} aria-hidden /> Chơi ngay</Link>;
    case 'owned':
      return <span className={`${cls}btn--soft shop-btn is-static`}><CheckCircle2 size={16} aria-hidden /> Đã sở hữu</span>;
    case 'coming_soon':
      return <span className={`${cls}btn--ghost shop-btn is-static`}><Clock3 size={16} aria-hidden /> Sắp ra mắt</span>;
    case 'unavailable':
      return <span className={`${cls}btn--ghost shop-btn is-static`}>Tạm ngừng</span>;
    default:
      return (
        <button type="button" className={`${cls}btn--primary shop-btn`} onClick={onOpen} aria-label={`Đổi ngay: ${title}`} disabled={!onOpen}>
          <Gamepad2 size={18} aria-hidden /> Đổi ngay
        </button>
      );
  }
}

export function ProductCard({ item, coins, onOpen }: { item: Game; coins?: number; onOpen?: () => void }) {
  const { thumbBackground } = useShopAssets();
  const state = redeemState(item, coins);
  const pct = discountPercent(item);
  const hid = `p-${item.id}`;
  return (
    <article className={`product${item.owned ? ' is-owned' : ''}${state.kind === 'coming_soon' ? ' is-soon' : ''}`} aria-labelledby={hid} id={item.id}>
      <div className="product-tags">
        {item.tag === 'hot' && <span className="tag tag--hot">Hot</span>}
        {item.tag === 'new' && <span className="tag tag--new">Mới</span>}
        {pct && <span className="tag tag--sale">-{pct}%</span>}
      </div>
      <button type="button" className="product-thumb" style={thumbBackground ? { background: thumbBackground } : undefined} onClick={onOpen} disabled={!onOpen} aria-label={`Xem chi tiết ${item.title}`}>
        <ProductImage iconKey={item.iconKey} />
      </button>
      <h3 id={hid}>{item.title}</h3>
      <p className="product-desc">{item.description}</p>
      <p className="product-price">
        {item.owned ? <span className="product-owned">{expiryLabel(item.expiresAt) ?? 'Đã mở khóa'}</span> : <CoinAmount value={item.priceCoins} original={item.originalPriceCoins} />}
      </p>
      {state.kind === 'insufficient' && <p className="product-hint">Cần thêm {state.missing} xu</p>}
      <RedeemAction state={state} title={item.title} onOpen={onOpen} compact />
    </article>
  );
}

export function ProductSkeleton({ count = 10 }: { count?: number }) {
  return (
    <>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="product product--skeleton" aria-hidden>
          <span className="skeleton skeleton--thumb" />
          <span className="skeleton skeleton--text" />
          <span className="skeleton skeleton--text skeleton--short" />
          <span className="skeleton skeleton--btn" />
        </div>
      ))}
    </>
  );
}
