import { Check, Info, LayoutTemplate } from 'lucide-react';
import type { ThemePack } from '../../theme/types';
import { Img } from '../../ui/Img';

/** Lưới chọn gói chủ đề (radio group, 2 cột desktop / 1 cột mobile). Thumbnail chỉ là ảnh minh hoạ. */
export function ThemePackGrid({ packs, value, publishedId, onChange, name = 'theme-pack' }: {
  packs: ThemePack[]; value: string | null; publishedId?: string | null; onChange: (id: string | null) => void; name?: string;
}) {
  return (
    <div className="adm-theme-grid" role="radiogroup" aria-label="Gói chủ đề">
      {packs.map((p) => <ThemePackCard key={p.id} pack={p} name={name} checked={value === p.id} published={publishedId === p.id} onSelect={() => onChange(p.id)} />)}
      <label className={`adm-theme-none${value === null ? ' is-checked' : ''}`}>
        <input type="radio" name={name} checked={value === null} onChange={() => onChange(null)} />
        <LayoutTemplate size={20} aria-hidden />
        <span><strong>Không dùng gói chủ đề</strong><small>Giao diện chuẩn Học Vui (mặc định), không ảnh nền.</small></span>
        {value === null && <Check size={18} className="adm-theme-none-check" aria-hidden />}
      </label>
    </div>
  );
}

export function ThemePackCard({ pack, checked, published, onSelect, name }: { pack: ThemePack; checked: boolean; published: boolean; onSelect: () => void; name: string }) {
  const thumb = pack.thumbnail ?? pack.assets.background;
  return (
    <label className={`adm-theme-card${checked ? ' is-checked' : ''}`}>
      <input type="radio" name={name} checked={checked} onChange={onSelect} className="sr-only" />
      <span className="adm-theme-thumb">
        {thumb ? <Img path={thumb} alt="" fit="cover" /> : <span className="adm-theme-thumb-empty" />}
        {checked && <span className="adm-theme-check" aria-hidden><Check size={20} strokeWidth={3} /></span>}
      </span>
      <span className="adm-theme-meta">
        <span className="adm-theme-name">
          <strong>{pack.name}</strong>
          {pack.description && <span className="adm-tip" title={pack.description}><Info size={15} aria-hidden /></span>}
          {published && <span className="adm-pill adm-pill--gold">Đang áp dụng</span>}
          {pack.group && <span className="adm-pill">{pack.group}</span>}
        </span>
        {pack.description && <small>{pack.description}</small>}
      </span>
    </label>
  );
}
