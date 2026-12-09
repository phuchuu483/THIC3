import { createContext, useContext, useState, type ReactNode } from 'react';
import { DEFAULT_PROGRAM_THEME } from './programThemes';
import { programCssVars, resolveProgramTheme } from './resolveProgramTheme';
import type { ResolvedProgramTheme } from './types';
import { assetSize, assetUrl } from '../theme/assets';

const Ctx = createContext<ResolvedProgramTheme>(resolveProgramTheme(null, [], DEFAULT_PROGRAM_THEME));

/** Phạm vi theme NGÀNH cho trang Khóa học: CSS variables + context ảnh. Không ảnh hưởng trang khác. */
export function ProgramThemeProvider({ theme, children, className = '' }: { theme: ResolvedProgramTheme; children: ReactNode; className?: string }) {
  return (
    <Ctx.Provider value={theme}>
      <div className={`pc-scope ${className}`.trim()} style={programCssVars(theme)} data-program-theme={theme.id}>
        {children}
      </div>
    </Ctx.Provider>
  );
}

export const useProgramTheme = () => useContext(Ctx);

const reported = new Set<string>();
function report(path: string, why: string) {
  if (reported.has(path)) return;
  reported.add(path);
  console.error(`[khoa-hoc] Ảnh ${why}: ${path}. Dùng placeholder CSS – kiểm tra gói asset (npm run assets).`);
}

/**
 * Ảnh của theme ngành: width/height theo manifest (chống layout shift), lazy-load ngoài viewport.
 * Path không có trong allowlist hoặc tải lỗi -> placeholder (children) + log lỗi, layout không vỡ.
 */
export function ProgramImg({ path, alt = '', className, fit = 'contain', position, priority, placeholder }: {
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
