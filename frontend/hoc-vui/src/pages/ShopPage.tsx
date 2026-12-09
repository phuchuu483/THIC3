import { useCallback, useRef, useState } from 'react';
import { api, ApiError, isMockApi, type RedeemRequest, type ShopCatalog } from '../api';
import { useDashboard } from '../layout/Layout';
import { RedeemDialog, type RedeemTarget } from '../shop/RedeemDialog';
import { OwnedItems, WalletTransactionHistory } from '../shop/ShopHistory';
import { ShopView } from '../shop/ShopView';
import { useApp } from '../state/AppState';
import { num } from '../ui/format';
import { useAsync } from '../ui/useAsync';

type Selected = { kind: 'item' | 'offer'; id: string } | null;

/**
 * Trang Cửa hàng (route /cua-hang) – module dùng chung cho mọi môn.
 * Giá, số dư, quyền sở hữu, trạng thái lấy từ API. Chỉ trừ xu sau khi người dùng xác nhận trong dialog;
 * server kiểm tra lại toàn bộ và xử lý trong 1 transaction, Idempotency-Key chống trừ trùng.
 */
export function ShopPage() {
  const { subject } = useApp();
  const { dashboard, reload: reloadDash } = useDashboard();
  const catalog = useAsync<ShopCatalog | undefined>(() => (subject?.features.shop ? api.getShopCatalog(subject.id) : Promise.resolve(undefined)), [subject?.id, subject?.features.shop]);
  const txs = useAsync(() => (subject?.features.shop ? api.listWalletTransactions(subject.id) : Promise.resolve([])), [subject?.id]);

  const [selected, setSelected] = useState<Selected>(null);
  const [busy, setBusy] = useState(false);
  const [dialogError, setDialogError] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const inFlight = useRef(false);
  // Một Idempotency-Key cho mỗi (vật phẩm, giá) đang xác nhận. Lỗi mạng giữ key để thử lại không bị trừ hai lần.
  const keys = useRef(new Map<string, string>());

  const open = useCallback((kind: 'item' | 'offer', id: string) => { setDialogError(null); setNotice(null); setSelected({ kind, id }); }, []);
  const close = useCallback(() => { if (!inFlight.current) setSelected(null); }, []);

  if (!subject) return null;
  if (!subject.features.shop) return <div className="state">Cửa hàng chưa được bật cho môn học này.</div>;

  // Luôn lấy bản mới nhất từ catalog (giá/trạng thái có thể vừa đổi)
  const target: RedeemTarget | null = !selected || !catalog.data ? null
    : selected.kind === 'item'
      ? (() => { const item = catalog.data.items.find((i) => i.id === selected.id); return item ? { kind: 'item', item } : null; })()
      : (() => { const offer = catalog.data.offers.find((o) => o.id === selected.id); return offer ? { kind: 'offer', offer } : null; })();

  async function confirm() {
    if (!subject || !target || inFlight.current) return;
    const x = target.kind === 'item' ? target.item : target.offer;
    const req: RedeemRequest = { kind: target.kind, id: x.id, expectedPriceCoins: x.priceCoins };
    const slot = `${req.kind}:${req.id}:${req.expectedPriceCoins}`;
    const key = keys.current.get(slot) ?? crypto.randomUUID();
    keys.current.set(slot, key);
    inFlight.current = true;
    setBusy(true);
    setDialogError(null);
    try {
      const r = await api.redeem(subject.id, req, key);
      keys.current.delete(slot);
      setSelected(null);
      setNotice({ ok: true, text: `${r.message}. Số dư còn ${num(r.coins)} xu.` });
    } catch (e) {
      const status = e instanceof ApiError ? e.status : 0;
      if (status >= 400 && status < 500) keys.current.delete(slot); // server đã từ chối, lần sau là giao dịch mới
      setDialogError(messageFor(e));
    } finally {
      inFlight.current = false;
      setBusy(false);
      // Đồng bộ lại số dư, quyền sở hữu, giá, lịch sử từ server sau mọi kết quả
      catalog.reload();
      reloadDash();
      txs.reload();
    }
  }

  return (
    <>
      <ShopView
        subject={subject}
        catalog={catalog.data}
        error={catalog.error}
        onRetry={catalog.reload}
        coins={dashboard?.coins}
        onOpenItem={(g) => open('item', g.id)}
        onOpenOffer={(o) => open('offer', o.id)}
        mockNote={isMockApi ? 'Dữ liệu minh hoạ (mock API)' : undefined}
        notice={<div aria-live="polite">{notice && <div className={`notice ${notice.ok ? 'notice--ok' : 'notice--err'}`} role="status">{notice.text}</div>}</div>}
        footer={catalog.data && (
          <div className="shop-extra">
            <OwnedItems items={catalog.data.items} offers={catalog.data.offers} />
            <WalletTransactionHistory data={txs.data} error={txs.error} onRetry={txs.reload} />
          </div>
        )}
      />
      {target && (
        <RedeemDialog
          key={`${target.kind}:${selected?.id}`}
          target={target}
          coins={dashboard?.coins}
          busy={busy}
          error={dialogError}
          learnHref={subject.features.lessons ? '/khoa-hoc' : undefined}
          onConfirm={confirm}
          onClose={close}
        />
      )}
    </>
  );
}

function messageFor(e: unknown): string {
  if (e instanceof ApiError) {
    switch (e.code) {
      case 'price_changed': return `${e.message} Giá mới đã được cập nhật.`;
      case 'insufficient_coins': return e.message;
      case 'already_owned': return 'Bạn đã sở hữu vật phẩm này rồi.';
      case 'not_available': return 'Vật phẩm hiện chưa mở bán.';
      case 'shop_disabled': return 'Cửa hàng đang tạm tắt cho môn học này.';
    }
    if (e.status >= 500) return 'Máy chủ đang bận. Vui lòng thử lại; bạn sẽ không bị trừ xu hai lần.';
    return e.message;
  }
  return 'Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại; bạn sẽ không bị trừ xu hai lần.';
}
