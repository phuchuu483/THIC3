import { useState, type ReactNode } from 'react';
import { assetSize, assetUrl } from '../theme/assets';

const reported = new Set<string>();
function report(path: string, why: string) {
  if (reported.has(path)) return;
  reported.add(path);
  console.error(`[bai-tap] Ảnh ${why}: ${path}. Dùng placeholder – kiểm tra gói asset (npm run assets).`);
}

/**
 * Ảnh của theme trang Bài tập: width/height theo manifest (chống layout shift), lazy-load ngoài viewport.
 * Path không có trong allowlist hoặc tải lỗi -> placeholder, layout không vỡ. PNG: contain; bìa/banner: cover.
 */
export function AssignImg({ path, alt = '', className, fit = 'contain', position, priority, placeholder }: {
  path?: string; alt?: string; className?: string; fit?: 'cover' | 'contain'; position?: string; priority?: boolean; placeholder?: ReactNode;
}) {
  const [failed, setFailed] = useState<string | null>(null);
  const size = assetSize(path);
  if (path && !size) report(path, 'không có trong manifest');
  if (!path || !size || failed === path) return <>{placeholder ?? null}</>;
  return (
    <img
      src={assetUrl(path)}
      alt={alt}
      width={size[0]}
      height={size[1]}
      className={className}
      style={{ objectFit: fit, objectPosition: position }}
      loading={priority ? 'eager' : 'lazy'}
      decoding="async"
      fetchPriority={priority ? 'high' : undefined}
      draggable={false}
      onError={() => { report(path, 'tải lỗi'); setFailed(path); }}
    />
  );
}
