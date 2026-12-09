import { useState } from 'react';
import { AlertTriangle, Save } from 'lucide-react';
import type { Subject } from '../../api';
import { subjectLabel } from '../../layout/Header';
import { UI_FEATURES, featureEnabled } from '../../theme/features';
import { isCustomEnabled } from '../../theme/resolveTheme';
import { THEME_PACKS } from '../../theme/themePacks';
import type { SubjectThemeConfig } from '../../theme/types';
import { Modal } from '../ui';

const packName = (id: string | null | undefined) => (id ? THEME_PACKS.find((p) => p.id === id)?.name ?? id : 'Giao diện chuẩn');
const DENSITY_LABEL = { comfortable: 'Rộng thoáng', balanced: 'Cân bằng', compact: 'Gọn gàng' } as const;

/** Xác nhận xuất bản: tóm tắt thay đổi so với bản đang áp dụng, chỉ áp dụng cho đúng môn này. */
export function PublishConfirmDialog({ subject, next, published, busy, onConfirm, onClose }: {
  subject: Subject; next: SubjectThemeConfig; published: SubjectThemeConfig | null; busy: boolean; onConfirm: () => void; onClose: () => void;
}) {
  const rows: [string, string, string][] = [];
  const add = (label: string, a: string, b: string) => a !== b && rows.push([label, a, b]);
  add('Giao diện tùy chỉnh', isCustomEnabled(published) || !published ? 'Bật' : 'Tắt', isCustomEnabled(next) ? 'Bật' : 'Tắt');
  add('Gói chủ đề', packName(published?.themeId), packName(next.themeId));
  add('Mật độ', DENSITY_LABEL[published?.density ?? 'comfortable'], DENSITY_LABEL[next.density ?? 'comfortable']);
  add('Độ mờ lớp phủ nền', `${published?.backgroundVeil ?? 30}%`, `${next.backgroundVeil ?? 30}%`);
  const pa = THEME_PACKS.find((p) => p.id === published?.themeId)?.defaults?.features;
  const pb = THEME_PACKS.find((p) => p.id === next.themeId)?.defaults?.features;
  for (const f of UI_FEATURES) {
    const a = featureEnabled(f, { ...subject }, published?.features, pa);
    const b = featureEnabled(f, { ...subject }, next.features, pb);
    add(f.label, a ? 'Bật' : 'Tắt', b ? 'Bật' : 'Tắt');
  }
  const tokens = JSON.stringify(published?.override ?? {}) !== JSON.stringify(next.override ?? {});
  return (
    <Modal
      title="Lưu & áp dụng cho học sinh?"
      onClose={onClose}
      footer={<>
        <button type="button" className="adm-btn adm-btn--ghost" onClick={onClose} disabled={busy}>Hủy</button>
        <button type="button" className="adm-btn adm-btn--primary" onClick={onConfirm} disabled={busy} data-autofocus><Save size={16} /> {busy ? 'Đang áp dụng…' : 'Xác nhận áp dụng'}</button>
      </>}
    >
      <p className="adm-warn"><AlertTriangle size={18} aria-hidden /><span>Áp dụng ngay cho <b>tất cả học sinh</b> của môn <b>“{subjectLabel(subject)}”</b>. Các môn khác không bị ảnh hưởng. Điểm, xu, tiến độ và kết quả học tập không thay đổi.</span></p>
      {rows.length || tokens ? (
        <table className="adm-diff">
          <thead><tr><th>Mục</th><th>Đang áp dụng</th><th>Sau khi lưu</th></tr></thead>
          <tbody>
            {rows.map(([l, a, b]) => <tr key={l}><td>{l}</td><td>{a}</td><td><b>{b}</b></td></tr>)}
            {tokens && <tr><td>Màu / ảnh ghi đè</td><td colSpan={2}>Có thay đổi</td></tr>}
          </tbody>
        </table>
      ) : <p className="adm-muted">Không có khác biệt so với bản đang áp dụng (sẽ tạo phiên bản mới cùng nội dung).</p>}
      <p className="adm-muted">Phiên bản mới: v{(published?.version ?? 0) + 1}. Có thể khôi phục trong Lịch sử phiên bản.</p>
    </Modal>
  );
}

/** Nhân bản cấu hình UI sang bản nháp các môn khác (không copy dữ liệu học tập, không tự xuất bản). */
export function CloneDialog({ from, subjects, busy, onConfirm, onClose }: {
  from: Subject; subjects: Subject[]; busy: boolean; onConfirm: (ids: string[]) => void; onClose: () => void;
}) {
  const [ids, setIds] = useState<string[]>([]);
  const others = subjects.filter((s) => s.id !== from.id);
  const toggle = (id: string) => setIds((x) => (x.includes(id) ? x.filter((i) => i !== id) : [...x, id]));
  return (
    <Modal
      title="Nhân bản cấu hình giao diện"
      onClose={onClose}
      footer={<>
        <button type="button" className="adm-btn adm-btn--ghost" onClick={onClose}>Hủy</button>
        <button type="button" className="adm-btn adm-btn--primary" disabled={!ids.length || busy} onClick={() => onConfirm(ids)}>Nhân bản sang {ids.length} môn</button>
      </>}
    >
      <p>Sao chép gói chủ đề, màu, ảnh, module và mật độ của <b>{subjectLabel(from)}</b> vào <b>bản nháp</b> của các môn được chọn. Không sao chép bài học, câu hỏi, tiến độ hay xu. Icon môn đích được giữ nguyên.</p>
      <ul className="adm-check-list">
        {others.map((s) => (
          <li key={s.id}><label><input type="checkbox" checked={ids.includes(s.id)} onChange={() => toggle(s.id)} /> {subjectLabel(s)}</label></li>
        ))}
      </ul>
      <p className="adm-muted">Bản nháp hiện có của môn đích sẽ được thay bằng bản nhân bản.</p>
    </Modal>
  );
}
