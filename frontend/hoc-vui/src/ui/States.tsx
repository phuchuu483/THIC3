export function Loading({ label = 'Đang tải…' }: { label?: string }) {
  return <div className="state" role="status"><span className="spinner" aria-hidden /> {label}</div>;
}
export function ErrorBox({ error, onRetry }: { error: Error; onRetry?: () => void }) {
  return (
    <div className="state state--error" role="alert">
      Không tải được dữ liệu: {error.message}
      {onRetry && <button className="btn btn--soft btn--sm" onClick={onRetry}>Thử lại</button>}
    </div>
  );
}
