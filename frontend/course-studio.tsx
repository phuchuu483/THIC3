import {usePageState} from './reload-position';
import {outsideDialog} from './admin-drafts';
import { useEffect, useRef, useState } from 'react';
import type { AdminCourse, Major, SubjectUI } from './types';
import { icon } from './shared';
import { StudioPreview } from './studio-preview';
import { available, features, initial, uploadImage, widgets } from './studio-model';
import type { Api, Asset, Catalog, Pack, Saved } from './studio-model';

// Suggestions only supply artwork for subjects without an assigned icon.
const subjectArtwork: [RegExp, string][] = [
  [/tin hoc|cong nghe thong tin|ic3|informat|computer/, 'tin-hoc'],
  [/kho hang|ton kho|logistics|logictics|kho van/, 'kho-van'],
  [/tieng anh|ngoai ngu|english/, 'tieng-anh'],
  [/toan|mathemat/, 'toan-hoc'],
  [/khoa hoc|vat ly|hoa hoc|sinh hoc|science/, 'khoa-hoc'],
  [/lich su|dia ly|dia li|geograph/, 'lich-su-dia-ly'],
  [/ngu van|van hoc|literature/, 'ngu-van'],
];
function suggestedArtwork(course: Major) {
  const normalize = (s:string) => s.toLocaleLowerCase('vi').normalize('NFD').replace(/\p{Diacritic}/gu,'').replaceAll('đ','d');
  const match = (text:string) => subjectArtwork.find(([pattern]) => pattern.test(normalize(text)))?.[1];
  return '/assets/picker-' + (match(course.name) || 'khac') + '.png';
}
const tabs = [
  'Tổng quan',
  'Màu sắc & Chủ đề',
  'Banner & Background',
  'Biểu tượng & Minh họa',
  'Bố cục & Tính năng',
  'Xem trước học sinh',
];
const densities = { airy: 'Rộng thoáng', balanced: 'Cân bằng', compact: 'Gọn gàng' };
const colors = ['#174c2d', '#367c35', '#a4bf71', '#ffc94d', '#276680'];
type Props = {
  courses: AdminCourse[];
  majors: Major[];
  api: Api;
  flash: (s: string, error?: boolean) => void;
  managePacks: boolean;
};
export function CourseStudio(props: Props) {
  const [catalog, setCatalog] = useState<Catalog | null>(null),
    [error, setError] = useState(''),
    [retry, setRetry] = useState(0);
  useEffect(() => {
    let live = true;
    setError('');
    props
      .api<Catalog>('/admin/ui/majors')
      .then((c) => {
        if (live) setCatalog(c);
      })
      .catch((e) => {
        if (live) setError(e.message);
      });
    return () => {
      live = false;
    };
  }, [props.api, retry]);
  if (error)
    return (
      <section role="alert" className="studio-panel">
        {error} <button onClick={() => setRetry(retry + 1)}>Thử lại</button>
      </section>
    );
  if (!catalog)
    return (
      <section className="studio-panel" role="status" aria-busy="true">
        Đang tải thư viện giao diện…
      </section>
    );
  if (!props.majors.length)
    return (
      <section className="studio-panel">
        Chưa có ngành học. <button data-action="studio-add-major">Thêm ngành học</button>
      </section>
    );
  return <Editor {...props} catalog={catalog} setCatalog={setCatalog} />;
}
function Editor({
  courses, majors,
  api,
  flash,
  managePacks,
  catalog,
  setCatalog,
}: Props & { catalog: Catalog; setCatalog: (c: Catalog) => void }) {
  const [quickOpen, setQuickOpen] = useState(() => matchMedia('(min-width:1251px)').matches);
  useEffect(() => {
    const media = matchMedia('(min-width:1251px)');
    const sync = () => setQuickOpen(media.matches);
    media.addEventListener('change', sync);
    return () => media.removeEventListener('change', sync);
  }, []);
  const [id, setId] = usePageState('course-studio.id',majors[0].id);
  const selectedMajor = majors.find(m => m.id === id) ?? majors[0];
  const members = courses.filter(c => c.major === selectedMajor.id);
  const [previewId, setPreviewId] = useState<number>();
  const previewCourse = members.find(c => c.id === previewId) ?? members[0];
  const record = (cid: number) => catalog.records.find((r) => r.major === cid);
  const saved = record(selectedMajor.id);
  const baseline = initial(catalog, saved);
  const [draft, setDraft] = useState(baseline),
    [tab, setTab] = usePageState('course-studio.tab',1),
    [search, setSearch] = usePageState('course-studio.search',''),
    
    [status, setStatus] = useState('');
  const [showPreview, setShowPreview] = useState(false),
    [device, setDevice] = usePageState('course-studio.device',1280),
    [compare, setCompare] = usePageState('course-studio.compare',false),
    [source, setSource] = useState(''),
    [busy, setBusy] = useState(false);
  const [packName, setPackName] = useState(''),
    [description, setDescription] = useState(''),
    [thumb, setThumb] = useState('');
  const cloneDialog = useRef<HTMLDialogElement>(null);
  const actionsMenu = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const menu = actionsMenu.current;
    if (!menu) return;
    menu.open = false;
    function outside(event: Event) {
      if (menu?.open && event.target instanceof Node && !menu.contains(event.target)) menu.open = false;
    }
    function escape(event: KeyboardEvent) {
      if (menu?.open && event.key === 'Escape') {
        menu.open = false;
        menu.querySelector('summary')?.focus();
      }
    }
    document.addEventListener('pointerdown', outside);
    document.addEventListener('focusin', outside);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('focusin', outside);
      document.removeEventListener('keydown', escape);
    };
  }, [selectedMajor.id]);
  const [filtersOpen,setFiltersOpen] = useState(false);
  function rowIcon(item: Major) {
    const row = record(item.id);
    const configured = row?.draft ?? row?.published;
    const changed = item.id === id && draft.courseIcon !== baseline.courseIcon;
    return (changed ? draft.courseIcon : configured?.courseIcon) || suggestedArtwork(item);
  }
  const preview = useRef<HTMLDialogElement>(null),
    lock = useRef(false);
  const dirty = JSON.stringify(draft) !== JSON.stringify(baseline);
  const pack = catalog.packs.find((p) => p.id === draft.pack) ?? catalog.packs[0];
  const leave = () => !dirty || window.confirm('Bỏ thay đổi chưa lưu của ngành ' + selectedMajor.name + '?');
  useEffect(() => {
    function unload(e: BeforeUnloadEvent) {
      e.preventDefault();
      e.returnValue = '';
    }
    function nav(e: MouseEvent) {
      if (
        e.target instanceof Element &&
        e.target.closest(
          'a[href],[data-action="admin-tab"],[data-action="logout"],[data-action="studio-add-major"]'
        ) &&
        (lock.current || !leave())
      ) {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
    }
    if (dirty || busy) {
      window.addEventListener('beforeunload', unload);
      document.addEventListener('click', nav, true);
    }
    return () => {
      window.removeEventListener('beforeunload', unload);
      document.removeEventListener('click', nav, true);
    };
  }, [dirty, busy, selectedMajor.name]);
  function choose(cid: number) {
    if (cid === id || !leave()) return;
    setId(cid);
    setDraft(initial(catalog, record(cid)));
    setSource('');
  }
  function change(v: Partial<SubjectUI>) {
    setDraft((old) => ({ ...old, enabled: true, ...v }));
  }
  function selectPack(p: Pack) {
    setDraft({ ...catalog.base, ...p.config, pack: p.id, enabled: true });
  }
  async function task(fn: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      flash(e instanceof Error ? e.message : String(e), true);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  function save(action: 'draft' | 'publish' | 'rollback', version?: number) {
    if (
      action !== 'draft' &&
      !confirm(
        'Áp dụng ' +
          (version ? 'phiên bản ' + version : 'cấu hình này') +
          ' cho tất cả môn thuộc ngành ' +
          selectedMajor.name +
          ' khi học sinh mở lại môn?'
      )
    )
      return;
    void task(async () => {
      const r = await api<Saved>('/admin/ui/majors/' + selectedMajor.id + '/' + action, 'POST', {
        config: draft,
        revision: saved?.revision ?? 0,
        version,
      });
      setCatalog({ ...catalog, records: [...catalog.records.filter((x) => x.major !== id), r] });
      setDraft(initial(catalog, r));
      flash(action === 'draft' ? 'Đã lưu bản nháp.' : 'Đã áp dụng phiên bản ' + r.version + '.');
    });
  }
  function savePack(edit: boolean) {
    if (
      edit &&
      !confirm('Cập nhật gói dùng chung ' + pack.name + '? Các bản đã xuất bản giữ phiên bản hiện tại.')
    )
      return;
    void task(async () => {
      const packs = await api<Pack[]>('/admin/ui/packs', 'POST', {
        id: edit ? pack.id : undefined,
        name: packName.trim() || (edit ? pack.name : pack.name + ' (bản sao)'),
        description: description || pack.description,
        thumbnail: thumb || pack.thumbnail,
        config: draft,
      });
      setCatalog({ ...catalog, packs });
      setPackName('');
      setDescription('');
      setThumb('');
      flash('Đã lưu gói chủ đề.');
    });
  }
  function openPreview() {
    setShowPreview(true);
    preview.current?.showModal();
  }
  function courseMenu(cid: number, action: string) {
    if (!action || (cid !== id && !leave())) return;
    setId(cid);
    setSource('');
    if (action === 'reset') {
      setDraft({ ...catalog.base });
      setTab(0);
      return;
    }
    setDraft(cid === id ? draft : initial(catalog, record(cid)));
    setTab(action === 'history' ? 0 : action === 'icon' ? 3 : 1);
  }
  const palette = (
    <div className="swatches">
      {colors.map((c) => (
        <button
          key={c}
          title={c}
          aria-label={'Màu ' + c}
          aria-pressed={draft.color === c}
          style={{ backgroundColor: c }}
          onClick={() => change({ color: c })}
        >
          {draft.color === c && icon('check')}
        </button>
      ))}
      <input
        aria-label="Màu tùy chỉnh"
        type="color"
        value={draft.color}
        onChange={(e) => change({ color: e.target.value })}
      />
    </div>
  );
  function art(
    key: 'banner' | 'background' | 'mobile' | 'mascot' | 'illustration' | 'badge' | 'courseIcon',
    label: string,
    quick = false
  ) {
    const assets = quick
      ? catalog.assets
          .filter((a) => (key === 'mascot' ? a.url.startsWith('/assets/studio-linh-vat-') : a.url.startsWith('/assets/studio-hinh-nen-')))
          .slice(0, 4)
      : catalog.assets.filter(a => a.url === draft[key] || !catalog.packs.some(p => p.thumbnail === a.url));
    return (
      <div className="asset-setting">
        <h3>{label}</h3>
        {quick ? (
          <div className={'art-picker ' + (key === 'mascot' ? '' : 'scenery')}>
            {assets.map((a) => (
              <button
                key={a.id}
                title={a.name}
                aria-label={a.name}
                aria-pressed={draft[key] === a.url}
                onClick={() => change({ [key]: a.url })}
              >
                <img loading="lazy" src={a.url} alt="" />
              </button>
            ))}
          </div>
        ) : (
          <>
            <div className="asset-stage">{draft[key] ? <img className="asset-detail" alt={label} src={draft[key]}/> : <small>Chưa chọn ảnh</small>}</div>
            <select
              aria-label={label}
              value={draft[key] || ''}
              onChange={(e) => change({ [key]: e.target.value })}
            >
              <option value="">Không dùng ảnh</option>
              {assets.map((a) => (
                <option key={a.id} value={a.url}>
                  {a.name}
                </option>
              ))}
            </select>
            <label className="asset-upload">
              {icon('plus')} Tải ảnh{' '}
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = '';
                  if (f)
                    void task(async () => {
                      const a: Asset = await uploadImage(f, api);
                      setCatalog({
                        ...catalog,
                        assets: [...catalog.assets.filter((i) => i.id !== a.id), a],
                      });
                      change({ [key]: a.url });
                      flash('Đã thêm ảnh vào thư viện.');
                    });
                }}
              />
            </label>
          </>
        )}
      </div>
    );
  }
  const flags = (keys: string[]) => (
    <div className="flag-list">
      {keys.map((k) => (
        <label key={k}>
          {features[k]}
          <input
            type="checkbox"
            role="switch"
            checked={draft.flags[k] ?? (available.includes(k) && k !== 'ranking')}
            onChange={(e) =>
              change({
                flags: { ...draft.flags, [k]: e.target.checked },
                ...(k === 'ranking' && e.target.checked && !draft.widgets.includes(k)
                  ? { widgets: [...draft.widgets, k] }
                  : {}),
              })
            }
          />
        </label>
      ))}
    </div>
  );
  const density = (
    <div className="device-picker">
      {Object.entries(densities).map(([key, name]) => (
        <button
          key={key}
          aria-pressed={draft.density === key}
          onClick={() => change({ density: key as SubjectUI['density'] })}
        >
          {name}
        </button>
      ))}
    </div>
  );
  const devices = (
    <div className="device-picker">
      {[
        [1280, 'Desktop'],
        [768, 'Tablet'],
        [375, 'Mobile'],
      ].map(([width, label]) => (
        <button key={width} aria-pressed={device === width} onClick={() => setDevice(Number(width))}>
          {label}
        </button>
      ))}
    </div>
  );
  const live = !previewCourse ? <p>Ngành chưa có môn học để xem trước.</p> : (
    <>
      <label>Môn học xem trước<select value={previewCourse.id} onChange={e=>setPreviewId(Number(e.target.value))}>{members.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
      <label className="compare-toggle">
        <input type="checkbox" checked={compare} onChange={(e) => setCompare(e.target.checked)} /> So
        sánh với bản đang sử dụng
      </label>
      {compare && (
        <>
          <h3>Đang sử dụng</h3>
          <StudioPreview course={previewCourse} ui={saved?.published ?? null} width={device} />
          <h3>Bản đang chỉnh</h3>
        </>
      )}
      <StudioPreview course={previewCourse} ui={draft} width={device} />
    </>
  );
  const matches = majors.filter(
    (c) =>
      c.name.toLocaleLowerCase('vi').includes(search.trim().toLocaleLowerCase('vi')) &&
      (!status ||
        status === (record(c.id)?.draft ? 'draft' : record(c.id)?.published ? 'published' : 'default'))
  );
  const reset = () => {
    if (!dirty || confirm('Thay cấu hình đang chỉnh bằng mặc định?')) setDraft({ ...catalog.base });
  };
  return (
    <fieldset disabled={busy} className="course-studio studio-workspace">
      <section className="studio-panel course-picker major-picker">
        <header className="picker-heading"><h2><img src="/assets/course-ui-book.svg" alt=""/>Danh sách ngành học</h2><p>Quản lý và cấu hình giao diện cho các môn trong từng ngành.</p></header>
        <div className="picker-search"><img src="/assets/course-ui-search.svg" alt=""/>
        <input
          type="search"
          placeholder="Tìm ngành học…"
          aria-label="Tìm ngành học"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
          <button type="button" title="Lọc danh sách" aria-label="Lọc danh sách" aria-expanded={filtersOpen} onClick={()=>setFiltersOpen(!filtersOpen)}><img src="/assets/course-ui-filter.svg" alt=""/></button>
        </div>
        <div className="studio-filters" hidden={!filtersOpen}>
          <select
            aria-label="Trạng thái cấu hình"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
          >
            <option value="">Mọi trạng thái</option>
            <option value="default">Mặc định</option>
            <option value="draft">Bản nháp</option>
            <option value="published">Đã xuất bản</option>
          </select>
        </div>
        <select
          className="mobile-courses"
          aria-label="Chọn ngành học"
          value={id}
          onChange={(e) => choose(Number(e.target.value))}
        >
          {!matches.some((c) => c.id === id) && <option value={id}>{selectedMajor.name}</option>}
          {matches.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <div className="course-list">
          {matches.map((c) => (
            <div key={c.id} className={'course-line ' + (id === c.id ? 'selected' : '')}>
              <button aria-pressed={id === c.id} onClick={() => choose(c.id)}>
                <img className="course-art-icon" alt="" src={rowIcon(c)} />
                <span>
                  <strong title={c.name}>{c.name}</strong>
                </span>
              </button>
              <small>
                    {c.total} môn · {record(c.id)?.draft
                      ? 'Bản nháp'
                      : record(c.id)?.published
                      ? 'Đã cấu hình'
                      : 'Chưa cấu hình'}
                  </small>
              <input
                type="checkbox"
                role="switch"
                aria-label={'Tùy chỉnh ' + c.name}
                checked={c.id === id ? draft.enabled : initial(catalog, record(c.id)).enabled}
                onChange={(e) => {
                  if (c.id !== id && !leave()) return;
                  setId(c.id);
                  setDraft({
                    ...(c.id === id ? draft : initial(catalog, record(c.id))),
                    enabled: e.target.checked,
                  });
                }}
              />
              <select
                className="course-menu"
                aria-label={'Thao tác ngành ' + c.name}
                value=""
                onChange={(e) => courseMenu(c.id, e.target.value)}
              >
                <option value="">⋮</option>
                <option value="edit">Chỉnh giao diện</option>
                <option value="icon">Đổi biểu tượng ngành</option>
                <option value="history">Lịch sử xuất bản</option>
                <option value="reset">Khôi phục mặc định</option>
              </select>
            </div>
          ))}
        </div>
        {!matches.length && <p>Không tìm thấy ngành học.</p>}
        <footer className="picker-actions"><button className="button soft" data-action="studio-add-major">
          <img src="/assets/course-ui-plus.svg" alt=""/> Thêm ngành học
        </button>
        <button className="button" onClick={()=>cloneDialog.current?.showModal()}><img src="/assets/course-ui-copy.svg" alt=""/> Nhân bản cấu hình</button></footer>
        <dialog className="picker-clone" ref={cloneDialog} aria-label="Nhân bản cấu hình"
          onClick={event=>{if(outsideDialog(event.nativeEvent,event.currentTarget))event.currentTarget.close();}}>
          <header className="dialog-head"><h2>Nhân bản cấu hình</h2>
            <button className="icon-button" aria-label="Đóng và bỏ bản nháp" onClick={()=>{setSource('');cloneDialog.current?.close();}}>×</button>
          </header><p>Ngành nhận: {selectedMajor.name}</p><label>
          Nhân bản cấu hình từ
          <select value={source} onChange={(e) => setSource(e.target.value)}>
            <option value="">Chọn ngành nguồn</option>
            {majors
              .filter((c) => c.id !== id)
              .map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
          </select>
        </label>
        <button
          className="button"
          disabled={!source}
          onClick={() => {
            setDraft({ ...initial(catalog, record(Number(source))), enabled: true });
            setSource('');cloneDialog.current?.close();flash('Đã sao chép vào bản đang chỉnh.');
          }}
        >
          Sao chép
        </button></dialog>
      </section>
      <section className="studio-panel theme-editor">
        <header className="studio-action-header">
          <img className="studio-symbol" alt="" src={rowIcon(selectedMajor)}/>
          <div className="studio-major-info">
            <h2>{selectedMajor.name}</h2>
            <small className="studio-state">
              {dirty
                ? 'Chưa lưu'
                : saved?.draft
                ? 'Bản nháp'
                : saved?.published?.enabled
                ? 'Đang sử dụng'
                : 'Mặc định'}
            </small>
            <small>
              {members.length} môn học · {saved?.version ? 'Phiên bản ' + saved.version : 'Giao diện mặc định'} · Base Layout: IC3 Spark
            </small>
          </div>
          <div className="studio-actions">
            <button className="button quiet studio-draft-main" onClick={() => save('draft')}>Lưu bản nháp</button>
            <button className="button primary" onClick={() => save('publish')}>{icon('check')}Lưu &amp; Áp dụng</button>
            <details ref={actionsMenu} className="studio-more">
              <summary aria-label="Thao tác khác" title="Thao tác khác">⋯</summary>
              <div className="studio-more-list" onClick={() => {
                if (actionsMenu.current) {
                  actionsMenu.current.open = false;
                  actionsMenu.current.querySelector('summary')?.focus();
                }
              }}>
                <button className="studio-draft-extra" onClick={() => save('draft')}>Lưu bản nháp</button>
                <button disabled={!dirty} onClick={() => setDraft(baseline)}>Hủy thay đổi</button>
                <button onClick={reset}>Khôi phục mặc định</button>
              </div>
            </details>
          </div>
        </header>
        <nav className="studio-tabs" aria-label="Nội dung cấu hình">
          {tabs.map((t, i) => (
            <button key={t} aria-pressed={tab === i} onClick={() => setTab(i)}>
              {icon(['book','edit','eye','bookmark','gear','user'][i])}{t}
            </button>
          ))}
        </nav>
        {tab === 0 && (
          <>
            <h3>Tổng quan</h3>
            <label>
              <input
                type="checkbox"
                checked={draft.enabled}
                onChange={(e) => change({ enabled: e.target.checked })}
              />{' '}
              Sử dụng giao diện tùy chỉnh
            </label>
            <label>
              Lời chào
              <input
                maxLength={160}
                value={draft.greeting}
                onChange={(e) => change({ greeting: e.target.value })}
              />
            </label>
            <h3>Lịch sử xuất bản</h3>
            {!saved?.history.length && <p>Chưa xuất bản cấu hình.</p>}
            {saved?.history.map((v) => (
              <p key={v.version}>
                v{v.version} · {new Date(v.created).toLocaleString('vi-VN')}{' '}
                <button
                  disabled={v.version === saved.version}
                  onClick={() => save('rollback', v.version)}
                >
                  Khôi phục
                </button>
              </p>
            ))}
          </>
        )}
        {tab === 1 && (
          <>
            <h3>{icon('book')} Chọn gói chủ đề</h3>
            <div className="theme-options">
              {catalog.packs.map((p) => (
                <article
                  className="theme-option"
                  key={p.id}
                  aria-label={p.name}
                  data-selected={p.id === draft.pack}
                >
                  <button
                    className="theme-select"
                    aria-pressed={p.id === draft.pack}
                    onClick={() => selectPack(p)}
                  >
                    <img loading="lazy" src={p.thumbnail} alt="" />
                    {p.id === draft.pack && <span className="theme-check">{icon('check')}</span>}
                    <strong>{p.name}</strong>
                  </button>
                  <small>{p.description}</small>
                  {saved?.published?.enabled && saved.published.pack === p.id && (
                    <small>Đang sử dụng</small>
                  )}
                  <button
                    className="link"
                    onClick={() => {
                      selectPack(p);
                      openPreview();
                    }}
                  >
                    Xem trước gói
                  </button>
                </article>
              ))}
            </div>
            {managePacks && (
              <section className="pack-fields">
                <h3>Quản lý gói chủ đề</h3>
                <label>
                  Tên gói
                  <input
                    maxLength={100}
                    value={packName}
                    onChange={(e) => setPackName(e.target.value)}
                    placeholder={pack.name}
                  />
                </label>
                <label>
                  Mô tả
                  <input
                    maxLength={300}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder={pack.description}
                  />
                </label>
                <label>
                  Thumbnail
                  <select value={thumb || pack.thumbnail} onChange={(e) => setThumb(e.target.value)}>
                    {catalog.assets.map((a) => (
                      <option key={a.id} value={a.url}>
                        {a.name}
                      </option>
                    ))}
                  </select>
                </label>
                <button onClick={() => savePack(false)}>Tạo gói từ cấu hình này</button>
                <button onClick={() => savePack(true)}>Cập nhật gói đã chọn</button>
              </section>
            )}
          </>
        )}
        {tab === 2 && (
          <>
            <div className="asset-grid">{art('banner', 'Banner')}
            {art('background', 'Nền Desktop')}
            {art('mobile', 'Nền Mobile')}</div>
            <div className="studio-tuning">
            {(['position', 'brightness', 'opacity', 'overlay'] as const).map((k, i) => (
              <label key={k}>
                {['Vị trí dọc', 'Độ sáng', 'Độ đục', 'Lớp phủ'][i]} · {draft[k]}%
                <input
                  type="range"
                  min={k === 'brightness' ? 20 : 0}
                  max={k === 'brightness' ? 150 : k === 'overlay' ? 90 : 100}
                  value={draft[k]}
                  onChange={(e) => change({ [k]: Number(e.target.value) })}
                />
              </label>
            ))}</div>
          </>
        )}
        {tab === 3 && (
          <>
            {art('mascot', 'Linh vật')}
            <h3>Biểu tượng ngành học</h3>
            <div className="subject-icon-options">
              {catalog.assets.filter(a=>a.url.startsWith('/assets/picker-')).map(a=>
                <button key={a.id} type="button" title={a.name} aria-label={a.name}
                  aria-pressed={rowIcon(selectedMajor)===a.url} onClick={()=>change({courseIcon:a.url})}>
                  <img src={a.url} alt=""/>
                </button>)}
            </div>
            {art('courseIcon', 'Thư viện biểu tượng')}
            {art('illustration', 'Minh họa bài học')}
            {art('badge', 'Huy hiệu bài hoàn thành')}
          </>
        )}
        {tab === 4 && (
          <>
            <h3>Module học sinh</h3>
            {flags(available)}
            <details>
              <summary>Module mở rộng · chưa có trong hệ thống học tập</summary>
              {flags(Object.keys(features).filter((k) => !available.includes(k)))}
            </details>
            <h3>Bố cục</h3>
            {density}
            <label>
              Số cột bài học
              <select
                value={draft.columns}
                onChange={(e) => change({ columns: Number(e.target.value) })}
              >
                {[0, 1, 2, 3, 4, 5].map((n) => (
                  <option key={n} value={n}>
                    {n || 'Tự động'}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <input
                type="checkbox"
                checked={draft.sidebar}
                onChange={(e) => change({ sidebar: e.target.checked })}
              />{' '}
              Mở sidebar khi vào môn
            </label>
            {[...draft.widgets, ...Object.keys(widgets).filter((k) => !draft.widgets.includes(k))].map(
              (k, i) => (
                <div className="widget-line" key={k}>
                  <label>
                    <input
                      type="checkbox"
                      checked={draft.widgets.includes(k)}
                      onChange={(e) =>
                        change({
                          widgets: e.target.checked
                            ? [...draft.widgets, k]
                            : draft.widgets.filter((w) => w !== k),
                        })
                      }
                    />
                    {widgets[k]}
                  </label>
                  <button
                    disabled={!i || !draft.widgets.includes(k)}
                    onClick={() => {
                      const a = [...draft.widgets];
                      [a[i - 1], a[i]] = [a[i], a[i - 1]];
                      change({ widgets: a });
                    }}
                  >
                    Lên ↑
                  </button>
                </div>
              )
            )}
            <button
              onClick={() =>
                change({ widgets: catalog.base.widgets, columns: 0, density: 'balanced', sidebar: true })
              }
            >
              Khôi phục bố cục chuẩn
            </button>
          </>
        )}
        {tab === 5 && (
          <>
            {devices}
            {live}
          </>
        )}
      </section>
      <aside className="studio-panel quick-settings">
        <details open={quickOpen} onToggle={(e) => setQuickOpen(e.currentTarget.open)}>
          <summary>{icon('gear')} Thiết lập nhanh</summary>
          <h3>Màu sắc chủ đạo</h3>
          {palette}
          {art('mascot', 'Linh vật', true)}
          {art('background', 'Nền trang', true)}
          <h3>Module học sinh</h3>
          {flags(available)}
          <h3>Mật độ bố cục</h3>
          {density}
          <h3>Xem trước theo thiết bị</h3>
          {devices}
        </details>
      </aside>
      <dialog
        className="studio-fullscreen"
        ref={preview}
        onClose={() => setShowPreview(false)}
        aria-label="Xem trước học sinh"
      >
        <button onClick={() => preview.current?.close()}>Đóng</button>
        {showPreview && (
          <>
            {devices}
            {live}
          </>
        )}
      </dialog>
    </fieldset>
  );
}
