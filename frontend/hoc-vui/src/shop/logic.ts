import type { Game, ShopOffer, ShopItemStatus } from '../api';

export const ALL = 'all';

/** Lọc theo tab. Tab "Tất cả" giữ nguyên thứ tự server trả. */
export function filterItems(items: Game[], category: string): Game[] {
  return category === ALL ? items : items.filter((i) => i.category === category);
}

export type RedeemState =
  | { kind: 'play'; href: string }
  | { kind: 'owned' }
  | { kind: 'coming_soon' }
  | { kind: 'unavailable' }
  | { kind: 'insufficient'; missing: number }
  | { kind: 'redeemable' };

type Sellable = Pick<Game, 'priceCoins' | 'owned'> & { status?: ShopItemStatus; playHref?: string };

/** Trạng thái nút cho một vật phẩm/ưu đãi. coins undefined = chưa tải số dư (không chặn, server sẽ kiểm). */
export function redeemState(x: Sellable, coins: number | undefined): RedeemState {
  if (x.owned) return x.playHref ? { kind: 'play', href: x.playHref } : { kind: 'owned' };
  const st = x.status ?? 'available';
  if (st === 'coming_soon') return { kind: 'coming_soon' };
  if (st !== 'available') return { kind: 'unavailable' };
  if (coins !== undefined && coins < x.priceCoins) return { kind: 'insufficient', missing: x.priceCoins - coins };
  return { kind: 'redeemable' };
}

export function discountPercent(x: { priceCoins: number; originalPriceCoins?: number }): number | null {
  const o = x.originalPriceCoins;
  if (!o || o <= x.priceCoins) return null;
  return Math.round(((o - x.priceCoins) / o) * 100);
}

export function durationLabel(days: number | null | undefined): string {
  return days ? `${days} ngày kể từ khi đổi` : 'Vĩnh viễn';
}

export function expiryLabel(expiresAt: string | null | undefined): string | null {
  if (!expiresAt) return null;
  return `Hết hạn ${new Date(expiresAt).toLocaleDateString('vi-VN')}`;
}

/** Vật phẩm + ưu đãi đang sở hữu, cho mục "Vật phẩm của bạn". */
export function ownedEntries(items: Game[], offers: ShopOffer[]) {
  return [
    ...offers.filter((o) => o.owned).map((o) => ({ id: o.id, title: o.title, iconKey: o.iconKey, expiresAt: o.expiresAt ?? null, playHref: undefined as string | undefined, isOffer: true })),
    ...items.filter((i) => i.owned).map((i) => ({ id: i.id, title: i.title, iconKey: i.iconKey, expiresAt: i.expiresAt ?? null, playHref: i.playHref, isOffer: false })),
  ];
}
