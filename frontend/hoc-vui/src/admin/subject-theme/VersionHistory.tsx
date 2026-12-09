import { useState } from 'react';
import { History, RotateCcw, Undo2 } from 'lucide-react';
import { api, type Subject } from '../../api';
import { THEME_PACKS } from '../../theme/themePacks';
import type { SubjectThemeConfig } from '../../theme/types';
import { useAsync } from '../../ui/useAsync';
import { Modal } from '../ui';

const packName = (id: string | null) => (id ? THEME_PACKS.find((p) => p.id === id)?.name ?? `${id} (không còn trong registry)` : 'Giao diện chuẩn');

/** Lịch sử phiên bản đã xuất bản. Khôi phục = tạo phiên bản mới từ snapshot (không xoá lịch sử). */
export function VersionHistory({ subject, publishedVersion, busy, onRollback, onLoadDraft }: {
  subject: Subject; publishedVersion: number; busy: boolean; onRollback: (v: number) => void; onLoadDraft: (c: SubjectThemeConfig) => void;
}) {
  const versions = useAsync(() => api.listThemeVersions(subject.id), [subject.id, publishedVersion]);
  const [confirm, setConfirm] = useState<number | null>(null);
  return (
    <section className="adm-card adm-versions" aria-labelledby="adm-ver-title">
      <h3 id="adm-ver-title"><History size={18} aria-hidden /> Lịch sử phiên bản</h3>
      {versions.loading && !versions.data ? <p className="adm-muted">Đang tải…</p>
        : !versions.data?.length ? <p className="adm-muted">Chưa có phiên bản nào được xuất bản. Môn đang dùng giao diện mặc định.</p>
        : (
          <ol>
            {versions.data.map((v) => (
              <li key={v.version} className={v.version === publishedVersion ? 'is-current' : ''}>
                <span className="adm-ver-no">v{v.version}</span>
                <span className="adm-ver-info">
                  <strong>{packName(v.themeId)}{v.customEnabled === false ? ' · tắt tùy chỉnh' : ''}</strong>
                  <small>{v.publishedAt ? new Date(v.publishedAt).toLocaleString('vi-VN') : ''}{v.publishedBy ? ` · ${v.publishedBy}` : ''}{v.note ? ` · ${v.note}` : ''}</small>
                </span>
                {v.version === publishedVersion ? <span className="adm-pill adm-pill--green">Đang áp dụng</span> : (
                  <span className="adm-ver-actions">
                    <button type="button" className="adm-btn adm-btn--ghost adm-btn--xs" onClick={() => onLoadDraft(v)}><Undo2 size={14} /> Nạp vào nháp</button>
                    <button type="button" className="adm-btn adm-btn--soft adm-btn--xs" disabled={busy} onClick={() => setConfirm(v.version)}><RotateCcw size={14} /> Khôi phục</button>
                  </span>
                )}
              </li>
            ))}
          </ol>
        )}
      {confirm !== null && (
        <Modal
          title={`Khôi phục phiên bản v${confirm}?`}
          onClose={() => setConfirm(null)}
          footer={<>
            <button type="button" className="adm-btn adm-btn--ghost" onClick={() => setConfirm(null)}>Hủy</button>
            <button type="button" className="adm-btn adm-btn--primary" data-autofocus onClick={() => { onRollback(confirm); setConfirm(null); }}>Khôi phục & áp dụng</button>
          </>}
        >
          <p>Hệ thống tạo <b>phiên bản mới v{publishedVersion + 1}</b> với nội dung của v{confirm} và áp dụng ngay cho học sinh môn này. Lịch sử cũ được giữ nguyên.</p>
        </Modal>
      )}
    </section>
  );
}
