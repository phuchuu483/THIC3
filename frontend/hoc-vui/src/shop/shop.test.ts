import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, type Game } from '../api/types';
import { createHttpClient } from '../api/http';
import { createMockClient } from '../api/mock';
import { resolveTheme } from '../theme/resolveTheme';
import { THEME_PACKS } from '../theme/themePacks';
import { ALLOWED_ASSETS, validateThemeConfig } from '../theme/validate';
import { ALL, discountPercent, filterItems, redeemState } from './logic';
import { applyShopTheme, resolveShopTheme, SHOP_CINEMATIC } from './shopThemes';

// localStorage giả cho mock backend (vitest chạy môi trường node)
const store = new Map<string, string>();
vi.stubGlobal('localStorage', {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, v),
  removeItem: (k: string) => void store.delete(k),
});

const IC3 = 'sub_ic3s_1';
const WH = 'sub_wh';
const MATH = 'sub_math';
let t = Date.parse('2026-12-08T08:00:00Z');
const api = () => createMockClient({ delayMs: 0, now: () => t });
// Ghi trạng thái ví "phía server" trước khi tạo client
const setCoins = (n: number) => store.set('hocvui.mock.v2', JSON.stringify({ coins: n, owned: [], purchases: {}, themes: {} }));
const code = async (p: Promise<unknown>) => p.then(() => 'ok', (e) => (e instanceof ApiError ? `${e.status}:${e.code}` : 'other'));

beforeEach(() => { store.clear(); t = Date.parse('2026-12-08T08:00:00Z'); });

describe('logic cửa hàng', () => {
  const items = [
    { id: 'a', category: 'games', priceCoins: 200, owned: false },
    { id: 'b', category: 'avatar', priceCoins: 150, owned: false },
  ] as Game[];
  it('lọc theo danh mục, Tất cả giữ nguyên', () => {
    expect(filterItems(items, ALL)).toHaveLength(2);
    expect(filterItems(items, 'avatar').map((i) => i.id)).toEqual(['b']);
    expect(filterItems(items, 'boosters')).toEqual([]);
  });
  it('trạng thái nút', () => {
    expect(redeemState({ priceCoins: 200, owned: false }, 1250).kind).toBe('redeemable');
    expect(redeemState({ priceCoins: 200, owned: false }, 150)).toEqual({ kind: 'insufficient', missing: 50 });
    expect(redeemState({ priceCoins: 200, owned: false, status: 'coming_soon' }, 9999).kind).toBe('coming_soon');
    expect(redeemState({ priceCoins: 200, owned: true, playHref: '/tro-choi/x' }, 0)).toEqual({ kind: 'play', href: '/tro-choi/x' });
    expect(redeemState({ priceCoins: 200, owned: true }, 0).kind).toBe('owned');
    expect(redeemState({ priceCoins: 200, owned: false }, undefined).kind).toBe('redeemable');
  });
  it('chỉ có nhãn giảm giá khi có giá gốc lớn hơn', () => {
    expect(discountPercent({ priceCoins: 900, originalPriceCoins: 1200 })).toBe(25);
    expect(discountPercent({ priceCoins: 900 })).toBeNull();
    expect(discountPercent({ priceCoins: 900, originalPriceCoins: 900 })).toBeNull();
  });
});

describe('theme Cửa hàng', () => {
  it('chỉ áp dụng khi môn được gán, không đổi theme môn', () => {
    const cfg = { subjectId: 's', themeId: 'warehouse-cinematic-v3', shopThemeId: SHOP_CINEMATIC.id, version: 1, publishedAt: null };
    const base = { ...resolveTheme(cfg, THEME_PACKS), shop: resolveShopTheme(cfg) };
    const eff = applyShopTheme(base);
    expect(eff.assets.background).toBe('shop-cinematic/assets/backgrounds/cozy-study.webp');
    expect(eff.assets.sidebarMascot).toBe('shop-cinematic/assets/mascots/cat-books.png');
    expect(eff.tokens.surface).toBe('#E5F1ED');
    expect(base.assets.background).toBe('assets/backgrounds/warehouse-clean-hd.webp');
    const none = { ...resolveTheme({ ...cfg, shopThemeId: null }, THEME_PACKS), shop: null };
    expect(applyShopTheme(none)).toBe(none);
    expect(resolveShopTheme({ shopThemeId: 'khong-co' })).toBeNull();
  });
  it('mọi ảnh của theme Cửa hàng nằm trong allowlist manifest', () => {
    const { categories, products, ...rest } = SHOP_CINEMATIC.assets;
    for (const p of [...Object.values(categories), ...Object.values(products), ...Object.values(rest)]) expect(ALLOWED_ASSETS).toContain(p);
  });
  it('validate từ chối shopThemeId lạ', () => {
    const r = validateThemeConfig({ subjectId: 's', themeId: null, shopThemeId: 'x', version: 0, publishedAt: null }, THEME_PACKS);
    expect(r.ok).toBe(false);
    const ok = validateThemeConfig({ subjectId: 's', themeId: null, shopThemeId: SHOP_CINEMATIC.id, version: 0, publishedAt: null }, THEME_PACKS);
    expect(ok.ok && ok.value.shopThemeId).toBe(SHOP_CINEMATIC.id);
  });
});

describe('mock backend: đổi xu', () => {
  it('danh mục theo môn; môn tắt shop bị chặn', async () => {
    const c = await api().getShopCatalog(IC3);
    expect(c.items).toHaveLength(10);
    expect(c.categories.map((x) => x.key)).toEqual(['games', 'wheel', 'avatar', 'boosters']);
    expect(c.offers).toHaveLength(1);
    const w = await api().getShopCatalog(WH);
    // Logistics có gói ưu đãi riêng (chỉ gồm trò chơi của môn)
    expect(w.offers.map((o) => o.id)).toEqual(['o_wh_learning_pack']);
    expect(w.offers[0].itemIds.every((id) => w.items.some((i) => i.id === id))).toBe(true);
    expect(w.items.some((i) => i.id === 'g_quiz')).toBe(false);
    expect(await code(api().getShopCatalog(MATH))).toBe('403:shop_disabled');
  });

  it('đủ xu: trừ đúng giá, cấp quyền, ghi sổ', async () => {
    const a = api();
    const r = await a.redeem(IC3, { kind: 'item', id: 'g_quiz', expectedPriceCoins: 200 }, 'k1');
    expect(r.coins).toBe(1050);
    const c = await a.getShopCatalog(IC3);
    const quiz = c.items.find((i) => i.id === 'g_quiz')!;
    expect(quiz.owned).toBe(true);
    expect(quiz.playHref).toBe('/tro-choi/g_quiz');
    const tx = await a.listWalletTransactions(IC3);
    expect(tx[0]).toMatchObject({ amount: -200, balanceAfter: 1050, kind: 'redeem' });
  });

  it('thiếu xu: 402, không trừ, không cấp quyền', async () => {
    setCoins(100);
    const a = api();
    expect(await code(a.redeem(IC3, { kind: 'item', id: 'g_galaxy', expectedPriceCoins: 350 }, 'k1'))).toBe('402:insufficient_coins');
    expect((await a.getDashboard(IC3)).coins).toBe(100);
    expect((await a.getShopCatalog(IC3)).items.find((i) => i.id === 'g_galaxy')!.owned).toBe(false);
    expect(await a.listWalletTransactions(IC3)).toEqual([]);
  });

  it('gửi trùng cùng Idempotency-Key (double-click/retry) chỉ trừ một lần', async () => {
    const a = api();
    const req = { kind: 'item' as const, id: 'g_maze', expectedPriceCoins: 300 };
    const [r1, r2] = await Promise.all([a.redeem(IC3, req, 'same'), a.redeem(IC3, req, 'same')]);
    expect(r1.coins).toBe(950);
    expect(r2.coins).toBe(950);
    expect(await a.listWalletTransactions(IC3)).toHaveLength(1);
    expect(await code(a.redeem(IC3, { ...req, id: 'g_quiz', expectedPriceCoins: 200 }, 'same'))).toBe('422:idempotency_conflict');
  });

  it('đồng thời 2 request khác key cho cùng món: 1 thành công, 1 báo đã sở hữu', async () => {
    const a = api();
    const req = { kind: 'item' as const, id: 'g_word', expectedPriceCoins: 200 };
    const res = await Promise.all([code(a.redeem(IC3, req, 'x1')), code(a.redeem(IC3, req, 'x2'))]);
    expect(res.sort()).toEqual(['409:already_owned', 'ok']);
    expect((await a.getDashboard(IC3)).coins).toBe(1050);
  });

  it('giá thay đổi: 409 price_changed, không trừ xu', async () => {
    expect(await code(api().redeem(IC3, { kind: 'item', id: 'g_quiz', expectedPriceCoins: 150 }, 'k'))).toBe('409:price_changed');
    expect((await api().getDashboard(IC3)).coins).toBe(1250);
  });

  it('vật phẩm sắp ra mắt / không thuộc môn / môn tắt shop đều bị từ chối', async () => {
    expect(await code(api().redeem(IC3, { kind: 'item', id: 'g_wheel', expectedPriceCoins: 300 }, 'a'))).toBe('409:not_available');
    expect(await code(api().redeem(WH, { kind: 'item', id: 'g_quiz', expectedPriceCoins: 200 }, 'b'))).toBe('404:not_found');
    expect(await code(api().redeem(MATH, { kind: 'item', id: 'g_quiz', expectedPriceCoins: 200 }, 'c'))).toBe('403:shop_disabled');
    expect((await api().getDashboard(IC3)).coins).toBe(1250);
  });

  it('gói ưu đãi cấp quyền 30 ngày; hết hạn thì đổi lại được; không rút ngắn quyền vĩnh viễn', async () => {
    const a = api();
    await a.redeem(IC3, { kind: 'item', id: 'g_ic3_avatar', expectedPriceCoins: 150 }, 'av');
    await a.redeem(IC3, { kind: 'offer', id: 'o_learning_pack', expectedPriceCoins: 900 }, 'pack');
    let c = await a.getShopCatalog(IC3);
    expect(c.offers[0].owned).toBe(true);
    expect(c.items.find((i) => i.id === 'g_puzzle' || i.id === 'g_ic3_puzzle')!.owned).toBe(true);
    expect((await a.getDashboard(IC3)).coins).toBe(200);
    expect(await code(a.redeem(IC3, { kind: 'offer', id: 'o_learning_pack', expectedPriceCoins: 900 }, 'pack2'))).toBe('409:already_owned');

    t += 31 * 86_400_000;
    c = await a.getShopCatalog(IC3);
    expect(c.offers[0].owned).toBe(false);
    expect(c.items.find((i) => i.id === 'g_ic3_puzzle')!.owned).toBe(false);
    expect(c.items.find((i) => i.id === 'g_ic3_avatar')!.owned).toBe(true);
  });

  it('nâng cấp dữ liệu mock cũ không mất quyền sở hữu, seed theme Cửa hàng idempotent', async () => {
    store.set('hocvui.mock.v2', JSON.stringify({
      coins: 500, owned: ['g_ic3_memory'], purchases: {},
      themes: { sub_ic3s_1: [{ subjectId: IC3, themeId: 'ic3-spark-cinematic', override: {}, version: 3, publishedAt: null }], sub_wh: [{ subjectId: WH, themeId: 'warehouse-cinematic-v3', shopThemeId: null, version: 2, publishedAt: null }] },
    }));
    const a = api();
    expect((await a.getShopCatalog(IC3)).items.find((i) => i.id === 'g_ic3_memory')!.owned).toBe(true);
    expect((await a.getPublishedTheme(IC3))!.shopThemeId).toBe(SHOP_CINEMATIC.id);
    expect((await a.getPublishedTheme(IC3))!.version).toBe(3);
    // Admin đã chủ động bỏ theme Cửa hàng -> seed không ghi đè
    expect((await a.getPublishedTheme(WH))!.shopThemeId).toBeNull();
  });
});

describe('http client', () => {
  it('đọc code lỗi JSON và gửi Idempotency-Key', async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ code: 'insufficient_coins', message: 'Không đủ xu' }), { status: 402 }));
    vi.stubGlobal('fetch', fetchMock);
    const c = createHttpClient('https://api.example.com/');
    const err = await c.redeem('s 1', { kind: 'item', id: 'g', expectedPriceCoins: 10 }, 'key-1').catch((e) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err).toMatchObject({ status: 402, code: 'insufficient_coins', message: 'Không đủ xu' });
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://api.example.com/subjects/s%201/shop/redeem');
    expect((init.headers as Record<string, string>)['Idempotency-Key']).toBe('key-1');
    expect(JSON.parse(init.body as string)).toEqual({ kind: 'item', id: 'g', expectedPriceCoins: 10 });
  });
  it('lỗi mạng ném lỗi (UI giữ key để thử lại)', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('Failed to fetch'); }));
    await expect(createHttpClient('https://x').getShopCatalog('s')).rejects.toThrow('Failed to fetch');
  });
});
