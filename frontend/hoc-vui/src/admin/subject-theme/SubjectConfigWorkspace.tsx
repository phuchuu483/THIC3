import { useState, type ReactNode } from 'react';
import { Columns2, Eye, House, Image as ImageIcon, Info, Layers, LayoutGrid, Maximize2, Palette, RotateCcw, Shapes, Sparkles } from 'lucide-react';
import type { AdminThemeSummary, Subject } from '../../api';
import { subjectLabel } from '../../layout/Header';
import { SHOP_THEME_PACKS } from '../../shop/shopThemes';
import { UI_FEATURES, featureEnabled } from '../../theme/features';
import { activePalette, PALETTES } from '../../theme/palettes';
import { isCustomEnabled } from '../../theme/resolveTheme';
import { SUBJECT_ICONS, subjectIconPath } from '../../theme/subjectIcons';
import { THEME_PACKS } from '../../theme/themePacks';
import type { ColorToken, ResolvedTheme, SubjectThemeConfig, ThemePack } from '../../theme/types';
import { COLOR_TOKEN_KEYS } from '../../theme/validate';
import { Img } from '../../ui/Img';
import { SectionTitle } from '../ui';
import { AssetPicker, SLOT_LABEL, type AssetSlot } from './AssetPicker';
import { DevicePreview, PreviewPageTabs, type PreviewPage } from './DevicePreview';
import { clean, DensitySelector, DeviceSelector, ModuleToggleList, type Device } from './QuickSettingsPanel';
import { ThemePackGrid } from './ThemePackGrid';
import { VeilSlider } from './VeilSlider';
import { STATUS_LABEL, type SubjectUiStatus } from './useSubjectThemeEditor';
import { VersionHistory } from './VersionHistory';

export type WorkspaceTab = 'overview' | 'colors' | 'banner' | 'icons' | 'layout' | 'preview';
const TABS: { key: WorkspaceTab; label: string; icon: typeof House }[] = [
  { key: 'overview', label: 'Tổng quan', icon: House },
  { key: 'colors', label: 'Màu sắc & Chủ đề', icon: Palette },
  { key: 'banner', label: 'Banner & Background', icon: ImageIcon },
  { key: 'icons', label: 'Biểu tượng & Minh họa', icon: Shapes },
  { key: 'layout', label: 'Bố cục & Tính năng', icon: LayoutGrid },
  { key: 'preview', label: 'Xem trước học sinh', icon: Eye },
];
const TOKEN_LABEL: Record<ColorToken, string> = {
  primary: 'Màu chính', secondary: 'Màu phụ', card: 'Nền thẻ', text: 'Chữ', accent: 'Nhấn (xu/vàng)', border: 'Viền', surface: 'Nền trang',
};
const PICKABLE = THEME_PACKS.filter((p) => p.id !== 'default').sort((a, b) => (a.group === 'Logistics' ? -1 : 0) - (b.group === 'Logistics' ? -1 : 0));
const fileName = (p?: string) => (p ? p.split('/').pop() : 'không có');

interface Props {
  subject: Subject;
  status: SubjectUiStatus;
  summary?: AdminThemeSummary;
  config: SubjectThemeConfig;
  pack?: ThemePack;
  /** Theme của bản đang sửa (luôn tính như đang bật tùy chỉnh, để chỉnh được cả khi đang tắt). */
  editTheme: ResolvedTheme;
  /** Theme + môn mà học sinh sẽ thấy nếu lưu bản này. */
  preview: { theme: ResolvedTheme; subject: Subject };
  publishedPreview: { theme: ResolvedTheme; subject: Subject };
  tab: WorkspaceTab;
  onTab: (t: WorkspaceTab) => void;
  onChange: (fn: (c: SubjectThemeConfig) => SubjectThemeConfig) => void;
  device: Device;
  onDevice: (d: Device) => void;
  onFullscreen: () => void;
  busy: boolean;
  onRollback: (v: number) => void;
  headerExtra?: ReactNode;
}

export function SubjectConfigWorkspace(p: Props) {
  const { subject, status, config, pack, editTheme, tab, onTab, onChange } = p;
  const [picker, setPicker] = useState<AssetSlot | null>(null);
  const [page, setPage] = useState<PreviewPage>('dashboard');
  const [compare, setCompare] = useState(false);
  const setAsset = (slot: AssetSlot, v?: string) => onChange((c) => ({ ...c, override: { ...c.override, assets: clean({ ...c.override?.assets, [slot]: v }) } }));
  const setToken = (k: ColorToken, v?: string) => onChange((c) => ({ ...c, override: { ...c.override, tokens: clean({ ...c.override?.tokens, [k]: v }) } }));
  // Đổi gói: bỏ ảnh ghi đè (ảnh thuộc gói cũ), giữ màu/module/mật độ
  const setTheme = (id: string | null) => onChange((c) => ({ ...c, themeId: id, override: { ...c.override, assets: undefined } }));
  const custom = isCustomEnabled(config);
  const icon = config.subjectIcon ?? subject.iconKey;

  const slotCard = (slot: AssetSlot, cover = false) => {
    const own = config.override?.assets?.[slot];
    const eff = editTheme.assets[slot] as string | undefined;
    return (
      <div key={slot} className="adm-slot">
        <span className={`adm-slot-img${cover ? ' is-cover' : ''}`}>{eff ? <Img path={eff} alt="" fit={cover ? 'cover' : 'contain'} /> : <em>Không có</em>}</span>
        <span className="adm-slot-text">
          <strong>{SLOT_LABEL[slot]}</strong>
          <small>{own ? `Ghi đè: ${fileName(own)}` : `Theo gói: ${fileName(eff)}`}</small>
        </span>
        <span className="adm-slot-actions">
          <button type="button" className="adm-btn adm-btn--soft adm-btn--xs" onClick={() => setPicker(slot)}>Đổi ảnh</button>
          {own && <button type="button" className="adm-btn adm-btn--ghost adm-btn--xs" onClick={() => setAsset(slot, undefined)}><RotateCcw size={14} /> Theo gói</button>}
        </span>
      </div>
    );
  };

  return (
    <section className="adm-panel adm-workspace" aria-labelledby="adm-ws-title">
      <div className="adm-ws-head">
        <span className="adm-ws-ic"><Img path={subjectIconPath(icon)} alt="" /></span>
        <div className="adm-ws-title">
          <h2 id="adm-ws-title">{subjectLabel(subject)} <span className={`adm-status-chip adm-status-chip--${status}`}>{status === 'applied' ? 'Đang sử dụng' : STATUS_LABEL[status]}</span></h2>
          <p className="adm-muted">Cấu hình giao diện người học cho môn {subject.name}.</p>
        </div>
        <div className="adm-base">
          <Layers size={22} aria-hidden />
          <div><strong>Mẫu giao diện nền (Base Layout) <span title="Mọi môn dùng chung bố cục học sinh chuẩn; gói chủ đề chỉ đổi màu, ảnh, module."><Info size={14} aria-hidden /></span></strong><small>Theo chuẩn Học Vui – layout học sinh IC3</small></div>
        </div>
        {p.headerExtra}
      </div>
      {!custom && <p className="adm-notice adm-notice--info">Giao diện tùy chỉnh đang <b>tắt</b>: học sinh thấy giao diện chuẩn. Cấu hình bên dưới vẫn được giữ để bật lại.</p>}

      <div className="adm-tabs" role="tablist" aria-label="Nhóm cấu hình">
        {TABS.map(({ key, label, icon: Icon }) => (
          <button key={key} type="button" role="tab" id={`adm-tab-${key}`} aria-controls="adm-tabpanel" aria-selected={tab === key} className={tab === key ? 'is-active' : ''} onClick={() => onTab(key)}>
            <Icon size={16} aria-hidden /> {label}
          </button>
        ))}
      </div>

      <div className="adm-tabpanel" id="adm-tabpanel" role="tabpanel" aria-labelledby={`adm-tab-${tab}`}>
        {tab === 'overview' && (
          <div className="adm-overview">
            <div className="adm-card adm-summary">
              <h3>Tóm tắt bản đang sửa</h3>
              <dl>
                <dt>Gói chủ đề</dt><dd>{pack?.name ?? 'Giao diện chuẩn (không gói)'}</dd>
                <dt>Bảng màu</dt><dd>{PALETTES.find((x) => x.id === activePalette(config.override?.tokens))?.label ?? 'Màu tùy chỉnh'}</dd>
                <dt>Linh vật</dt><dd>{fileName(editTheme.assets.sidebarMascot)}</dd>
                <dt>Nền trang</dt><dd>{fileName(editTheme.assets.background)}</dd>
                <dt>Mật độ</dt><dd>{{ comfortable: 'Rộng thoáng', balanced: 'Cân bằng', compact: 'Gọn gàng' }[editTheme.density ?? 'comfortable']}</dd>
                <dt>Module bật</dt><dd>{UI_FEATURES.filter((f) => featureEnabled(f, subject, config.features, pack?.defaults?.features)).map((f) => f.label).join(', ') || 'Không có'}</dd>
                <dt>Đang áp dụng</dt><dd>{p.summary?.published ? `v${p.summary.published.version} · ${new Date(p.summary.published.publishedAt ?? '').toLocaleString('vi-VN')}` : 'Chưa xuất bản (mặc định)'}</dd>
                <dt>Bản nháp</dt><dd>{p.summary?.draft ? `Lưu lần ${p.summary.draft.revision} · ${new Date(p.summary.draft.savedAt).toLocaleString('vi-VN')}` : 'Không có'}</dd>
              </dl>
            </div>
            <div className="adm-card adm-mini-preview">
              <div className="adm-row"><h3>Xem nhanh (bản nháp)</h3><span className="adm-pill">Dữ liệu minh họa</span>
                <button type="button" className="adm-btn adm-btn--ghost adm-btn--xs" onClick={p.onFullscreen}><Maximize2 size={14} /> Toàn màn hình</button></div>
              <DevicePreview subject={p.preview.subject} theme={p.preview.theme} device="desktop" page="dashboard" maxHeight={380} />
            </div>
            <VersionHistory subject={subject} publishedVersion={p.summary?.published?.version ?? 0} busy={p.busy} onRollback={p.onRollback}
              onLoadDraft={(v) => onChange(() => ({ ...v, subjectId: subject.id, version: 0, publishedAt: null, publishedBy: undefined, note: undefined }))} />
          </div>
        )}

        {tab === 'colors' && (
          <div className="adm-stack">
            <SectionTitle icon={<Sparkles size={20} />}>Chọn gói chủ đề (Theme pack)</SectionTitle>
            <p className="adm-muted adm-lead">Áp dụng phong cách đồ họa và màu sắc đặc thù cho môn {subject.name}. Ảnh thẻ chỉ là minh họa, xem giao diện thật ở tab Xem trước học sinh.</p>
            <ThemePackGrid packs={PICKABLE} value={config.themeId} publishedId={p.summary?.published?.themeId} onChange={setTheme} />

            <div className="adm-card">
              <SectionTitle icon={<Palette size={18} />}>Màu tùy chỉnh cho môn</SectionTitle>
              <div className="adm-token-grid">
                {COLOR_TOKEN_KEYS.map((k) => {
                  const own = config.override?.tokens?.[k];
                  return (
                    <div key={k} className="adm-token">
                      <input type="color" aria-label={TOKEN_LABEL[k]} value={(own ?? editTheme.tokens[k]).toLowerCase()} onChange={(e) => setToken(k, e.target.value.toUpperCase())} />
                      <span>{TOKEN_LABEL[k]}<small>{(own ?? editTheme.tokens[k]).toUpperCase()}{own ? ' · ghi đè' : ''}</small></span>
                      {own && <button type="button" className="adm-icon-btn" aria-label={`Bỏ ghi đè ${TOKEN_LABEL[k]}`} onClick={() => setToken(k, undefined)}><RotateCcw size={14} /></button>}
                    </div>
                  );
                })}
              </div>
            </div>

            <label className="adm-field adm-card">
              <span>Giao diện Cửa hàng</span>
              <select value={config.shopThemeId ?? ''} onChange={(e) => onChange((c) => ({ ...c, shopThemeId: e.target.value || null }))}>
                <option value="">— Theo gói chủ đề của môn —</option>
                {SHOP_THEME_PACKS.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
              <small className="adm-muted">Chỉ áp dụng trong trang Cửa hàng của môn này.</small>
            </label>
          </div>
        )}

        {tab === 'banner' && (
          <div className="adm-stack">
            <SectionTitle icon={<ImageIcon size={20} />}>Banner & Background</SectionTitle>
            <p className="adm-muted adm-lead">Ảnh lấy từ thư viện asset đã kiểm duyệt (manifest). Banner không chữ, tiêu đề môn hiển thị bằng HTML.</p>
            <div className="adm-slots">{slotCard('bannerRight', true)}{slotCard('background', true)}{slotCard('bannerMascot')}</div>
            <div className="adm-card">
              <VeilSlider value={editTheme.backgroundVeil ?? 30} onChange={(v) => onChange((c) => ({ ...c, backgroundVeil: v }))} />
            </div>
          </div>
        )}

        {tab === 'icons' && (
          <div className="adm-stack">
            <SectionTitle icon={<Shapes size={20} />}>Icon môn học</SectionTitle>
            <div className="adm-icon-grid" role="radiogroup" aria-label="Icon môn học">
              {Object.entries(SUBJECT_ICONS).map(([k, v]) => (
                <label key={k} className={`adm-icon-opt${(icon ?? 'other') === k ? ' is-checked' : ''}`}>
                  <input type="radio" name="subject-icon" className="sr-only" checked={(icon ?? 'other') === k}
                    onChange={() => onChange((c) => ({ ...c, subjectIcon: k === subject.iconKey ? undefined : k }))} />
                  <Img path={v.path} alt="" /><span>{v.label}</span>
                </label>
              ))}
            </div>
            <SectionTitle icon={<Sparkles size={20} />}>Linh vật & minh họa</SectionTitle>
            <div className="adm-slots">{slotCard('sidebarMascot')}{slotCard('shopMascot')}{slotCard('logo')}{slotCard('defaultAvatar')}</div>
          </div>
        )}

        {tab === 'layout' && (
          <div className="adm-stack adm-layout-tab">
            <div className="adm-card">
              <SectionTitle icon={<LayoutGrid size={18} />}>Module học sinh</SectionTitle>
              <p className="adm-muted">Tắt module sẽ ẩn menu và widget, bố cục tự co giãn. Lịch sử học tập, điểm và xu không bị xoá. Backend cũng chặn truy cập module đã tắt.</p>
              <ModuleToggleList config={config} pack={pack} subject={subject} onChange={onChange} />
            </div>
            <div className="adm-card">
              <SectionTitle icon={<LayoutGrid size={18} />}>Mật độ bố cục</SectionTitle>
              <DensitySelector value={editTheme.density ?? 'comfortable'} onChange={(d) => onChange((c) => ({ ...c, density: d }))} />
            </div>
          </div>
        )}

        {tab === 'preview' && (
          <div className="adm-stack">
            <div className="adm-preview-bar">
              <PreviewPageTabs value={page} onChange={setPage} shopEnabled={p.preview.subject.features.shop} />
              <DeviceSelector value={p.device} onChange={p.onDevice} />
              <label className="adm-inline-check"><input type="checkbox" checked={compare} onChange={(e) => setCompare(e.target.checked)} /> <Columns2 size={16} aria-hidden /> So sánh với bản đang áp dụng</label>
              <button type="button" className="adm-btn adm-btn--ghost adm-btn--xs" onClick={p.onFullscreen}><Maximize2 size={14} /> Toàn màn hình</button>
            </div>
            <p className="adm-muted"><span className="adm-pill">Dữ liệu minh họa</span> Dùng đúng giao diện học sinh, không ghi dữ liệu, không cấp xu.</p>
            <div className={compare ? 'adm-compare' : ''}>
              {compare && (
                <figure><figcaption>Đang áp dụng</figcaption>
                  <DevicePreview subject={p.publishedPreview.subject} theme={p.publishedPreview.theme} device={p.device} page={page} /></figure>
              )}
              <figure>{compare && <figcaption>Bản nháp</figcaption>}
                <DevicePreview subject={p.preview.subject} theme={p.preview.theme} device={p.device} page={page} /></figure>
            </div>
          </div>
        )}
      </div>

      {picker && (
        <AssetPicker slot={picker} value={config.override?.assets?.[picker]} themeValue={pack?.assets[picker] as string | undefined}
          onPick={(v) => setAsset(picker, v)} onClose={() => setPicker(null)} />
      )}
    </section>
  );
}
