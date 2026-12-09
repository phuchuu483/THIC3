import { useMemo, useRef, useState, useEffect } from 'react';
import { BookOpen, Copy, EllipsisVertical, Plus, Search } from 'lucide-react';
import type { AdminThemeSummary, Subject } from '../../api';
import { subjectLabel } from '../../layout/Header';
import { isCustomEnabled } from '../../theme/resolveTheme';
import { subjectIconPath } from '../../theme/subjectIcons';
import { Img } from '../../ui/Img';
import { Switch } from '../ui';
import { STATUS_LABEL, statusOf, type SubjectUiStatus } from './useSubjectThemeEditor';

interface Props {
  subjects: Subject[];
  summaries?: AdminThemeSummary[];
  selectedId: string;
  /** Công tắc của môn đang chọn phản ánh bản đang sửa. */
  workingCustom?: boolean;
  workingIcon?: string;
  onSelect: (id: string) => void;
  onToggleCustom: (id: string, v: boolean) => void;
  onClone: () => void;
  onDiscardDraft: (id: string) => void;
}

const FILTERS: { key: 'all' | SubjectUiStatus; label: string }[] = [
  { key: 'all', label: 'Tất cả trạng thái' },
  { key: 'applied', label: STATUS_LABEL.applied },
  { key: 'draft', label: STATUS_LABEL.draft },
  { key: 'off', label: STATUS_LABEL.off },
  { key: 'default', label: 'Mặc định / chưa cấu hình' },
];

/** Danh sách môn lấy từ API (không tạo môn minh hoạ), tìm kiếm + lọc ngành/trạng thái, cuộn riêng. */
export function SubjectListPanel({ subjects, summaries, selectedId, workingCustom, workingIcon, onSelect, onToggleCustom, onClone, onDiscardDraft }: Props) {
  const [q, setQ] = useState('');
  const [status, setStatus] = useState<'all' | SubjectUiStatus>('all');
  const [cat, setCat] = useState('all');
  const [menu, setMenu] = useState<string | null>(null);
  const categories = useMemo(() => [...new Set(subjects.map((s) => s.category).filter(Boolean) as string[])], [subjects]);
  const byId = useMemo(() => new Map(summaries?.map((s) => [s.subjectId, s])), [summaries]);
  const norm = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/đ/gi, 'd').toLowerCase();

  const list = subjects.filter((s) => {
    if (q && !norm(subjectLabel(s)).includes(norm(q))) return false;
    if (cat !== 'all' && s.category !== cat) return false;
    if (status !== 'all' && statusOf(byId.get(s.id)) !== status) return false;
    return true;
  });

  return (
    <section className="adm-panel adm-subjects" aria-labelledby="adm-subjects-title">
      <div className="adm-panel-head">
        <h2 id="adm-subjects-title"><BookOpen size={22} aria-hidden /> Danh sách môn học</h2>
        <p className="adm-muted">Quản lý và cấu hình giao diện cho từng môn học.</p>
      </div>
      <label className="adm-search">
        <span className="sr-only">Tìm môn học</span>
        <input type="search" placeholder="Tìm môn học…" value={q} onChange={(e) => setQ(e.target.value)} />
        <Search size={18} aria-hidden />
      </label>
      <div className="adm-filters">
        {categories.length > 1 && (
          <select aria-label="Lọc theo ngành" value={cat} onChange={(e) => setCat(e.target.value)}>
            <option value="all">Tất cả ngành</option>
            {categories.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        )}
        <select aria-label="Lọc theo trạng thái" value={status} onChange={(e) => setStatus(e.target.value as typeof status)}>
          {FILTERS.map((f) => <option key={f.key} value={f.key}>{f.label}</option>)}
        </select>
      </div>

      <ul className="adm-subject-list" role="listbox" aria-label="Môn học">
        {list.map((s) => {
          const sum = byId.get(s.id);
          const st = statusOf(sum);
          const selected = s.id === selectedId;
          const cfg = sum?.draft?.config ?? sum?.published ?? null;
          const custom = selected && workingCustom !== undefined ? workingCustom : cfg ? isCustomEnabled(cfg) : false;
          const icon = (selected ? workingIcon : undefined) ?? cfg?.subjectIcon ?? s.iconKey;
          return (
            <li key={s.id} role="option" aria-selected={selected} className={`adm-subject${selected ? ' is-selected' : ''}`}>
              <button type="button" className="adm-subject-main" onClick={() => onSelect(s.id)}>
                <span className="adm-subject-ic"><Img path={subjectIconPath(icon)} alt="" /></span>
                <span className="adm-subject-text">
                  <strong>{subjectLabel(s)}</strong>
                  <small className={`adm-status adm-status--${st}`}>{STATUS_LABEL[st]}</small>
                </span>
              </button>
              <Switch checked={custom} label={`Giao diện tùy chỉnh cho ${subjectLabel(s)}`} onChange={(v) => onToggleCustom(s.id, v)} />
              <SubjectMenu
                open={menu === s.id}
                onOpen={(v) => setMenu(v ? s.id : null)}
                label={subjectLabel(s)}
                items={[
                  { label: 'Mở cấu hình', run: () => onSelect(s.id) },
                  { label: 'Nhân bản cấu hình sang môn khác…', run: () => { onSelect(s.id); onClone(); }, disabled: !cfg },
                  { label: 'Bỏ bản nháp', run: () => onDiscardDraft(s.id), disabled: !sum?.draft },
                ]}
              />
            </li>
          );
        })}
        {list.length === 0 && <li className="adm-empty">Không có môn phù hợp bộ lọc.</li>}
      </ul>

      <div className="adm-subjects-actions">
        <button type="button" className="adm-btn adm-btn--soft" disabled title="Hệ thống chưa có luồng thêm môn học (API tạo môn). Môn mới tạo ở backend sẽ tự hiện ở đây với giao diện mặc định.">
          <Plus size={18} /> Thêm môn học
        </button>
        <button type="button" className="adm-btn adm-btn--ghost" onClick={onClone} disabled={!byId.get(selectedId)?.published && !byId.get(selectedId)?.draft}>
          <Copy size={18} /> Nhân bản cấu hình
        </button>
      </div>
    </section>
  );
}

function SubjectMenu({ open, onOpen, label, items }: { open: boolean; onOpen: (v: boolean) => void; label: string; items: { label: string; run: () => void; disabled?: boolean }[] }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !ref.current?.contains(e.target as Node)) onOpen(false);
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', close);
    ref.current?.querySelector<HTMLElement>('[role=menuitem]:not([disabled])')?.focus();
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', close); };
  }, [open, onOpen]);
  return (
    <div className="adm-menu" ref={ref}>
      <button type="button" className="adm-icon-btn" aria-haspopup="menu" aria-expanded={open} aria-label={`Thao tác cho ${label}`} onClick={() => onOpen(!open)}>
        <EllipsisVertical size={18} />
      </button>
      {open && (
        <div className="adm-menu-pop" role="menu">
          {items.map((it) => (
            <button key={it.label} type="button" role="menuitem" disabled={it.disabled} onClick={() => { onOpen(false); it.run(); }}>{it.label}</button>
          ))}
        </div>
      )}
    </div>
  );
}
