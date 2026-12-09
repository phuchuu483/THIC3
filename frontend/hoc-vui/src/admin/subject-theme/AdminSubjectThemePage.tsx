import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { BookOpen, Eye, RotateCcw, Save, SlidersHorizontal, Undo2, X } from 'lucide-react';
import { useApp } from '../../state/AppState';
import { THEME_PACKS } from '../../theme/themePacks';
import { resolveTheme } from '../../theme/resolveTheme';
import { ErrorBox, Loading } from '../../ui/States';
import { Modal } from '../ui';
import { CloneDialog, PublishConfirmDialog } from './Dialogs';
import { DevicePreview, PreviewPageTabs, type PreviewPage } from './DevicePreview';
import { DeviceSelector, QuickSettingsPanel, type Device } from './QuickSettingsPanel';
import { SubjectConfigWorkspace, type WorkspaceTab } from './SubjectConfigWorkspace';
import { SubjectListPanel } from './SubjectListPanel';
import { previewOf, useSubjectThemeEditor } from './useSubjectThemeEditor';

/**
 * Admin > Quản lý môn học > Cấu hình giao diện (UI). Nhúng trong admin THIC3 > Cấu hình giao diện (ThemeAdminSection), route nội bộ /giao-dien (?mon=<subjectId>).
 * Các vùng desktop: danh sách môn · workspace · thiết lập nhanh. Thanh thao tác cuối trang.
 */
export function AdminSubjectThemePage() {
  const app = useApp();
  const [params, setParams] = useSearchParams();
  const subjects = app.subjects;
  const selectedId = params.get('mon') && subjects.some((s) => s.id === params.get('mon')) ? params.get('mon')! : subjects[0]?.id ?? '';
  const ed = useSubjectThemeEditor(selectedId);
  const subject = subjects.find((s) => s.id === selectedId);

  const [tab, setTab] = useState<WorkspaceTab>('colors');
  const [device, setDevice] = useState<Device>('desktop');
  const [fullscreen, setFullscreen] = useState(false);
  const [fsPage, setFsPage] = useState<PreviewPage>('dashboard');
  const [confirmPublish, setConfirmPublish] = useState(false);
  const [cloneOpen, setCloneOpen] = useState(false);
  const [pending, setPending] = useState<null | { id: string; custom?: boolean }>(null);
  const [drawer, setDrawer] = useState<null | 'list' | 'quick'>(null);
  const pendingCustom = useMemoRef<{ id: string; custom: boolean } | null>(null);

  // Cảnh báo khi rời trang (đóng tab/tải lại) còn thay đổi chưa lưu
  useEffect(() => {
    if (!ed.dirty) return;
    const h = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', h);
    return () => window.removeEventListener('beforeunload', h);
  }, [ed.dirty]);

  const config = ed.working;
  const pack = config?.themeId ? THEME_PACKS.find((p) => p.id === config.themeId) : undefined;
  const editTheme = useMemo(() => (config ? resolveTheme({ ...config, customEnabled: true }, THEME_PACKS) : null), [config]);
  const preview = useMemo(() => (subject && config ? previewOf(subject, config) : null), [subject, config]);
  const publishedPreview = useMemo(() => (subject ? previewOf(subject, ed.summary?.published ?? null) : null), [subject, ed.summary?.published]);

  function go(id: string, custom?: boolean) {
    setDrawer(null);
    if (id === selectedId) { if (custom !== undefined) ed.update((c) => ({ ...c, customEnabled: custom })); return; }
    if (ed.dirty) { setPending({ id, custom }); return; }
    switchTo(id, custom);
  }
  function switchTo(id: string, custom?: boolean) {
    // Công tắc của môn khác: áp vào bản đang sửa sau khi cấu hình môn đó được nạp (chưa lưu cho tới khi admin lưu)
    if (custom !== undefined) pendingCustom.current = { id, custom };
    setParams({ mon: id });
  }
  useEffect(() => {
    const pc = pendingCustom.current;
    if (pc && config?.subjectId === pc.id) {
      pendingCustom.current = null;
      if ((config.customEnabled !== false) !== pc.custom) ed.update((c) => ({ ...c, customEnabled: pc.custom }));
    }
  }, [config?.subjectId]); // eslint-disable-line react-hooks/exhaustive-deps

  if (ed.error) return <div className="adm-page-state"><ErrorBox error={ed.error} onRetry={ed.reload} /></div>;
  if (!subjects.length) return <div className="adm-page-state"><Loading /></div>;

  const canSave = !!config && !!ed.check?.ok;
  const differsFromPublished = !!config && (ed.dirty || !!ed.summary?.draft || !ed.summary?.published);

  return (
    <div className={`adm-page${drawer ? ` drawer-${drawer}` : ''}`}>
      <div className="adm-drawer-scrim" aria-hidden onClick={() => setDrawer(null)} />
      <div className="adm-col-list">
        <button type="button" className="adm-icon-btn adm-drawer-close" aria-label="Đóng danh sách môn" onClick={() => setDrawer(null)}><X size={18} /></button>
        <SubjectListPanel
          subjects={subjects}
          summaries={ed.summaries}
          selectedId={selectedId}
          workingCustom={config ? config.customEnabled !== false : undefined}
          workingIcon={config?.subjectIcon}
          onSelect={(id) => go(id)}
          onToggleCustom={(id, v) => go(id, v)}
          onClone={() => setCloneOpen(true)}
          onDiscardDraft={(id) => { if (id === selectedId) void ed.discardDraft(); else go(id); }}
        />
      </div>

      {!subject || !config || !editTheme || !preview || !publishedPreview || !ed.summaries ? (
        <div className="adm-panel adm-workspace"><Loading /></div>
      ) : (
        <>
          <SubjectConfigWorkspace
            subject={subject}
            status={ed.dirty ? 'draft' : ed.status}
            summary={ed.summary}
            config={config}
            pack={pack}
            editTheme={editTheme}
            preview={preview}
            publishedPreview={publishedPreview}
            tab={tab}
            onTab={setTab}
            onChange={ed.update}
            device={device}
            onDevice={setDevice}
            onFullscreen={() => setFullscreen(true)}
            busy={!!ed.busy}
            onRollback={(v) => void ed.rollback(v)}
            headerExtra={
              <div className="adm-ws-drawer-btns">
                <button type="button" className="adm-btn adm-btn--ghost adm-btn--xs adm-only-narrow" onClick={() => setDrawer('list')}><BookOpen size={16} /> Môn học</button>
                <button type="button" className="adm-btn adm-btn--ghost adm-btn--xs adm-only-medium" onClick={() => setDrawer('quick')}><SlidersHorizontal size={16} /> Thiết lập nhanh</button>
              </div>
            }
          />
          <div className="adm-col-quick">
            <button type="button" className="adm-icon-btn adm-drawer-close" aria-label="Đóng thiết lập nhanh" onClick={() => setDrawer(null)}><X size={18} /></button>
            <QuickSettingsPanel
              config={config}
              pack={pack}
              theme={editTheme}
              subject={subject}
              onChange={ed.update}
              device={device}
              onDevice={(d) => { setDevice(d); setTab('preview'); }}
              onCustomColors={() => { setTab('colors'); setDrawer(null); }}
            />
          </div>

          <div className="adm-actionbar" role="region" aria-label="Thao tác lưu">
            <button type="button" className="adm-btn adm-btn--ghost" title="Bỏ màu/ảnh ghi đè, module và mật độ về mặc định của gói đang chọn (chưa lưu)"
              onClick={() => ed.update((c) => ({ ...c, override: {}, features: undefined, density: undefined, backgroundVeil: undefined, subjectIcon: undefined }))}>
              <RotateCcw size={18} /> Khôi phục mặc định
            </button>
            <div className="adm-actionbar-status" role="status" aria-live="polite">
              {ed.notice ? (
                <span className={ed.notice.ok ? 'is-ok' : 'is-err'}>
                  {ed.notice.text}
                  {ed.notice.conflict && <button type="button" className="adm-link" onClick={() => { ed.setNotice(null); void ed.reload(); }}>Tải lại</button>}
                </span>
              ) : ed.check && !ed.check.ok ? (
                <span className="is-err">{ed.check.errors.join('; ')}</span>
              ) : ed.dirty ? <span className="is-warn">Có thay đổi chưa lưu</span> : null}
            </div>
            <button type="button" className="adm-btn adm-btn--ghost" disabled={!ed.dirty} onClick={ed.cancel}><Undo2 size={18} /> Hủy</button>
            <button type="button" className="adm-btn adm-btn--ghost" disabled={!ed.dirty || !canSave || !!ed.busy} onClick={() => void ed.saveDraft()}>
              <Save size={18} /> {ed.busy === 'save' ? 'Đang lưu…' : 'Lưu bản nháp'}
            </button>
            <button type="button" className="adm-btn adm-btn--outline" onClick={() => setFullscreen(true)}><Eye size={18} /> Xem trước</button>
            <button type="button" className="adm-btn adm-btn--primary adm-btn--lg" disabled={!canSave || !differsFromPublished || !!ed.busy} onClick={() => setConfirmPublish(true)}>
              <Save size={18} /> Lưu & áp dụng
            </button>
          </div>

          {confirmPublish && (
            <PublishConfirmDialog subject={subject} next={config} published={ed.summary?.published ?? null} busy={ed.busy === 'publish'}
              onClose={() => setConfirmPublish(false)} onConfirm={async () => { await ed.publish(); setConfirmPublish(false); }} />
          )}
          {cloneOpen && (
            <CloneDialog from={subject} subjects={subjects} busy={ed.busy === 'clone'} onClose={() => setCloneOpen(false)}
              onConfirm={async (ids) => { await ed.cloneTo(ids); setCloneOpen(false); }} />
          )}
          {fullscreen && (
            <Modal title={`Xem trước học sinh – ${subject.name}`} onClose={() => setFullscreen(false)} className="adm-modal--full">
              <div className="adm-preview-bar">
                <PreviewPageTabs value={fsPage} onChange={setFsPage} shopEnabled={preview.subject.features.shop} />
                <DeviceSelector value={device} onChange={setDevice} />
                <span className="adm-pill">Dữ liệu minh họa · bản nháp chưa áp dụng</span>
              </div>
              <DevicePreview subject={preview.subject} theme={preview.theme} device={device} page={fsPage} maxHeight={window.innerHeight - 190} />
            </Modal>
          )}
        </>
      )}

      {pending && (
        <Modal title="Bỏ thay đổi chưa lưu?" onClose={() => setPending(null)} footer={<>
          <button type="button" className="adm-btn adm-btn--ghost" onClick={() => setPending(null)} data-autofocus>Ở lại</button>
          <button type="button" className="adm-btn adm-btn--soft" onClick={async () => { const p = pending; setPending(null); await ed.saveDraft(); switchTo(p.id, p.custom); }}>Lưu nháp rồi chuyển</button>
          <button type="button" className="adm-btn adm-btn--danger" onClick={() => { const p = pending; setPending(null); switchTo(p.id, p.custom); }}>Bỏ thay đổi</button>
        </>}>
          <p>Môn hiện tại có thay đổi chưa lưu. Chuyển môn sẽ mất các thay đổi này nếu không lưu bản nháp.</p>
        </Modal>
      )}
    </div>
  );
}

/** ref ổn định không gây render lại. */
function useMemoRef<T>(init: T) {
  const [r] = useState(() => ({ current: init }));
  return r;
}
