import { useEffect, useId, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';

/** Công tắc bật/tắt có aria-label (role=switch). */
export function Switch({ checked, onChange, label, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      className={`adm-switch${checked ? ' is-on' : ''}`}
      onClick={() => onChange(!checked)}
    >
      <span aria-hidden />
    </button>
  );
}

/** Hộp thoại modal: khoá focus đơn giản, Esc để đóng, trả focus khi đóng. */
export function Modal({ title, onClose, children, footer, wide, className = '' }: {
  title: string; onClose: () => void; children: ReactNode; footer?: ReactNode; wide?: boolean; className?: string;
}) {
  const id = useId();
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    const el = ref.current;
    el?.querySelector<HTMLElement>('[data-autofocus], button, [href], input, select')?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.stopPropagation(); onClose(); }
      if (e.key === 'Tab' && el) {
        const f = [...el.querySelectorAll<HTMLElement>('button:not([disabled]), [href], input:not([disabled]), select, [tabindex="0"]')];
        if (!f.length) return;
        const first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    };
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('keydown', onKey); prev?.focus?.(); };
  }, [onClose]);
  return (
    <div className="adm-modal-scrim" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={ref} className={`adm-modal${wide ? ' adm-modal--wide' : ''} ${className}`} role="dialog" aria-modal="true" aria-labelledby={id}>
        <div className="adm-modal-head">
          <h2 id={id}>{title}</h2>
          <button type="button" className="adm-icon-btn" aria-label="Đóng" onClick={onClose}><X size={18} /></button>
        </div>
        <div className="adm-modal-body">{children}</div>
        {footer && <div className="adm-modal-foot">{footer}</div>}
      </div>
    </div>
  );
}

export function SectionTitle({ icon, children, action }: { icon?: ReactNode; children: ReactNode; action?: ReactNode }) {
  return (
    <div className="adm-section-title">
      {icon && <span className="adm-section-ic" aria-hidden>{icon}</span>}
      <h3>{children}</h3>
      {action}
    </div>
  );
}
