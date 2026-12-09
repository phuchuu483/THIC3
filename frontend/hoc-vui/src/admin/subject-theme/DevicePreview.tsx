import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { LayoutDashboard, Store } from 'lucide-react';
import type { Subject } from '../../api';
import { DashboardView } from '../../dashboard/DashboardView';
import { AppShell } from '../../layout/AppShell';
import { applyShopTheme } from '../../shop/shopThemes';
import { ShopView } from '../../shop/ShopView';
import type { ResolvedTheme } from '../../theme/types';
import { DEVICE_WIDTH, type Device } from './QuickSettingsPanel';
import { sampleCatalog, sampleDashboard, SAMPLE_USER } from './previewSample';

export type PreviewPage = 'dashboard' | 'shop';

/**
 * Live Preview: render đúng AppShell + DashboardView/ShopView của học sinh với theme bản nháp và dữ liệu minh hoạ.
 * Khung `inert`: không tương tác, không gọi API mutation, không cấp xu.
 */
export function DevicePreview({ subject, theme, device, page, maxHeight }: { subject: Subject; theme: ResolvedTheme; device: Device; page: PreviewPage; maxHeight?: number }) {
  const d = useMemo(() => sampleDashboard(theme), [theme]);
  const catalog = useMemo(() => sampleCatalog(theme), [theme]);
  const shop = page === 'shop' && subject.features.shop;
  return (
    <PreviewFrame width={DEVICE_WIDTH[device]} maxHeight={maxHeight}>
      {shop ? (
        <AppShell preview hideHero user={SAMPLE_USER} subjects={[subject]} subject={subject} theme={applyShopTheme(theme)} coins={d.coins}>
          <ShopView subject={subject} catalog={catalog} coins={d.coins} mockNote="Dữ liệu minh họa – xem trước giao diện" />
        </AppShell>
      ) : (
        <AppShell preview user={SAMPLE_USER} subjects={[subject]} subject={subject} theme={theme} coins={d.coins}>
          <DashboardView d={d} subject={subject} user={SAMPLE_USER} />
        </AppShell>
      )}
    </PreviewFrame>
  );
}

export function PreviewPageTabs({ value, onChange, shopEnabled }: { value: PreviewPage; onChange: (p: PreviewPage) => void; shopEnabled: boolean }) {
  return (
    <div className="adm-seg" role="radiogroup" aria-label="Trang xem trước">
      <label className={value === 'dashboard' ? 'is-checked' : ''}>
        <input type="radio" className="sr-only" name="pv-page" checked={value === 'dashboard'} onChange={() => onChange('dashboard')} />
        <LayoutDashboard size={16} aria-hidden /> Trang chủ
      </label>
      <label className={`${value === 'shop' ? 'is-checked' : ''}${shopEnabled ? '' : ' is-disabled'}`} title={shopEnabled ? undefined : 'Module Cửa hàng đang tắt'}>
        <input type="radio" className="sr-only" name="pv-page" checked={value === 'shop'} disabled={!shopEnabled} onChange={() => onChange('shop')} />
        <Store size={16} aria-hidden /> Cửa hàng
      </label>
    </div>
  );
}

/** Render đúng chiều rộng thiết bị rồi thu nhỏ cho vừa khung (container queries của AppShell chạy theo bề rộng thật). */
export function PreviewFrame({ width, maxHeight, children }: { width: number; maxHeight?: number; children: React.ReactNode }) {
  const outer = useRef<HTMLDivElement>(null);
  const [avail, setAvail] = useState(width);
  useLayoutEffect(() => {
    const el = outer.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setAvail(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const height = width >= 1024 ? 900 : width >= 700 ? 1024 : 800;
  let scale = Math.min(1, avail / width);
  if (maxHeight) scale = Math.min(scale, maxHeight / height);
  return (
    <div className="adm-preview-outer" ref={outer} style={{ height: height * scale }}>
      <div className="adm-preview-frame" inert style={{ width, height, transform: `scale(${scale})`, left: Math.max(0, (avail - width * scale) / 2) }}>
        {children}
      </div>
    </div>
  );
}
