import { useMemo, useState } from 'react';
import { Upload } from 'lucide-react';
import type { SubjectOverride } from '../../theme/types';
import { ALLOWED_ASSETS, ASSET_KIND_RULES } from '../../theme/validate';
import { Img } from '../../ui/Img';
import { Modal } from '../ui';

export type AssetSlot = keyof NonNullable<SubjectOverride['assets']>;

export const SLOT_LABEL: Record<AssetSlot, string> = {
  background: 'Ảnh nền trang',
  bannerRight: 'Banner đầu trang',
  bannerMascot: 'Mascot banner (khi không có banner)',
  sidebarMascot: 'Linh vật (mascot) sidebar',
  shopMascot: 'Mascot khu cửa hàng',
  logo: 'Logo',
  defaultAvatar: 'Avatar mặc định',
};

const PACK_LABEL: [string, string][] = [
  ['admin-cinematic/', 'Gói Admin cinematic'],
  ['ic3-spark/', 'Gói IC3 Spark'],
  ['shop-cinematic/', 'Gói Cửa hàng'],
  ['logistics-course/', 'Gói Khóa học Logistics'],
  ['', 'Gói Warehouse V3'],
];
const packOf = (p: string) => PACK_LABEL.find(([root]) => p.startsWith(root))?.[1] ?? 'Khác';

/** Ảnh trong thư viện (allowlist từ manifest) hợp lệ cho vị trí này. */
export function assetsFor(slot: AssetSlot): string[] {
  const rule = ASSET_KIND_RULES[slot];
  return ALLOWED_ASSETS.filter((p) => rule.test('/' + p));
}

/** Chọn ảnh từ thư viện asset; "Theo gói chủ đề" = bỏ ghi đè. Upload cần API backend (chưa có). */
export function AssetPicker({ slot, value, themeValue, onPick, onClose }: {
  slot: AssetSlot; value?: string; themeValue?: string; onPick: (path: string | undefined) => void; onClose: () => void;
}) {
  const all = useMemo(() => assetsFor(slot), [slot]);
  const groups = useMemo(() => {
    const m = new Map<string, string[]>();
    for (const p of all) m.set(packOf(p), [...(m.get(packOf(p)) ?? []), p]);
    return [...m.entries()];
  }, [all]);
  const [pick, setPick] = useState<string | undefined>(value);
  const cover = slot === 'background' || slot === 'bannerRight';

  return (
    <Modal
      title={`Chọn ${SLOT_LABEL[slot].toLowerCase()}`}
      onClose={onClose}
      wide
      footer={
        <>
          <button type="button" className="adm-btn adm-btn--ghost" disabled title="Cần API upload backend: kiểm tra MIME + magic bytes, giới hạn dung lượng, không nhận SVG/HTML. Xem README.">
            <Upload size={16} /> Tải ảnh lên
          </button>
          <span className="adm-spacer" />
          <button type="button" className="adm-btn adm-btn--ghost" onClick={onClose}>Hủy</button>
          <button type="button" className="adm-btn adm-btn--primary" onClick={() => { onPick(pick); onClose(); }}>Chọn ảnh</button>
        </>
      }
    >
      <div className="adm-asset-grid" role="radiogroup" aria-label={SLOT_LABEL[slot]}>
        <label className={`adm-asset${pick === undefined ? ' is-checked' : ''}`}>
          <input type="radio" name="asset" className="sr-only" checked={pick === undefined} onChange={() => setPick(undefined)} />
          <span className={`adm-asset-img${cover ? ' is-cover' : ''}`}>{themeValue ? <Img path={themeValue} alt="" fit={cover ? 'cover' : 'contain'} /> : <em>Không có</em>}</span>
          <small>Theo gói chủ đề</small>
        </label>
      </div>
      {groups.map(([g, items]) => (
        <fieldset key={g} className="adm-asset-group">
          <legend>{g}</legend>
          <div className="adm-asset-grid">
            {items.map((p) => (
              <label key={p} className={`adm-asset${pick === p ? ' is-checked' : ''}`} title={p}>
                <input type="radio" name="asset" className="sr-only" checked={pick === p} onChange={() => setPick(p)} />
                <span className={`adm-asset-img${cover ? ' is-cover' : ''}`}><Img path={p} alt="" fit={cover ? 'cover' : 'contain'} /></span>
                <small>{p.split('/').pop()}</small>
              </label>
            ))}
          </div>
        </fieldset>
      ))}
    </Modal>
  );
}
