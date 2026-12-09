import { useEffect, useState, type ReactNode } from 'react';
import { Bell, Clock } from 'lucide-react';
import { assetSize } from '../theme/assets';
import { Img } from '../ui/Img';

/** Ảnh rộng (≥ 3:1) phủ toàn banner; ảnh hẹp đặt bên phải trên nền ảnh theme. */
const WIDE_RATIO = 3;

interface Props {
  /** Ảnh banner của theme (bannerRight / ảnh header của trang). */
  art?: string;
  /** Mascot thay thế khi theme không có banner. */
  mascot?: string;
  className?: string;
  children: ReactNode;
}

/**
 * Banner dùng chung mọi trang: ảnh theme hiện rõ toàn chiều ngang, chữ nằm trong khung kem mờ
 * bên trái, chuông + đồng hồ ở góc phải trên. Không có ảnh → dùng ảnh nền theme (--bg-image).
 */
export function PageBanner({ art, mascot, className = '', children }: Props) {
  const size = assetSize(art);
  const wide = !!art && (!size || size[0] / size[1] >= WIDE_RATIO);
  return (
    <header className={`page-banner${wide ? ' page-banner--wide' : ' page-banner--side'} ${className}`.trim()}>
      {art ? (
        <div className="page-banner-art" aria-hidden>
          <Img path={art} alt="" fit="cover" priority />
        </div>
      ) : mascot ? (
        <div className="page-banner-mascot" aria-hidden>
          <Img path={mascot} alt="" priority />
        </div>
      ) : null}
      <div className="page-banner-panel">{children}</div>
      <BannerTools />
    </header>
  );
}

/** Chuông thông báo (chưa có hệ thống thông báo → chỉ là nút giao diện) + đồng hồ giây. */
export function BannerTools() {
  return (
    <div className="page-banner-tools">
      <button type="button" className="banner-bell" aria-label="Thông báo (chưa có thông báo mới)" title="Chưa có thông báo mới">
        <Bell size={20} strokeWidth={2.2} />
      </button>
      <LiveClock />
    </div>
  );
}

/** Tách riêng để chỉ đồng hồ render lại mỗi giây, không render lại cả banner. */
function LiveClock() {
  const now = useNow(1000);
  return (
    <div className="banner-clock" role="timer" aria-label="Thời gian hiện tại">
      <Clock size={20} strokeWidth={2.2} aria-hidden />
      <div>
        <strong>{now.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false })}</strong>
        <span>{now.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' })}</span>
      </div>
    </div>
  );
}

export function useNow(ms = 30_000) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), ms);
    return () => clearInterval(t);
  }, [ms]);
  return now;
}
