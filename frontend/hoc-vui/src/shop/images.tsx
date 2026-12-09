import { Coins, Gamepad2, Gift, type LucideIcon } from 'lucide-react';
import { pickAsset } from '../theme/themePacks';
import { useTheme } from '../theme/ThemeContext';
import { Img } from '../ui/Img';
import { num } from '../ui/format';

/**
 * Ảnh cửa hàng: theme Cửa hàng (nếu môn được gán) > icon trò chơi của theme môn > icon thư viện.
 * Thiếu ảnh không làm vỡ layout.
 */
export function useShopAssets() {
  const theme = useTheme();
  const shop = theme.shop ?? null;
  return {
    shop,
    a: shop?.assets,
    thumbBackground: shop?.thumbBackground,
    product: (iconKey: string) => pickAsset(shop?.assets.products, iconKey) ?? pickAsset(theme.assets.games, iconKey),
    category: (iconKey?: string) => pickAsset(shop?.assets.categories, iconKey),
    coins: shop?.assets.coins ?? theme.assets.stats.coins,
    coin: shop?.assets.coin ?? shop?.assets.coins ?? theme.assets.stats.coins,
  };
}

export function ProductImage({ iconKey, className = '', fallback: Fallback = Gamepad2 }: { iconKey: string; className?: string; fallback?: LucideIcon }) {
  const { product } = useShopAssets();
  const path = product(iconKey);
  if (path) return <Img path={path} alt="" className={`product-img ${className}`} />;
  return <span className={`product-img product-img--fallback ${className}`} aria-hidden><Fallback strokeWidth={1.6} /></span>;
}

/** Số xu kèm icon đồng xu. */
export function CoinAmount({ value, original, className = '' }: { value: number; original?: number; className?: string }) {
  const { coin } = useShopAssets();
  return (
    <span className={`coin-amount ${className}`}>
      {coin ? <Img path={coin} alt="" className="coin-amount-ic" /> : <Coins size={18} className="coin-ic" aria-hidden />}
      {original !== undefined && original > value && <s aria-label={`Giá gốc ${num(original)} xu`}>{num(original)} xu</s>}
      <strong>{num(value)} xu</strong>
    </span>
  );
}

export function BundleImage({ iconKey }: { iconKey: string }) {
  const { a } = useShopAssets();
  const path = iconKey === 'bundle' ? a?.bundle : a?.categories[iconKey];
  if (path) return <Img path={path} alt="" className="offer-img" />;
  return <span className="offer-img product-img--fallback" aria-hidden><Gift strokeWidth={1.6} /></span>;
}
