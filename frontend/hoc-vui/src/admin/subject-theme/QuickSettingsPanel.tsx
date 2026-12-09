import { useState } from 'react';
import { Check, Image as ImageIcon, LayoutGrid, Monitor, Palette, Pencil, Plus, Rows2, Rows3, Settings, Smartphone, StretchHorizontal, Tablet, ToggleRight, Cat } from 'lucide-react';
import type { Subject } from '../../api';
import { featureAvailable, featureEnabled, UI_FEATURES } from '../../theme/features';
import { activePalette, applyPalette, PALETTES } from '../../theme/palettes';
import type { Density, ResolvedTheme, SubjectThemeConfig, ThemePack, UiFeatureKey } from '../../theme/types';
import { Img } from '../../ui/Img';
import { Switch, SectionTitle } from '../ui';
import { AssetPicker, assetsFor, type AssetSlot } from './AssetPicker';
import { VeilSlider } from './VeilSlider';

export type Device = 'desktop' | 'tablet' | 'mobile';
export const DEVICE_WIDTH: Record<Device, number> = { desktop: 1440, tablet: 768, mobile: 390 };

interface Props {
  config: SubjectThemeConfig;
  pack?: ThemePack;
  theme: ResolvedTheme;
  subject: Subject;
  onChange: (fn: (c: SubjectThemeConfig) => SubjectThemeConfig) => void;
  device: Device;
  onDevice: (d: Device) => void;
  onCustomColors: () => void;
  disabled?: boolean;
}

/** Panel thiết lập nhanh: cùng state với workspace và preview (không có state riêng). */
export function QuickSettingsPanel({ config, pack, theme, subject, onChange, device, onDevice, onCustomColors, disabled }: Props) {
  const [picker, setPicker] = useState<AssetSlot | null>(null);
  const palette = activePalette(config.override?.tokens);
  const setAsset = (slot: AssetSlot, v?: string) => onChange((c) => ({ ...c, override: { ...c.override, assets: clean({ ...c.override?.assets, [slot]: v }) } }));

  // Gợi ý: ảnh của gói đang chọn trước, sau đó ảnh khác trong thư viện; tối đa 4 ô
  const root = pack?.assetRoot ?? 'admin-cinematic/';
  const suggest = (slot: AssetSlot, current?: string) => {
    const all = assetsFor(slot);
    const own = all.filter((p) => p.startsWith(root) && (root !== '' || !p.includes('/assets/')));
    const list = [current, ...own, ...all].filter((p, i, a): p is string => !!p && a.indexOf(p) === i);
    return list.slice(0, 4);
  };
  const mascots = suggest('sidebarMascot', theme.assets.sidebarMascot);
  const backgrounds = suggest('background', theme.assets.background);

  return (
    <aside className="adm-panel adm-quick" aria-labelledby="adm-quick-title">
      <h2 id="adm-quick-title" className="adm-quick-title"><Settings size={22} aria-hidden /> Thiết lập nhanh</h2>
      <fieldset className="adm-quick-body" disabled={disabled}>
        <SectionTitle icon={<Palette size={18} />} action={<button type="button" className="adm-btn adm-btn--ghost adm-btn--xs" onClick={onCustomColors}><Pencil size={14} /> Tùy chỉnh</button>}>Màu sắc chủ đạo</SectionTitle>
        <div className="adm-swatches" role="radiogroup" aria-label="Bảng màu">
          {PALETTES.map((p) => (
            <label key={p.id} className={`adm-swatch${palette === p.id ? ' is-checked' : ''}`} style={{ background: p.swatch }} title={p.label}>
              <input type="radio" name="palette" className="sr-only" checked={palette === p.id} aria-label={p.label}
                onChange={() => onChange((c) => ({ ...c, override: { ...c.override, tokens: clean(applyPalette(c.override?.tokens, p.id)) } }))} />
              {palette === p.id && <Check size={18} strokeWidth={3} aria-hidden />}
            </label>
          ))}
        </div>

        <SectionTitle icon={<Cat size={18} />}>Linh vật (Mascot)</SectionTitle>
        <div className="adm-thumbs" role="radiogroup" aria-label="Linh vật">
          {mascots.map((p) => (
            <ThumbOption key={p} path={p} checked={theme.assets.sidebarMascot === p} name="mascot" onChange={() => setAsset('sidebarMascot', p === pack?.assets.sidebarMascot ? undefined : p)} />
          ))}
          <button type="button" className="adm-thumb-add" onClick={() => setPicker('sidebarMascot')}><Plus size={18} /><span>Thêm</span></button>
        </div>

        <SectionTitle icon={<ImageIcon size={18} />}>Background (Nền trang)</SectionTitle>
        <div className="adm-thumbs adm-thumbs--cover" role="radiogroup" aria-label="Ảnh nền">
          {backgrounds.map((p) => (
            <ThumbOption key={p} path={p} cover checked={theme.assets.background === p} name="bg" onChange={() => setAsset('background', p === pack?.assets.background ? undefined : p)} />
          ))}
          <button type="button" className="adm-thumb-add" aria-label="Chọn ảnh nền khác" onClick={() => setPicker('background')}><Plus size={18} /></button>
        </div>
        <VeilSlider compact value={theme.backgroundVeil ?? 30} onChange={(v) => onChange((c) => ({ ...c, backgroundVeil: v }))} />

        <SectionTitle icon={<ToggleRight size={18} />}>Bật/Tắt tính năng (Module học sinh)</SectionTitle>
        <ModuleToggleList config={config} pack={pack} subject={subject} onChange={onChange} />

        <SectionTitle icon={<LayoutGrid size={18} />}>Mật độ bố cục</SectionTitle>
        <DensitySelector value={theme.density ?? 'comfortable'} onChange={(d) => onChange((c) => ({ ...c, density: d }))} />

        <SectionTitle icon={<Monitor size={18} />}>Xem trước theo thiết bị</SectionTitle>
        <DeviceSelector value={device} onChange={onDevice} />
      </fieldset>

      {picker && (
        <AssetPicker
          slot={picker}
          value={config.override?.assets?.[picker]}
          themeValue={pack?.assets[picker] as string | undefined}
          onPick={(v) => setAsset(picker, v)}
          onClose={() => setPicker(null)}
        />
      )}
    </aside>
  );
}

function ThumbOption({ path, checked, onChange, name, cover }: { path: string; checked: boolean; onChange: () => void; name: string; cover?: boolean }) {
  return (
    <label className={`adm-thumb${checked ? ' is-checked' : ''}`} title={path.split('/').pop()}>
      <input type="radio" name={name} className="sr-only" checked={checked} onChange={onChange} aria-label={path.split('/').pop()} />
      <Img path={path} alt="" fit={cover ? 'cover' : 'contain'} />
      {checked && <span className="adm-thumb-check" aria-hidden><Check size={12} strokeWidth={3} /></span>}
    </label>
  );
}

/** Danh sách module theo registry. Module môn chưa có -> khoá và ghi rõ, không bật được. */
export function ModuleToggleList({ config, pack, subject, onChange }: { config: SubjectThemeConfig; pack?: ThemePack; subject: Subject; onChange: Props['onChange'] }) {
  const set = (k: UiFeatureKey, v: boolean) => onChange((c) => ({ ...c, features: { ...c.features, [k]: v } }));
  return (
    <ul className="adm-modules">
      {UI_FEATURES.map((f) => {
        const available = featureAvailable(f, subject);
        const on = featureEnabled(f, subject, config.features, pack?.defaults?.features);
        return (
          <li key={f.key} className={available ? '' : 'is-unavailable'}>
            <Img path={f.icon} alt="" className="adm-module-ic" />
            <span className="adm-module-text"><strong>{f.label}</strong> <small>({available ? f.hint : 'môn chưa có module này'})</small></span>
            <Switch checked={on} disabled={!available} label={`${on ? 'Tắt' : 'Bật'} ${f.label}`} onChange={(v) => set(f.key, v)} />
          </li>
        );
      })}
    </ul>
  );
}

const DENSITY: { key: Density; label: string; icon: typeof Rows2 }[] = [
  { key: 'comfortable', label: 'Rộng thoáng', icon: StretchHorizontal },
  { key: 'balanced', label: 'Cân bằng', icon: Rows2 },
  { key: 'compact', label: 'Gọn gàng', icon: Rows3 },
];

export function DensitySelector({ value, onChange }: { value: Density; onChange: (d: Density) => void }) {
  return (
    <div className="adm-choice3" role="radiogroup" aria-label="Mật độ bố cục">
      {DENSITY.map(({ key, label, icon: Icon }) => (
        <label key={key} className={`adm-choice${value === key ? ' is-checked' : ''}`}>
          <input type="radio" name="density" className="sr-only" checked={value === key} onChange={() => onChange(key)} />
          <Icon size={22} aria-hidden />
          <span>{label}</span>
          {value === key && <span className="adm-choice-check" aria-hidden><Check size={12} strokeWidth={3} /></span>}
        </label>
      ))}
    </div>
  );
}

const DEVICES: { key: Device; label: string; icon: typeof Monitor }[] = [
  { key: 'desktop', label: 'Desktop', icon: Monitor },
  { key: 'tablet', label: 'Tablet', icon: Tablet },
  { key: 'mobile', label: 'Mobile', icon: Smartphone },
];

export function DeviceSelector({ value, onChange }: { value: Device; onChange: (d: Device) => void }) {
  return (
    <div className="adm-choice3 adm-choice3--row" role="radiogroup" aria-label="Thiết bị xem trước">
      {DEVICES.map(({ key, label, icon: Icon }) => (
        <label key={key} className={`adm-choice adm-choice--row${value === key ? ' is-checked' : ''}`}>
          <input type="radio" name="device" className="sr-only" checked={value === key} onChange={() => onChange(key)} />
          <Icon size={18} aria-hidden /><span>{label}</span>
        </label>
      ))}
    </div>
  );
}

export function clean<T extends object>(o: T): T | undefined {
  const e = Object.entries(o).filter(([, v]) => v !== undefined && v !== '');
  return e.length ? (Object.fromEntries(e) as T) : undefined;
}
