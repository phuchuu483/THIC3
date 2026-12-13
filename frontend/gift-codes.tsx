import {usePageState} from './reload-position';
import {keepDraft,restoreDraft,outsideDialog,discardDraft} from './admin-drafts';
import { useEffect, useRef, useState } from 'react';

import type { Gift } from './types';
type Editor = { kind: 'edit'; gift?: Gift } | { kind: 'delete'; gift: Gift };
type Props = {
  gifts: Gift[];
  api: (path: string, method: string, data: object) => Promise<unknown>;
  refresh: () => Promise<void>;
  flash: (message: string, error?: boolean) => void;
  icons: Record<string, string>;
};

export function GiftCodes({ gifts, api, refresh, flash, icons }: Props) {
  const [search, setSearch] = usePageState('gift-codes.search','');
  const [limit, setLimit] = usePageState('gift-codes.limit',10);
  const [page, setPage] = usePageState('gift-codes.page',0);
  const [editor, setEditor] = useState<Editor | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const draftKey='gift:'+(editor?.gift?.id??'add');
  function pause(){
    if(busy||!dialog.current)return;
    if(editor?.kind==='edit')keepDraft(draftKey,dialog.current.querySelector('form')!);
    close();
  }
  useEffect(() => {
    if(editor?.kind==='edit'&&dialog.current)restoreDraft(draftKey,dialog.current.querySelector('form')!);
    if (editor) dialog.current?.showModal();
  }, [editor]);

  function open(next: Editor) {
    setError('');
    setEditor(next);
  }
  function close() {
    dialog.current?.close();
    setEditor(null);
  }
  async function save(method: string, id: number | undefined, data: object, message: string) {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await api('/admin/giftcodes' + (id === undefined ? '' : '/' + id), method, data);
      if(id!==undefined)discardDraft('gift:'+id);
      close();
      await refresh();
      flash(message);
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : 'Không thể lưu thay đổi.';
      if (dialog.current?.open) setError(message);
      else flash(message, true);
    } finally {
      setBusy(false);
    }
  }
  const filtered = gifts
    .map((gift, index) => ({ gift, number: index + 1 }))
    .filter(({ gift, number }) =>
      [number, gift.code, gift.percent + '%', gift.quantity]
        .join(' ')
        .toLowerCase()
        .includes(search.trim().toLowerCase()),
    );
  const lastPage = Math.max(0, Math.ceil(filtered.length / limit) - 1);
  const current = Math.min(page, lastPage);
  const start = current * limit;
  const selected = editor?.gift;
  function icon(name: string) {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d={icons[name]} />
      </svg>
    );
  }
  function action(label: string, symbol: string, click: () => void, disabled = false) {
    return (
      <button
        type="button"
        className="icon-button"
        title={label}
        aria-label={label}
        onClick={click}
        disabled={busy || disabled}
      >
        {icon(symbol)}
      </button>
    );
  }
  return (
    <>
      <div className="admin-title">
        <h1>Gift code</h1>
        <span>Trang chủ › Gift code</span>
      </div>
      <section className="tile admin-card">
        <button className="button primary" disabled={busy} onClick={() => open({ kind: 'edit' })}>
          {icon('plus')} Thêm
        </button>
        <div className="table-tools">
          <label>
            <select
              aria-label="Số mục mỗi trang"
              value={limit}
              onChange={(e) => {
                setLimit(Number(e.target.value));
                setPage(0);
              }}
            >
              {[10, 20, 50].map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>{' '}
            mục mỗi trang
          </label>
          <label className="search">
            {icon('search')}
            <input
              type="search"
              aria-label="Tìm kiếm"
              placeholder="Tìm kiếm…"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(0);
              }}
            />
          </label>
        </div>
        <div className="scroll-table">
          <table data-table="giftcodes">
            <thead>
              <tr>
                {['STT', 'Mã giảm giá', 'Giảm giá', 'Số lượt sử dụng', 'Trạng thái', 'Thao tác'].map(
                  (label) => (
                    <th key={label}>{label}</th>
                  ),
                )}
              </tr>
            </thead>
            <tbody>
              {filtered.slice(start, start + limit).map(({ gift, number }) => (
                <tr key={gift.id}>
                  <td data-label="STT">{number}</td>
                  <td data-label="Mã giảm giá">{gift.code}</td>
                  <td data-label="Giảm giá">{gift.percent}%</td>
                  <td data-label="Số lượt sử dụng">{gift.quantity}</td>
                  <td data-label="Trạng thái">
                    <button
                      type="button"
                      disabled={busy}
                      className={'pill status-toggle ' + (gift.active ? 'green' : 'amber')}
                      title={gift.active ? 'Bấm để khóa' : 'Bấm để mở'}
                      onClick={() =>
                        save(
                          'PATCH',
                          gift.id,
                          { active: !gift.active },
                          gift.active ? 'Đã khóa mã.' : 'Đã mở mã.',
                        )
                      }
                    >
                      {gift.active ? 'Mở' : 'Khóa'}
                    </button>
                  </td>
                  <td data-label="Thao tác">
                    <div className="table-actions">
                      {action('Chỉnh sửa', 'edit', () => open({ kind: 'edit', gift }))}
                      {action('Xóa', 'trash', () => open({ kind: 'delete', gift }))}
                    </div>
                  </td>
                </tr>
              ))}
              {!filtered.length && (
                <tr>
                  <td colSpan={6}>Không tìm thấy mục nào.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <footer className="table-footer">
          <span>
            Hiển thị {filtered.length ? start + 1 : 0}–{Math.min(start + limit, filtered.length)} trên{' '}
            {filtered.length} mục
          </span>
          <div>
            {action('Trang trước', 'left', () => setPage(current - 1), current === 0)}
            {action('Trang sau', 'right', () => setPage(current + 1), current === lastPage)}
          </div>
        </footer>
      </section>
      {editor && (
        <dialog
          ref={dialog}
          aria-labelledby="gift-dialog-title"
          onClick={e=>{if(outsideDialog(e.nativeEvent,e.currentTarget))pause();}}
          onCancel={(e) => {
            e.preventDefault();
            pause();
          }}
        >
          <header className="dialog-head">
            <h2 id="gift-dialog-title">
              {editor.kind === 'delete'
                ? 'Xác nhận xóa'
                : selected
                  ? 'Chỉnh sửa gift code'
                  : 'Thêm gift code'}
            </h2>
            {action('Đóng', 'cross', close)}
          </header>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (editor.kind === 'delete') {
                void save('DELETE', editor.gift.id, {}, 'Đã xóa gift code.');
                return;
              }
              const data = new FormData(e.currentTarget);
              void save(
                selected ? 'PUT' : 'POST',
                selected?.id,
                {
                  code: data.get('code'),
                  percent: Number(data.get('percent')),
                  quantity: Number(data.get('quantity')),
                  active: data.get('active') === '1',
                },
                'Đã lưu thay đổi.',
              );
            }}
          >
            <div className="form-stack modal-fields">
              {editor.kind === 'delete' ? (
                <p>
                  Xóa gift code <b>{editor.gift.code}</b>?
                </p>
              ) : (
                <>
                  <label>
                    Mã giảm giá
                    <input
                      name="code"
                      required
                      maxLength={64}
                      pattern={'[A-Za-z0-9_\\-]+'}
                      defaultValue={selected?.code}
                    />
                  </label>
                  <label>
                    Giảm giá (%)
                    <input
                      name="percent"
                      type="number"
                      min="0.01"
                      max="100"
                      step="0.01"
                      required
                      defaultValue={selected?.percent}
                    />
                  </label>
                  <label>
                    Số lượt sử dụng
                    <input
                      name="quantity"
                      type="number"
                      min="0"
                      step="1"
                      required
                      defaultValue={selected?.quantity ?? 1}
                    />
                  </label>
                  <label>
                    Trạng thái
                    <select name="active" defaultValue={selected?.active ?? 1}>
                      <option value="1">Mở</option>
                      <option value="0">Khóa</option>
                    </select>
                  </label>
                </>
              )}
              <p className="form-error" aria-live="polite">
                {error}
              </p>
            </div>
            <div className="dialog-footer">
              {editor.kind==='delete'&&<button type="button" className="button quiet" disabled={busy} onClick={close}>Đóng</button>}
              <button
                type="submit"
                className={'button ' + (editor.kind === 'delete' ? 'danger' : 'primary')}
                disabled={busy}
              >
                {editor.kind === 'delete' ? 'Xóa' : 'Lưu gift code'}
              </button>
            </div>
          </form>
        </dialog>
      )}
    </>
  );
}
