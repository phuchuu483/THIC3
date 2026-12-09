import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AlertTriangle, ArrowDown, ArrowUp, Check, History, ImageIcon, RotateCcw, Save, Trash2, Undo2, Upload } from 'lucide-react';
import { api, type ProgramModuleKey, type Subject } from '../../api';
import { ASSIGNMENTS_THEMES } from '../../assignments/assignmentThemes';
import { AssignmentsView } from '../../assignments/AssignmentsView';
import {
  applyAssignmentsTheme, ASSIGNMENTS_ASSET_KIND, ASSIGNMENTS_ASSET_SLOTS, ASSIGNMENTS_COVER_KIND, ASSIGNMENTS_MODULES, resolveAssignmentsTheme,
} from '../../assignments/resolveAssignments';
import type { AssignmentsAssetSlot, AssignmentsModuleKey, ProgramAssignmentsConfig } from '../../assignments/types';
import { ATTEMPT_THEMES } from '../../attempt/attemptThemes';
import { AttemptResultView } from '../../attempt/AttemptResultView';
import { AttemptView } from '../../attempt/AttemptView';
import { applyAttemptTheme, ATTEMPT_ASSET_KIND, ATTEMPT_ASSET_SLOTS, ATTEMPT_MODULES, resolveAttemptTheme } from '../../attempt/resolveAttempt';
import type { AttemptAssetSlot, AttemptModuleKey, ProgramAttemptConfig } from '../../attempt/types';
import { AppShell } from '../../layout/AppShell';
import { ProgramCourseView } from '../../program/ProgramCourseView';
import { PROGRAM_HOME_THEMES } from '../../program/home/homeThemes';
import { ProgramHomeView } from '../../program/home/ProgramHomeView';
import { applyHomeTheme, HOME_ASSET_KIND, HOME_ASSET_SLOTS, HOME_WIDGETS, resolveProgramHome } from '../../program/home/resolveHome';
import type { HomeAssetSlot, HomeWidgetKey, ProgramHomeConfig } from '../../program/home/types';
import { PROGRAM_THEME_PACKS } from '../../program/programThemes';
import { applyProgramTheme, arrangeSubjects, resolveProgramTheme, subjectArt } from '../../program/resolveProgramTheme';
import type { ImagePosition, ProgramAssetSlot, ProgramSubjectOverride, ProgramThemeConfig } from '../../program/types';
import { PROGRAM_ASSET_KIND, PROGRAM_ASSET_SLOTS, PROGRAM_COVER_KIND, PROGRAM_ICON_KIND } from '../../program/validateProgramTheme';
import { useApp } from '../../state/AppState';
import type { ColorToken } from '../../theme/types';
import { ALLOWED_ASSETS } from '../../theme/validate';
import { Img } from '../../ui/Img';
import { ErrorBox, Loading } from '../../ui/States';
import { useAsync } from '../../ui/useAsync';
import { PreviewFrame } from '../subject-theme/DevicePreview';
import { DEVICE_WIDTH, DeviceSelector, type Device } from '../subject-theme/QuickSettingsPanel';
import { SAMPLE_USER } from '../subject-theme/previewSample';
import { Modal, SectionTitle, Switch } from '../ui';
import { sampleAssignments, sampleAttempt, sampleHomeDashboard, sampleProgramOverview, type PreviewDataset } from './programPreviewSample';
import { programConfigKey, useProgramThemeEditor } from './useProgramThemeEditor';
import './programAdmin.css';

const SLOT_LABEL: Record<ProgramAssetSlot, string> = {
  hero: 'Banner hero ngành',
  background: 'Ảnh nền trang',
  sidebarMascot: 'Mascot sidebar',
  programIcon: 'Icon ngành',
  certificateArt: 'Minh họa chứng nhận',
  certificateMascot: 'Mascot chứng nhận',
};
const MODULE_LABEL: Record<ProgramModuleKey, string> = {
  subjects: 'Danh sách môn học', roadmap: 'Lộ trình học', practice: 'Dự án & Thực hành', assessment: 'Đánh giá & Chứng nhận',
  resources: 'Tài liệu', achievements: 'Thành tích', missions: 'Nhiệm vụ', certificate: 'Chứng nhận',
};
const COLOR_LABEL: [ColorToken, string][] = [['primary', 'Màu chính'], ['secondary', 'Màu phụ'], ['card', 'Nền thẻ'], ['border', 'Viền'], ['accent', 'Điểm nhấn (vàng)'], ['text', 'Chữ']];
const HOME_SLOT_LABEL: Record<HomeAssetSlot, string> = {
  hero: 'Banner riêng trang chủ (trống = banner Khóa học)',
  background: 'Ảnh nền trang chủ',
  sidebarMascot: 'Mascot sidebar',
  pointsDecoration: 'Minh họa Điểm → Xu',
  shopDecoration: 'Minh họa Cửa hàng',
};
const emptyHome = (): ProgramHomeConfig => ({ enabled: false, themeId: null });
const ASSIGN_SLOT_LABEL: Record<AssignmentsAssetSlot, string> = {
  hero: 'Banner trang Bài tập',
  background: 'Ảnh nền trang',
  sidebarMascot: 'Mascot sidebar',
  encouragement: 'Banner khích lệ',
  heroIcon: 'Icon tiêu đề',
  emptyState: 'Mascot khi danh sách trống',
};
const emptyAssignments = (): ProgramAssignmentsConfig => ({ themeId: null });
const ATTEMPT_SLOT_LABEL: Record<AttemptAssetSlot, string> = {
  hero: 'Banner màn hình làm bài',
  resultHero: 'Banner màn hình kết quả',
  background: 'Ảnh nền trang',
  sidebarMascot: 'Mascot sidebar',
  guideMascot: 'Mascot hướng dẫn / xác nhận nộp',
  resultMascot: 'Mascot hoàn thành (đạt)',
  supportMascot: 'Mascot khích lệ (chưa đạt / chờ)',
};
const emptyAttempt = (): ProgramAttemptConfig => ({ themeId: null });
const attemptPackName = (id: string | null | undefined) => (id ? ATTEMPT_THEMES.find((p) => p.id === id)?.name ?? `${id} (không còn)` : 'Theo giao diện môn');
const assignPackName = (id: string | null | undefined) => (id ? ASSIGNMENTS_THEMES.find((p) => p.id === id)?.name ?? `${id} (không còn)` : 'Theo giao diện môn');
const homePackName = (id: string | null | undefined) => (id ? PROGRAM_HOME_THEMES.find((p) => p.id === id)?.name ?? `${id} (không còn)` : 'Theo giao diện môn');
const packName = (id: string | null | undefined) => (id ? PROGRAM_THEME_PACKS.find((p) => p.id === id)?.name ?? `${id} (không còn)` : 'Mặc định');

/** Đổi gói: bỏ bộ ảnh (assetKey) không có trong gói mới, giữ ảnh/thứ tự/ẩn khác. */
function keepValidKeys(subjects: ProgramThemeConfig['subjects'], keys?: Record<string, unknown>): ProgramThemeConfig['subjects'] {
  if (!subjects) return subjects;
  return Object.fromEntries(Object.entries(subjects).map(([id, o]) => [id, o.assetKey && !(keys && Object.hasOwn(keys, o.assetKey)) ? { ...o, assetKey: undefined } : o]));
}

type Picker = { title: string; rule: RegExp; value?: string; themeValue?: string; cover?: boolean; onPick: (v: string | undefined) => void };

/**
 * Admin > Giao diện trang Khóa học (theo ngành). Nhúng trong admin THIC3 > Cấu hình giao diện (ThemeAdminSection), route nội bộ /khoa-hoc?nganh=<programId>.
 * Base Layout + Theme Pack ngành + cấu hình ngành/môn + bật tắt module. Draft/published tách riêng, có version/rollback.
 */
export function AdminProgramThemePage() {
  const app = useApp();
  const programs = useAsync(() => api.listPrograms(), []);
  const [params, setParams] = useSearchParams();
  const list = programs.data ?? [];
  const programId = list.some((p) => p.id === params.get('nganh')) ? params.get('nganh')! : list[0]?.id ?? '';
  const program = list.find((p) => p.id === programId);
  const ed = useProgramThemeEditor(programId);
  const [device, setDevice] = useState<Device>('desktop');
  const [dataset, setDataset] = useState<PreviewDataset>('real');
  const [picker, setPicker] = useState<Picker | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [pendingProgram, setPendingProgram] = useState<string | null>(null);
  const [page, setPage] = useState<'course' | 'home' | 'assignments' | 'attempt'>('course');
  const [attemptView, setAttemptView] = useState<'training' | 'testing' | 'result'>('training');

  useEffect(() => {
    if (!ed.dirty) return;
    const h = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', h);
    return () => window.removeEventListener('beforeunload', h);
  }, [ed.dirty]);

  const c = ed.working;
  const pack = c?.themeId ? PROGRAM_THEME_PACKS.find((p) => p.id === c.themeId) : undefined;
  const pt = useMemo(() => (c ? resolveProgramTheme(c, PROGRAM_THEME_PACKS) : null), [c]);
  const ph = useMemo(() => (c ? resolveProgramHome(c) : null), [c]);
  const homeTheme = useMemo(() => (ph ? applyHomeTheme(app.theme, ph) : app.theme), [app.theme, ph]);
  const homeSample = useMemo(() => sampleHomeDashboard(homeTheme, ph?.pack ?? null), [homeTheme, ph]);
  const at = useMemo(() => (c ? resolveAssignmentsTheme(c) : null), [c]);
  const assignSample = useMemo(() => sampleAssignments(ed.subjects ?? [], at?.pack ?? null), [ed.subjects, at]);
  const att = useMemo(() => (c ? resolveAttemptTheme(c) : null), [c]);
  const attemptSample = useMemo(
    () => sampleAttempt(attemptView === 'testing' ? 'testing' : 'training', ed.subjects?.[0]?.name ?? 'Môn học mẫu', Object.keys(att?.assets.topics ?? {})),
    [attemptView, ed.subjects, att],
  );
  const overview = useMemo(
    () => (program && ed.subjects && ed.supported ? sampleProgramOverview(program, ed.subjects, pack, ed.supported, dataset) : null),
    [program, ed.subjects, ed.supported, pack, dataset],
  );

  if (programs.error) return <div className="adm-page-state"><ErrorBox error={programs.error} onRetry={programs.reload} /></div>;
  if (ed.error) return <div className="adm-page-state"><ErrorBox error={ed.error} onRetry={ed.reload} /></div>;
  if (!program || !c || !pt || !ph || !at || !att || !ed.subjects || !ed.supported || !overview) return <div className="adm-page-state"><Loading /></div>;

  const set = (fn: (c: ProgramThemeConfig) => ProgramThemeConfig) => ed.update(fn);
  const setAsset = (k: ProgramAssetSlot | 'heroPosition', v: string | undefined) =>
    set((x) => ({ ...x, override: { ...x.override, assets: { ...x.override?.assets, [k]: v } } }));
  const setToken = (k: ColorToken, v: string | undefined) => set((x) => ({ ...x, override: { ...x.override, tokens: { ...x.override?.tokens, [k]: v } } }));
  const setSubject = (id: string, patch: Partial<ProgramSubjectOverride>) =>
    set((x) => ({ ...x, subjects: { ...x.subjects, [id]: { ...x.subjects?.[id], ...patch } } }));
  const ordered = arrangeSubjects(ed.subjects.map((s, i) => ({ ...s, order: i })), { subjectOrder: c.subjectOrder ?? [], subjectOverrides: {} });
  const move = (id: string, d: -1 | 1) => set((x) => {
    const ids = ordered.map((s) => s.id);
    const i = ids.indexOf(id), j = i + d;
    if (j < 0 || j >= ids.length) return x;
    [ids[i], ids[j]] = [ids[j], ids[i]];
    return { ...x, subjectOrder: ids };
  });
  const status = ed.summary?.draft ? 'Bản nháp' : ed.summary?.published ? `Đã áp dụng v${ed.summary.published.version}` : 'Mặc định · chưa cấu hình';
  const differs = ed.dirty || !!ed.summary?.draft || programConfigKey(c) !== programConfigKey(ed.summary?.published);
  const choose = (id: string) => { if (id === programId) return; if (ed.dirty) setPendingProgram(id); else setParams({ nganh: id }); };
  const setHome = (patch: Partial<ProgramHomeConfig>) => set((x) => ({ ...x, home: { ...emptyHome(), ...x.home, ...patch } }));
  const setHomeAsset = (k: HomeAssetSlot | 'heroPosition', v: string | undefined) => setHome({ assets: { ...c.home?.assets, [k]: v } });
  const homePack = ph.pack;
  const setAssign = (patch: Partial<ProgramAssignmentsConfig>) => set((x) => ({ ...x, assignments: { ...emptyAssignments(), ...x.assignments, ...patch } }));
  const setAssignAsset = (k: AssignmentsAssetSlot | 'heroPosition', v: string | undefined) => setAssign({ assets: { ...c.assignments?.assets, [k]: v } });
  const setAssignToken = (k: ColorToken, v: string | undefined) => setAssign({ tokens: { ...c.assignments?.tokens, [k]: v } });
  const assignPack = at.pack;
  const setAttempt = (patch: Partial<ProgramAttemptConfig>) => set((x) => ({ ...x, attempt: { ...emptyAttempt(), ...x.attempt, ...patch } }));
  const setAttemptAsset = (k: AttemptAssetSlot | 'heroPosition', v: string | undefined) => setAttempt({ assets: { ...c.attempt?.assets, [k]: v } });
  const setAttemptToken = (k: ColorToken, v: string | undefined) => setAttempt({ tokens: { ...c.attempt?.tokens, [k]: v } });
  const attemptPack = att.pack;
  const [attX, attY] = (c.attempt?.assets?.heroPosition ?? att.assets.heroPosition ?? '60% 40%').split(' ').map((v) => Number(v.replace('%', '')));
  const [assignX, assignY] = (c.assignments?.assets?.heroPosition ?? at.assets.heroPosition ?? '62% 38%').split(' ').map((v) => Number(v.replace('%', '')));
  const coverKeys = [...new Set([...Object.keys(at.assets.covers), ...ed.subjects.map((s) => s.assetKey).filter((k): k is string => !!k)])];
  const [homeX, homeY] = (c.home?.assets?.heroPosition ?? ph.assets.heroPosition ?? pt.assets.heroPosition ?? '70% 50%').split(' ').map((v) => Number(v.replace('%', '')));
  const previewSubject = { ...(app.subject ?? ed.subjects[0]), features: { lessons: true, leaderboard: true, pointExchange: true, missions: true, badges: true, activity: true, shop: true } };
  const heroX = Number((c.override?.assets?.heroPosition ?? pt.assets.heroPosition ?? '70% 50%').split('%')[0]);

  return (
    <div className="apt-page">
      <section className="adm-panel apt-settings" aria-label="Thiết lập giao diện trang Khóa học">
        <div className="adm-panel-head">
          <h2>Giao diện Khóa học, Trang chủ, Bài tập &amp; Làm bài theo ngành</h2>
          <p className="adm-muted">Áp dụng cho trang Khóa học của <b>một ngành</b>. Theme môn (IC3, Warehouse, Cửa hàng) không bị thay đổi. Thứ tự ưu tiên: ghi đè ngành &gt; theme ngành &gt; mặc định.</p>
        </div>

        <label className="adm-field">Ngành
          <select className="apt-select" value={programId} onChange={(e) => choose(e.target.value)}>
            {list.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
          <small><span className={`adm-pill${ed.summary?.draft ? ' adm-pill--gold' : ed.summary?.published ? ' adm-pill--green' : ''}`}>{status}</span> · {ed.subjects.length} môn thuộc ngành</small>
        </label>

        <SectionTitle>Gói chủ đề ngành</SectionTitle>
        <div className="apt-packs" role="radiogroup" aria-label="Gói chủ đề ngành">
          {[null, ...PROGRAM_THEME_PACKS].map((p) => {
            const checked = (c.themeId ?? null) === (p?.id ?? null);
            return (
              <label key={p?.id ?? 'default'} className={`apt-pack${checked ? ' is-checked' : ''}`}>
                <input type="radio" className="sr-only" name="apt-pack" checked={checked} onChange={() => set((x) => ({ ...x, themeId: p?.id ?? null, subjects: keepValidKeys(x.subjects, p?.assets.subjects) }))} />
                <span className="apt-pack-thumb">{p?.thumbnail ? <Img path={p.thumbnail} alt="" fit="cover" /> : <span className="adm-theme-thumb-empty" />}</span>
                <span className="apt-pack-meta"><strong>{p?.name ?? 'Mặc định'}</strong><small>{p?.description ?? 'Không ảnh; giữ màu theme môn.'}</small></span>
                {checked && <span className="apt-pack-check" aria-hidden><Check size={14} strokeWidth={3} /></span>}
              </label>
            );
          })}
        </div>

        <SectionTitle>Hình ảnh</SectionTitle>
        <div className="apt-slots">
          {PROGRAM_ASSET_SLOTS.map((k) => {
            const ov = c.override?.assets?.[k];
            const val = ov ?? pt.assets[k];
            const cover = k === 'hero' || k === 'background';
            return (
              <div key={k} className="apt-slot">
                <span className={`apt-slot-img${cover ? ' is-cover' : ''}`}>{val ? <Img path={val} alt="" fit={cover ? 'cover' : 'contain'} /> : <ImageIcon aria-hidden />}</span>
                <span className="apt-slot-text"><b>{SLOT_LABEL[k]}</b><small>{ov ? 'Ghi đè ngành' : val ? 'Theo gói' : 'Không có'}</small></span>
                <button type="button" className="adm-btn adm-btn--ghost adm-btn--xs" onClick={() => setPicker({ title: SLOT_LABEL[k], rule: PROGRAM_ASSET_KIND[k], value: ov, themeValue: pack?.assets[k], cover, onPick: (v) => setAsset(k, v) })}>Đổi</button>
              </div>
            );
          })}
        </div>
        <label className="apt-range">
          <span>Vị trí ngang ảnh hero <b>{heroX}%</b></span>
          <input type="range" min={0} max={100} step={5} value={heroX} onChange={(e) => setAsset('heroPosition', `${e.target.value}% 50%` as ImagePosition)} />
          <small className="adm-muted">Dịch ảnh để nhân vật không nằm dưới chữ. {c.override?.assets?.heroPosition && <button type="button" className="adm-link" onClick={() => setAsset('heroPosition', undefined)}>Theo gói</button>}</small>
        </label>

        <SectionTitle>Màu sắc</SectionTitle>
        <div className="adm-token-grid">
          {COLOR_LABEL.map(([k, label]) => {
            const v = c.override?.tokens?.[k] ?? pt.tokens[k] ?? app.theme.tokens[k];
            return (
              <label key={k} className="adm-token">
                <input type="color" value={v} onChange={(e) => setToken(k, e.target.value.toUpperCase())} aria-label={label} />
                <span>{label}<small>{v}{c.override?.tokens?.[k] ? ' · ghi đè' : ''}</small></span>
                {c.override?.tokens?.[k] && <button type="button" className="adm-icon-btn" aria-label={`Bỏ ghi đè ${label}`} onClick={() => setToken(k, undefined)}><RotateCcw size={14} /></button>}
              </label>
            );
          })}
        </div>

        <SectionTitle>Module trang Khóa học</SectionTitle>
        <ul className="adm-modules">
          {(Object.keys(MODULE_LABEL) as ProgramModuleKey[]).map((k) => {
            const sup = ed.supported![k];
            const on = pt.moduleEnabled[k];
            return (
              <li key={k} className={sup ? '' : 'is-unavailable'}>
                <span className="adm-module-text">{MODULE_LABEL[k]}<br /><small>{sup ? (on ? 'Đang hiển thị' : 'Đã tắt – học sinh không thấy') : 'Hệ thống chưa hỗ trợ – hiển thị nhãn “Chưa hỗ trợ”'}</small></span>
                <Switch checked={on} label={`Hiển thị ${MODULE_LABEL[k]}`} onChange={(v) => set((x) => ({ ...x, modules: { ...x.modules, [k]: v } }))} />
              </li>
            );
          })}
        </ul>

        <SectionTitle>Trang chủ ngành</SectionTitle>
        <div className="apt-home">
          <div className="apt-home-switch">
            <span className="adm-module-text">Bật Trang chủ ngành<br /><small>{c.home?.enabled ? 'Menu “Trang chủ” của các môn thuộc ngành mở trang /nganh. Trang chủ môn vẫn vào được từ Khóa học.' : 'Đang tắt – menu “Trang chủ” giữ trang chủ của môn như cũ.'}</small></span>
            <Switch checked={!!c.home?.enabled} label="Bật Trang chủ ngành" onChange={(v) => setHome({ enabled: v })} />
          </div>
          <div className="apt-packs" role="radiogroup" aria-label="Theme trang chủ ngành">
            {[null, ...PROGRAM_HOME_THEMES].map((p) => {
              const checked = (c.home?.themeId ?? null) === (p?.id ?? null);
              return (
                <label key={p?.id ?? 'none'} className={`apt-pack${checked ? ' is-checked' : ''}`}>
                  <input type="radio" className="sr-only" name="apt-home-pack" checked={checked} onChange={() => setHome({ themeId: p?.id ?? null })} />
                  <span className="apt-pack-thumb">{p?.thumbnail ? <Img path={p.thumbnail} alt="" fit="cover" /> : <span className="adm-theme-thumb-empty" />}</span>
                  <span className="apt-pack-meta"><strong>{p?.name ?? 'Theo giao diện môn'}</strong><small>{p?.description ?? 'Không ảnh riêng; dùng màu và icon của theme môn.'}</small></span>
                  {checked && <span className="apt-pack-check" aria-hidden><Check size={14} strokeWidth={3} /></span>}
                </label>
              );
            })}
          </div>
          <div className="apt-slots">
            {HOME_ASSET_SLOTS.map((k) => {
              const ov = c.home?.assets?.[k];
              const val = ov ?? ph.assets[k];
              const cover = k === 'hero' || k === 'background';
              return (
                <div key={k} className="apt-slot">
                  <span className={`apt-slot-img${cover ? ' is-cover' : ''}`}>{val ? <Img path={val} alt="" fit={cover ? 'cover' : 'contain'} /> : <ImageIcon aria-hidden />}</span>
                  <span className="apt-slot-text"><b>{HOME_SLOT_LABEL[k]}</b><small>{ov ? 'Ghi đè ngành' : val ? 'Theo gói' : 'Không có'}</small></span>
                  <button type="button" className="adm-btn adm-btn--ghost adm-btn--xs" onClick={() => setPicker({ title: HOME_SLOT_LABEL[k], rule: HOME_ASSET_KIND[k], value: ov, themeValue: homePack?.assets[k], cover, onPick: (v) => setHomeAsset(k, v) })}>Đổi</button>
                </div>
              );
            })}
          </div>
          {ph.assets.hero && <label className="apt-range">
            <span>Vị trí ngang banner trang chủ <b>{homeX}%</b></span>
            <input type="range" min={0} max={100} step={5} value={homeX} onChange={(e) => setHomeAsset('heroPosition', `${e.target.value}% ${homeY}%`)} />
            <small className="adm-muted">Chỉ áp dụng cho banner riêng của Trang chủ ngành. {c.home?.assets?.heroPosition && <button type="button" className="adm-link" onClick={() => setHomeAsset('heroPosition', undefined)}>Theo gói</button>}</small>
          </label>}
          <ul className="adm-modules">
            {HOME_WIDGETS.map((w) => (
              <li key={w.key}>
                <span className="adm-module-text">{w.label}<br /><small>{ph.widgets[w.key] ? 'Hiển thị khi môn có module này' : 'Đã tắt – học sinh không thấy'}</small></span>
                <Switch checked={ph.widgets[w.key]} label={`Hiển thị ${w.label} trên Trang chủ ngành`} onChange={(v) => setHome({ widgets: { ...c.home?.widgets, [w.key as HomeWidgetKey]: v } })} />
              </li>
            ))}
          </ul>
        </div>

        <SectionTitle>Trang Bài tập &amp; Kiểm tra</SectionTitle>
        <div className="apt-home">
          <p className="adm-muted">Áp dụng cho route <code>/bai-tap/{programId}</code> (mục sidebar “Bài tập &amp; Kiểm tra”). Không ghi đè theme IC3, Warehouse, Khóa học, Trang chủ hay Cửa hàng.</p>
          <div className="apt-packs" role="radiogroup" aria-label="Theme trang Bài tập và Kiểm tra">
            {[null, ...ASSIGNMENTS_THEMES].map((p) => {
              const checked = (c.assignments?.themeId ?? null) === (p?.id ?? null);
              return (
                <label key={p?.id ?? 'none'} className={`apt-pack${checked ? ' is-checked' : ''}`}>
                  <input type="radio" className="sr-only" name="apt-assign-pack" checked={checked} onChange={() => setAssign({ themeId: p?.id ?? null })} />
                  <span className="apt-pack-thumb">{p?.thumbnail ? <Img path={p.thumbnail} alt="" fit="cover" /> : <span className="adm-theme-thumb-empty" />}</span>
                  <span className="apt-pack-meta"><strong>{p?.name ?? 'Theo giao diện môn'}</strong><small>{p?.description ?? 'Không ảnh riêng; dùng màu của theme môn, icon thư viện.'}</small></span>
                  {checked && <span className="apt-pack-check" aria-hidden><Check size={14} strokeWidth={3} /></span>}
                </label>
              );
            })}
          </div>
          <div className="apt-slots">
            {ASSIGNMENTS_ASSET_SLOTS.map((k) => {
              const ov = c.assignments?.assets?.[k];
              const val = ov ?? at.assets[k];
              const cover = k === 'hero' || k === 'background' || k === 'encouragement';
              return (
                <div key={k} className="apt-slot">
                  <span className={`apt-slot-img${cover ? ' is-cover' : ''}`}>{val ? <Img path={val} alt="" fit={cover ? 'cover' : 'contain'} /> : <ImageIcon aria-hidden />}</span>
                  <span className="apt-slot-text"><b>{ASSIGN_SLOT_LABEL[k]}</b><small>{ov ? 'Ghi đè ngành' : val ? 'Theo gói' : 'Không có'}</small></span>
                  <button type="button" className="adm-btn adm-btn--ghost adm-btn--xs" onClick={() => setPicker({ title: ASSIGN_SLOT_LABEL[k], rule: ASSIGNMENTS_ASSET_KIND[k], value: ov, themeValue: assignPack?.assets[k], cover, onPick: (v) => setAssignAsset(k, v) })}>Đổi</button>
                </div>
              );
            })}
          </div>
          {at.assets.hero && <label className="apt-range">
            <span>Vị trí ngang banner Bài tập <b>{assignX}%</b></span>
            <input type="range" min={0} max={100} step={2} value={assignX} onChange={(e) => setAssignAsset('heroPosition', `${e.target.value}% ${assignY}%`)} />
            <small className="adm-muted">Giữ mặt mascot không nằm dưới chữ. {c.assignments?.assets?.heroPosition && <button type="button" className="adm-link" onClick={() => setAssignAsset('heroPosition', undefined)}>Theo gói</button>}</small>
          </label>}
          <div className="adm-token-grid">
            {COLOR_LABEL.map(([k, label]) => {
              const v = c.assignments?.tokens?.[k as keyof NonNullable<ProgramAssignmentsConfig['tokens']>] ?? at.tokens[k] ?? app.theme.tokens[k];
              const ov = c.assignments?.tokens?.[k as keyof NonNullable<ProgramAssignmentsConfig['tokens']>];
              return (
                <label key={k} className="adm-token">
                  <input type="color" value={v} onChange={(e) => setAssignToken(k, e.target.value.toUpperCase())} aria-label={`${label} – trang Bài tập`} />
                  <span>{label}<small>{v}{ov ? ' · ghi đè' : ''}</small></span>
                  {ov && <button type="button" className="adm-icon-btn" aria-label={`Bỏ ghi đè ${label}`} onClick={() => setAssignToken(k, undefined)}><RotateCcw size={14} /></button>}
                </label>
              );
            })}
          </div>
          {coverKeys.length > 0 && (
            <div className="apt-slots">
              {coverKeys.map((k) => {
                const ov = c.assignments?.covers?.[k];
                const val = ov ?? at.assets.covers[k] ?? at.assets.defaultCover;
                return (
                  <div key={k} className="apt-slot">
                    <span className="apt-slot-img is-cover">{val ? <Img path={val} alt="" fit="cover" /> : <ImageIcon aria-hidden />}</span>
                    <span className="apt-slot-text"><b>Ảnh bìa: {k}</b><small>{ov ? 'Ghi đè ngành' : at.assets.covers[k] ? 'Theo gói' : val ? 'Ảnh bìa mặc định' : 'Không có'}</small></span>
                    <button type="button" className="adm-btn adm-btn--ghost adm-btn--xs" onClick={() => setPicker({ title: `Ảnh bìa ${k}`, rule: ASSIGNMENTS_COVER_KIND, value: ov, themeValue: assignPack?.assets.covers[k], cover: true, onPick: (v) => setAssign({ covers: { ...c.assignments?.covers, [k]: v as string } }) })}>Đổi</button>
                  </div>
                );
              })}
            </div>
          )}
          <ul className="adm-modules">
            {ASSIGNMENTS_MODULES.map((m) => (
              <li key={m.key}>
                <span className="adm-module-text">{m.label}<br /><small>{at.modules[m.key] ? `Hiển thị (${m.hint})` : 'Đã tắt – học sinh không thấy'}</small></span>
                <Switch checked={at.modules[m.key]} label={`Hiển thị ${m.label} trên trang Bài tập`} onChange={(v) => setAssign({ modules: { ...c.assignments?.modules, [m.key as AssignmentsModuleKey]: v } })} />
              </li>
            ))}
          </ul>
        </div>

        <SectionTitle>Màn hình làm bài &amp; kết quả</SectionTitle>
        <div className="apt-home">
          <p className="adm-muted">Áp dụng cho <code>/bai-hoc/…</code> và <code>/lam-bai/…</code> của các môn thuộc ngành (Bài tập, Kiểm tra). Chỉ đổi giao diện: thời gian, số câu, gợi ý, xu và đáp án vẫn theo chính sách của hệ thống. Xem trước không tạo lượt làm, không phát sinh xu.</p>
          <div className="apt-packs" role="radiogroup" aria-label="Theme màn hình làm bài">
            {[null, ...ATTEMPT_THEMES].map((p) => {
              const checked = (c.attempt?.themeId ?? null) === (p?.id ?? null);
              return (
                <label key={p?.id ?? 'none'} className={`apt-pack${checked ? ' is-checked' : ''}`}>
                  <input type="radio" className="sr-only" name="apt-attempt-pack" checked={checked} onChange={() => setAttempt({ themeId: p?.id ?? null })} />
                  <span className="apt-pack-thumb">{p?.thumbnail ? <Img path={p.thumbnail} alt="" fit="cover" /> : <span className="adm-theme-thumb-empty" />}</span>
                  <span className="apt-pack-meta"><strong>{p?.name ?? 'Theo giao diện môn'}</strong><small>{p?.description ?? 'Không ảnh riêng; dùng màu của theme môn, icon thư viện.'}</small></span>
                  {checked && <span className="apt-pack-check" aria-hidden><Check size={14} strokeWidth={3} /></span>}
                </label>
              );
            })}
          </div>
          <div className="apt-slots">
            {ATTEMPT_ASSET_SLOTS.map((k) => {
              const ov = c.attempt?.assets?.[k];
              const val = ov ?? att.assets[k];
              const cover = k === 'hero' || k === 'resultHero' || k === 'background';
              return (
                <div key={k} className="apt-slot">
                  <span className={`apt-slot-img${cover ? ' is-cover' : ''}`}>{val ? <Img path={val} alt="" fit={cover ? 'cover' : 'contain'} /> : <ImageIcon aria-hidden />}</span>
                  <span className="apt-slot-text"><b>{ATTEMPT_SLOT_LABEL[k]}</b><small>{ov ? 'Ghi đè ngành' : val ? 'Theo gói' : 'Không có'}</small></span>
                  <button type="button" className="adm-btn adm-btn--ghost adm-btn--xs" onClick={() => setPicker({ title: ATTEMPT_SLOT_LABEL[k], rule: ATTEMPT_ASSET_KIND[k], value: ov, themeValue: attemptPack?.assets[k], cover, onPick: (v) => setAttemptAsset(k, v) })}>Đổi</button>
                </div>
              );
            })}
          </div>
          {att.assets.hero && <label className="apt-range">
            <span>Vị trí ngang banner làm bài <b>{attX}%</b></span>
            <input type="range" min={0} max={100} step={2} value={attX} onChange={(e) => setAttemptAsset('heroPosition', `${e.target.value}% ${attY}%`)} />
            <small className="adm-muted">Giữ mèo và bảng kiểm không nằm dưới chữ. {c.attempt?.assets?.heroPosition && <button type="button" className="adm-link" onClick={() => setAttemptAsset('heroPosition', undefined)}>Theo gói</button>}</small>
          </label>}
          <div className="adm-token-grid">
            {COLOR_LABEL.map(([k, label]) => {
              const ov = c.attempt?.tokens?.[k as keyof NonNullable<ProgramAttemptConfig['tokens']>];
              const v = ov ?? att.tokens[k] ?? app.theme.tokens[k];
              return (
                <label key={k} className="adm-token">
                  <input type="color" value={v} onChange={(e) => setAttemptToken(k, e.target.value.toUpperCase())} aria-label={`${label} – màn hình làm bài`} />
                  <span>{label}<small>{v}{ov ? ' · ghi đè' : ''}</small></span>
                  {ov && <button type="button" className="adm-icon-btn" aria-label={`Bỏ ghi đè ${label}`} onClick={() => setAttemptToken(k, undefined)}><RotateCcw size={14} /></button>}
                </label>
              );
            })}
          </div>
          <ul className="adm-modules">
            {ATTEMPT_MODULES.map((m) => (
              <li key={m.key}>
                <span className="adm-module-text">{m.label}<br /><small>{att.modules[m.key] ? `Hiển thị (${m.hint})` : 'Đã tắt – học sinh không thấy'}</small></span>
                <Switch checked={att.modules[m.key]} label={`${m.label} trên màn hình làm bài`} onChange={(v) => setAttempt({ modules: { ...c.attempt?.modules, [m.key as AttemptModuleKey]: v } })} />
              </li>
            ))}
          </ul>
        </div>

        <SectionTitle>Môn học trong ngành</SectionTitle>
        <p className="adm-muted">Thêm/đổi tên môn ở chức năng quản lý môn hiện có. Ở đây chỉ chọn ảnh, thứ tự và ẩn/hiện trên trang Khóa học.</p>
        {ordered.length ? (
          <ol className="apt-subjects">
            {ordered.map((s, i) => <SubjectRow key={s.id} s={s} i={i} n={ordered.length} c={c} pt={pt} pack={pack} onMove={move} onPatch={setSubject} onPick={setPicker} />)}
          </ol>
        ) : <p className="adm-muted">Ngành chưa có môn học.</p>}
      </section>

      <section className="adm-panel apt-preview" aria-label="Xem trước">
        <div className="adm-preview-bar">
          <DeviceSelector value={device} onChange={setDevice} />
          <div className="adm-seg" role="radiogroup" aria-label="Trang xem trước">
            {([['course', 'Trang Khóa học'], ['home', 'Trang chủ ngành'], ['assignments', 'Bài tập & Kiểm tra'], ['attempt', 'Làm bài']] as const).map(([k, l]) => (
              <label key={k} className={page === k ? 'is-checked' : ''}>
                <input type="radio" className="sr-only" name="apt-page" checked={page === k} onChange={() => setPage(k)} /> {l}
              </label>
            ))}
          </div>
          <div className="adm-seg" role="radiogroup" aria-label="Dữ liệu xem trước">
            {([['real', 'Môn của ngành'], ['example', 'Mẫu 6 môn']] as const).map(([k, l]) => (
              <label key={k} className={`${dataset === k ? 'is-checked' : ''}${k === 'example' && !pack ? ' is-disabled' : ''}`}>
                <input type="radio" className="sr-only" name="apt-ds" checked={dataset === k} disabled={k === 'example' && !pack} onChange={() => setDataset(k)} /> {l}
              </label>
            ))}
          </div>
          {page === 'attempt' && (
            <div className="adm-seg" role="radiogroup" aria-label="Màn hình làm bài xem trước">
              {([['training', 'Bài tập'], ['testing', 'Kiểm tra'], ['result', 'Kết quả']] as const).map(([k, l]) => (
                <label key={k} className={attemptView === k ? 'is-checked' : ''}>
                  <input type="radio" className="sr-only" name="apt-attempt-view" checked={attemptView === k} onChange={() => setAttemptView(k)} /> {l}
                </label>
              ))}
            </div>
          )}
          <span className="adm-pill adm-pill--gold">Dữ liệu minh họa · bản đang sửa</span>
        </div>
        <PreviewFrame width={DEVICE_WIDTH[device]}>
          {page === 'attempt' ? (
            <AppShell preview bannerInPage user={SAMPLE_USER} subjects={[]} subject={previewSubject} theme={applyAttemptTheme(app.theme, att)} coins={1250}
              focus={attemptView === 'testing' && att.modules.focusSidebar}>
              {attemptView === 'result' ? (
                <AttemptResultView theme={att} r={attemptSample.result} preview dataNote="Dữ liệu minh họa – không phải điểm hay xu thật của học sinh" />
              ) : (
                <AttemptView
                  theme={att}
                  session={attemptSample.session}
                  answers={attemptSample.session.answers}
                  flags={attemptSample.session.flags}
                  current={attemptSample.session.currentIndex}
                  open
                  save={{ status: 'saved', savedAt: attemptSample.session.serverNow }}
                  remaining={() => (attemptSample.session.deadlineAt ? 25 * 60_000 : null)}
                  onSelect={() => {}}
                  onText={() => {}}
                  onToggleFlag={() => {}}
                  onGoTo={() => {}}
                  onHint={() => {}}
                  preview
                  dataNote="Dữ liệu minh họa – không tạo lượt làm, không phát sinh xu"
                />
              )}
            </AppShell>
          ) : page === 'assignments' ? (
            <AppShell preview bannerInPage user={SAMPLE_USER} subjects={[]} subject={previewSubject} theme={applyAssignmentsTheme(app.theme, at)} coins={1250} assignmentsHref="#">
              <AssignmentsView
                program={program}
                theme={at}
                summary={assignSample.summary}
                page={assignSample.page}
                query={{ tab: 'all', sort: 'newest', page: 1, pageSize: 5 }}
                onQuery={() => {}}
                search=""
                onSearch={() => {}}
                preview
                dataNote="Dữ liệu minh họa – không phải bài, điểm hay xu thật của học sinh"
              />
            </AppShell>
          ) : page === 'home' ? (
            <AppShell preview bannerInPage user={SAMPLE_USER} subjects={[]} subject={previewSubject} theme={homeTheme} coins={homeSample.coins}>
              <ProgramHomeView
                program={program}
                course={pt}
                subjects={arrangeSubjects(overview.subjects, pt)}
                subject={{ ...previewSubject, id: overview.subjects[0]?.id ?? previewSubject.id }}
                d={homeSample}
                user={SAMPLE_USER}
                home={ph}
                preview
                dataNote="Dữ liệu minh họa – không phải số liệu thật của học sinh"
              />
            </AppShell>
          ) : (
            <AppShell preview bannerInPage user={SAMPLE_USER} subjects={[]} subject={app.subject} theme={applyProgramTheme(app.theme, pt)} coins={1250}>
              <ProgramCourseView overview={overview} theme={pt} tab="subjects" preview dataNote="Dữ liệu minh họa – không phải tiến độ thật của học sinh" />
            </AppShell>
          )}
        </PreviewFrame>
        <ProgramVersions programId={programId} published={ed.summary?.published?.version ?? 0} busy={!!ed.busy} onRollback={(v) => void ed.rollback(v)} />
      </section>

      <div className="adm-actionbar apt-bar" role="region" aria-label="Thao tác lưu">
        <div className="adm-actionbar-status" role="status" aria-live="polite">
          {ed.notice ? (
            <span className={ed.notice.ok ? 'is-ok' : 'is-err'}>{ed.notice.text}{ed.notice.conflict && <> <button type="button" className="adm-link" onClick={() => void ed.reload()}>Tải lại</button></>}</span>
          ) : ed.check && !ed.check.ok ? <span className="is-err">{ed.check.errors.join('; ')}</span>
            : ed.dirty ? <span className="is-warn">Có thay đổi chưa lưu</span> : null}
        </div>
        <button type="button" className="adm-btn adm-btn--ghost" disabled={!ed.dirty} onClick={ed.cancel}><Undo2 size={18} /> Hủy thay đổi</button>
        {ed.summary?.draft && <button type="button" className="adm-btn adm-btn--ghost" disabled={!!ed.busy} onClick={() => void ed.discardDraft()}><Trash2 size={18} /> Xóa bản nháp</button>}
        <button type="button" className="adm-btn adm-btn--ghost" disabled={!ed.dirty || !ed.check?.ok || !!ed.busy} onClick={() => void ed.saveDraft()}><Save size={18} /> {ed.busy === 'save' ? 'Đang lưu…' : 'Lưu bản nháp'}</button>
        <button type="button" className="adm-btn adm-btn--primary adm-btn--lg" disabled={!ed.check?.ok || !differs || !!ed.busy} onClick={() => setConfirm(true)}><Save size={18} /> Lưu & áp dụng</button>
      </div>

      {confirm && (
        <Modal title="Áp dụng giao diện trang Khóa học?" onClose={() => setConfirm(false)} footer={<>
          <button type="button" className="adm-btn adm-btn--ghost" onClick={() => setConfirm(false)} disabled={ed.busy === 'publish'}>Hủy</button>
          <button type="button" className="adm-btn adm-btn--primary" data-autofocus disabled={ed.busy === 'publish'} onClick={async () => { await ed.publish(); setConfirm(false); }}><Save size={16} /> {ed.busy === 'publish' ? 'Đang áp dụng…' : 'Xác nhận áp dụng'}</button>
        </>}>
          <p className="adm-warn"><AlertTriangle size={18} aria-hidden /><span>Áp dụng ngay cho trang Khóa học, Trang chủ, Bài tập &amp; Kiểm tra và màn hình làm bài của ngành <b>“{program.name}”</b>. Ngành khác, theme môn (IC3, Warehouse, Cửa hàng), điểm, xu và tiến độ học tập không thay đổi.</span></p>
          <p>Gói: <b>{packName(ed.summary?.published?.themeId)}</b> → <b>{packName(c.themeId)}</b>. Trang chủ ngành: <b>{ed.summary?.published?.home?.enabled ? homePackName(ed.summary.published.home.themeId) : 'tắt'}</b> → <b>{c.home?.enabled ? homePackName(c.home.themeId) : 'tắt'}</b>. Bài tập &amp; Kiểm tra: <b>{assignPackName(ed.summary?.published?.assignments?.themeId)}</b> → <b>{assignPackName(c.assignments?.themeId)}</b>. Màn hình làm bài: <b>{attemptPackName(ed.summary?.published?.attempt?.themeId)}</b> → <b>{attemptPackName(c.attempt?.themeId)}</b>. Phiên bản mới: v{(ed.summary?.published?.version ?? 0) + 1}; có thể khôi phục trong lịch sử.</p>
        </Modal>
      )}
      {pendingProgram && (
        <Modal title="Bỏ thay đổi chưa lưu?" onClose={() => setPendingProgram(null)} footer={<>
          <button type="button" className="adm-btn adm-btn--ghost" data-autofocus onClick={() => setPendingProgram(null)}>Ở lại</button>
          <button type="button" className="adm-btn adm-btn--danger" onClick={() => { const id = pendingProgram; setPendingProgram(null); setParams({ nganh: id }); }}>Bỏ thay đổi</button>
        </>}>
          <p>Ngành hiện tại có thay đổi chưa lưu bản nháp.</p>
        </Modal>
      )}
      {picker && <AssetPickerModal p={picker} onClose={() => setPicker(null)} />}
    </div>
  );
}

function SubjectRow({ s, i, n, c, pt, pack, onMove, onPatch, onPick }: {
  s: Subject; i: number; n: number; c: ProgramThemeConfig; pt: ReturnType<typeof resolveProgramTheme>; pack?: (typeof PROGRAM_THEME_PACKS)[number];
  onMove: (id: string, d: -1 | 1) => void; onPatch: (id: string, p: Partial<ProgramSubjectOverride>) => void; onPick: (p: Picker) => void;
}) {
  const ov = c.subjects?.[s.id] ?? {};
  const art = subjectArt(pt, { id: s.id, assetKey: s.assetKey });
  const posY = Number((ov.coverPosition ?? pt.coverPosition).split(' ')[1]?.replace('%', '') ?? 50);
  return (
    <li className={`apt-subject${ov.hidden ? ' is-hidden' : ''}`}>
      <span className="apt-subject-cover">{art.cover ? <Img path={art.cover} alt="" fit="cover" /> : <ImageIcon aria-hidden />}</span>
      <div className="apt-subject-main">
        <div className="apt-subject-head">
          <b>{s.name}{s.levelLabel ? ` – ${s.levelLabel}` : ''}</b>
          <span className="apt-subject-order">
            <button type="button" className="adm-icon-btn" aria-label={`Đưa ${s.name} lên`} disabled={i === 0} onClick={() => onMove(s.id, -1)}><ArrowUp size={16} /></button>
            <button type="button" className="adm-icon-btn" aria-label={`Đưa ${s.name} xuống`} disabled={i === n - 1} onClick={() => onMove(s.id, 1)}><ArrowDown size={16} /></button>
          </span>
          <Switch checked={!ov.hidden} label={`Hiển thị ${s.name} trên trang Khóa học`} onChange={(v) => onPatch(s.id, { hidden: v ? undefined : true })} />
        </div>
        <div className="apt-subject-tools">
          {pack && (
            <label>Bộ ảnh
              <select value={ov.assetKey ?? ''} onChange={(e) => onPatch(s.id, { assetKey: e.target.value || undefined })}>
                <option value="">Theo khoá của môn{s.assetKey ? ` (${s.assetKey})` : ' (chưa có)'}</option>
                {Object.keys(pack.assets.subjects).map((k) => <option key={k} value={k}>{k}</option>)}
              </select>
            </label>
          )}
          <button type="button" className="adm-btn adm-btn--ghost adm-btn--xs" onClick={() => onPick({ title: `Ảnh bìa – ${s.name}`, rule: PROGRAM_COVER_KIND, value: ov.cover, themeValue: art.cover, cover: true, onPick: (v) => onPatch(s.id, { cover: v }) })}>Ảnh bìa{ov.cover ? ' ✓' : ''}</button>
          <button type="button" className="adm-btn adm-btn--ghost adm-btn--xs" onClick={() => onPick({ title: `Icon – ${s.name}`, rule: PROGRAM_ICON_KIND, value: ov.icon, themeValue: art.icon, onPick: (v) => onPatch(s.id, { icon: v }) })}>Icon{ov.icon ? ' ✓' : ''}</button>
          <label className="apt-mini-range">Vị trí dọc {posY}%
            <input type="range" min={0} max={100} step={5} value={posY} onChange={(e) => onPatch(s.id, { coverPosition: `50% ${e.target.value}%` })} />
          </label>
        </div>
      </div>
    </li>
  );
}

const GROUPS: [string, string][] = [['attempt-cinematic/', 'Gói Làm bài Logistics'], ['assignments-cinematic/', 'Gói Bài tập Logistics'], ['logistics-home/', 'Gói Trang chủ Logistics'], ['logistics-course/', 'Gói Khóa học Logistics'], ['admin-cinematic/', 'Gói Admin cinematic'], ['ic3-spark/', 'Gói IC3 Spark'], ['shop-cinematic/', 'Gói Cửa hàng'], ['', 'Gói Warehouse V3']];

/** Chọn ảnh từ thư viện đã đăng ký (allowlist manifest). Upload cần API backend kiểm tra file (chưa có). */
function AssetPickerModal({ p, onClose }: { p: Picker; onClose: () => void }) {
  const [pick, setPick] = useState<string | undefined>(p.value);
  const groups = useMemo(() => {
    const items = ALLOWED_ASSETS.filter((a) => p.rule.test('/' + a));
    return GROUPS.map(([root, label]) => [label, items.filter((a) => a.startsWith(root) && !GROUPS.some(([r]) => r && r !== root && a.startsWith(r)))] as const).filter(([, x]) => x.length);
  }, [p.rule]);
  return (
    <Modal title={`Chọn ${p.title.toLowerCase()}`} onClose={onClose} wide footer={<>
      <button type="button" className="adm-btn adm-btn--ghost" disabled title="Cần API upload backend (kiểm tra MIME + magic bytes, giới hạn dung lượng, không nhận SVG/HTML)."><Upload size={16} /> Tải ảnh lên</button>
      <span className="adm-spacer" />
      <button type="button" className="adm-btn adm-btn--ghost" onClick={onClose}>Hủy</button>
      <button type="button" className="adm-btn adm-btn--primary" onClick={() => { p.onPick(pick); onClose(); }}>Chọn ảnh</button>
    </>}>
      <div className="adm-asset-grid" role="radiogroup" aria-label={p.title}>
        <label className={`adm-asset${pick === undefined ? ' is-checked' : ''}`}>
          <input type="radio" name="apt-asset" className="sr-only" checked={pick === undefined} onChange={() => setPick(undefined)} />
          <span className={`adm-asset-img${p.cover ? ' is-cover' : ''}`}>{p.themeValue ? <Img path={p.themeValue} alt="" fit={p.cover ? 'cover' : 'contain'} /> : <em>Không có</em>}</span>
          <small>Theo gói / mặc định</small>
        </label>
      </div>
      {groups.map(([g, items]) => (
        <fieldset key={g} className="adm-asset-group">
          <legend>{g}</legend>
          <div className="adm-asset-grid">
            {items.map((a) => (
              <label key={a} className={`adm-asset${pick === a ? ' is-checked' : ''}`} title={a}>
                <input type="radio" name="apt-asset" className="sr-only" checked={pick === a} onChange={() => setPick(a)} />
                <span className={`adm-asset-img${p.cover ? ' is-cover' : ''}`}><Img path={a} alt="" fit={p.cover ? 'cover' : 'contain'} /></span>
                <small>{a.split('/').pop()}</small>
              </label>
            ))}
          </div>
        </fieldset>
      ))}
    </Modal>
  );
}

function ProgramVersions({ programId, published, busy, onRollback }: { programId: string; published: number; busy: boolean; onRollback: (v: number) => void }) {
  const versions = useAsync(() => api.listProgramThemeVersions(programId), [programId, published]);
  const [confirm, setConfirm] = useState<number | null>(null);
  return (
    <section className="adm-card adm-versions apt-versions" aria-labelledby="apt-ver">
      <h3 id="apt-ver"><History size={18} aria-hidden /> Lịch sử phiên bản</h3>
      {!versions.data?.length ? <p className="adm-muted">Chưa có phiên bản. Ngành đang dùng giao diện mặc định.</p> : (
        <ol>
          {versions.data.map((v) => (
            <li key={v.version} className={v.version === published ? 'is-current' : ''}>
              <span className="adm-ver-no">v{v.version}</span>
              <span className="adm-ver-info"><strong>{packName(v.themeId)}</strong><small>{v.publishedAt ? new Date(v.publishedAt).toLocaleString('vi-VN') : ''}{v.publishedBy ? ` · ${v.publishedBy}` : ''}{v.note ? ` · ${v.note}` : ''}</small></span>
              {v.version === published ? <span className="adm-pill adm-pill--green">Đang áp dụng</span>
                : <button type="button" className="adm-btn adm-btn--soft adm-btn--xs" disabled={busy} onClick={() => setConfirm(v.version)}><RotateCcw size={14} /> Khôi phục</button>}
            </li>
          ))}
        </ol>
      )}
      {confirm !== null && (
        <Modal title={`Khôi phục phiên bản v${confirm}?`} onClose={() => setConfirm(null)} footer={<>
          <button type="button" className="adm-btn adm-btn--ghost" onClick={() => setConfirm(null)}>Hủy</button>
          <button type="button" className="adm-btn adm-btn--primary" data-autofocus onClick={() => { onRollback(confirm); setConfirm(null); }}>Khôi phục & áp dụng</button>
        </>}>
          <p>Tạo <b>phiên bản mới v{published + 1}</b> với nội dung của v{confirm} và áp dụng ngay cho trang Khóa học của ngành này. Lịch sử được giữ nguyên.</p>
        </Modal>
      )}
    </section>
  );
}
