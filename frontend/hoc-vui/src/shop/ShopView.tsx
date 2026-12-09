import { useState, type ReactNode } from 'react';
import type { Game, ShopCatalog, ShopOffer, Subject } from '../api';
import { ErrorBox } from '../ui/States';
import { ALL, filterItems } from './logic';
import { CategoryTabs, ProductCard, ProductSkeleton } from './ProductCard';
import { BundleOffer, PromoCard } from './ShopAside';
import { ShopHeader, WalletBanner } from './ShopHeader';

export interface ShopViewProps {
  subject: Subject;
  catalog?: ShopCatalog;
  error?: Error;
  onRetry?: () => void;
  coins?: number;
  /** Không truyền = chế độ xem (admin preview): nút không tương tác. */
  onOpenItem?: (g: Game) => void;
  onOpenOffer?: (o: ShopOffer) => void;
  notice?: ReactNode;
  mockNote?: string;
  /** Vùng dưới lưới sản phẩm (vật phẩm sở hữu, lịch sử). */
  footer?: ReactNode;
}

/** Renderer trang Cửa hàng dùng chung cho học viên và admin preview. Dữ liệu do props cấp, không tự gọi API. */
export function ShopView({ subject, catalog, error, onRetry, coins, onOpenItem, onOpenOffer, notice, mockNote, footer }: ShopViewProps) {
  const [tab, setTab] = useState(ALL);
  const categories = catalog?.categories ?? [];
  const active = tab === ALL || categories.some((c) => c.key === tab) ? tab : ALL;
  const items = catalog ? filterItems(catalog.items, active) : [];
  const learnHref = subject.features.lessons ? '/khoa-hoc' : undefined;
  const offers = catalog?.offers ?? [];

  return (
    <div className="page shop-page">
      <ShopHeader note={mockNote} />
      <WalletBanner coins={coins} />
      {catalog && <CategoryTabs categories={categories} value={active} onChange={setTab} controls="shop-grid" />}
      {notice}
      <div className={`shop-body${offers.length ? '' : ' shop-body--no-offer'}`}>
        <div
          id="shop-grid"
          className="shop-grid"
          role="tabpanel"
          aria-labelledby={catalog ? `shop-tab-${active}` : undefined}
          aria-busy={!catalog && !error}
        >
          {error ? (
            <div className="shop-grid-state"><ErrorBox error={error} onRetry={onRetry} /></div>
          ) : !catalog ? (
            <ProductSkeleton />
          ) : items.length === 0 ? (
            <p className="shop-grid-state muted">Chưa có vật phẩm trong danh mục này.</p>
          ) : (
            items.map((g) => <ProductCard key={g.id} item={g} coins={coins} onOpen={onOpenItem ? () => onOpenItem(g) : undefined} />)
          )}
        </div>
        <aside className="shop-aside" aria-label="Khuyến khích và ưu đãi">
          <PromoCard learnHref={learnHref} />
          <BundleOffer offers={offers} coins={coins} onOpen={onOpenOffer} />
        </aside>
      </div>
      {footer}
    </div>
  );
}
