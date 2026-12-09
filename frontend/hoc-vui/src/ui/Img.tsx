import { UserRound, type LucideIcon } from 'lucide-react';
import { assetSize, assetUrl } from '../theme/assets';

interface ImgProps {
  path?: string;
  /** alt="" cho ảnh trang trí; có nội dung cho icon mang nghĩa. */
  alt: string;
  className?: string;
  priority?: boolean;
  fit?: 'contain' | 'cover';
}

/** Ảnh từ gói asset: width/height theo manifest (chống layout shift), lazy-load trừ hero. */
export function Img({ path, alt, className, priority, fit = 'contain' }: ImgProps) {
  const src = assetUrl(path);
  if (!src) return null;
  const [w, h] = assetSize(path) ?? [];
  return (
    <img
      src={src}
      alt={alt}
      width={w}
      height={h}
      className={className}
      style={{ objectFit: fit }}
      loading={priority ? 'eager' : 'lazy'}
      decoding="async"
      fetchPriority={priority ? 'high' : undefined}
      draggable={false}
    />
  );
}

/** Icon 3D từ theme; nếu theme không có (vd. môn fallback default) dùng icon thư viện. */
export function ThemedIcon({ path, fallback: Fallback, alt, className = '' }: { path?: string; fallback: LucideIcon; alt: string; className?: string }) {
  if (path) return <Img path={path} alt={alt} className={`themed-icon ${className}`} />;
  return (
    <span className={`themed-icon themed-icon--fallback ${className}`} role={alt ? 'img' : undefined} aria-label={alt || undefined} aria-hidden={alt ? undefined : true}>
      <Fallback strokeWidth={1.8} />
    </span>
  );
}

/** Avatar: ảnh thật của người dùng > avatar mặc định của theme > icon. */
export function AvatarImg({ url, path }: { url?: string | null; path?: string }) {
  if (url) return <img src={url} alt="" width={64} height={64} />;
  if (path) return <Img path={path} alt="" />;
  return <UserRound strokeWidth={1.6} />;
}
