import type { ResolvedTheme, ShopThemePack, SubjectThemeConfig } from '../theme/types';

/**
 * Theme Cửa hàng từ gói hoc-vui-shop-cinematic-assets (theme.example.json + assets-manifest.json).
 * Ảnh copy vào public/shop-cinematic/ (scripts/asset-packs.json). Không chứa ID/tên môn: gán cho môn trong Admin.
 */
const S = 'shop-cinematic/assets';
export const SHOP_CINEMATIC: ShopThemePack = {
  id: 'hoc-vui-shop-cinematic',
  name: 'Cửa hàng đổi xu – 3D Realistic Cinematic',
  assetRoot: 'shop-cinematic/',
  tokens: {
    primary: '#174C2D',
    secondary: '#367C35',
    card: '#FFFBF3',
    border: '#E1E5D6',
    accent: '#FFC94D',
    text: '#153B2B',
    surface: '#E5F1ED',
  },
  thumbBackground: '#FFF5EB',
  assets: {
    background: `${S}/backgrounds/cozy-study.webp`,
    header: `${S}/banners/shop-header.webp`,
    sidebarMascot: `${S}/mascots/cat-books.png`,
    walletMascot: `${S}/mascots/cat-waving.png`,
    promoMascot: `${S}/mascots/cat-coin.png`,
    gifts: `${S}/banners/reward-gifts.webp`,
    coins: `${S}/icons/coins.png`,
    coin: `${S}/icons/coin.png`,
    bundle: `${S}/icons/gift.png`,
    discount: `${S}/icons/discount.png`,
    redeem: `${S}/icons/controller.png`,
    categories: {
      all: `${S}/icons/all.png`,
      games: `${S}/icons/games.png`,
      wheel: `${S}/icons/wheel.png`,
      avatar: `${S}/icons/avatar.png`,
      boosters: `${S}/icons/boosters.png`,
      bundle: `${S}/icons/gift.png`,
    },
    // Ánh xạ theo item.iconKey (metadata do backend trả), không theo tên/giá
    products: {
      puzzle: `${S}/games/puzzle.webp`,
      wheel: `${S}/games/wheel.webp`,
      memory: `${S}/games/memory.webp`,
      quiz: `${S}/games/quiz.webp`,
      'avatar-unlock': `${S}/games/avatar-unlock.webp`,
      galaxy: `${S}/games/galaxy.webp`,
      'spot-difference': `${S}/games/spot-difference.webp`,
      'word-order': `${S}/games/word-order.webp`,
      maze: `${S}/games/maze.webp`,
      'energy-card': `${S}/games/energy-card.webp`,
    },
  },
};

/** Registry theme Cửa hàng. Thêm theme mới tại đây, không cần sửa component. */
export const SHOP_THEME_PACKS: ShopThemePack[] = [SHOP_CINEMATIC];

export function resolveShopTheme(config: Pick<SubjectThemeConfig, 'shopThemeId'> | null | undefined, packs = SHOP_THEME_PACKS): ShopThemePack | null {
  const id = config?.shopThemeId;
  return (id && packs.find((p) => p.id === id)) || null;
}

/**
 * Theme hiệu lực khi đang ở trang Cửa hàng: token + nền + mascot sidebar của theme Cửa hàng phủ lên theme môn.
 * Chỉ tính lúc render, không ghi vào cấu hình môn. Không có theme Cửa hàng -> giữ nguyên theme môn.
 */
export function applyShopTheme(theme: ResolvedTheme): ResolvedTheme {
  const shop = theme.shop;
  if (!shop) return theme;
  const tokens = { ...theme.tokens };
  for (const [k, v] of Object.entries(shop.tokens)) if (v) tokens[k as keyof typeof tokens] = v;
  return {
    ...theme,
    tokens,
    assets: {
      ...theme.assets,
      background: shop.assets.background ?? theme.assets.background,
      sidebarMascot: shop.assets.sidebarMascot ?? theme.assets.sidebarMascot,
    },
  };
}
