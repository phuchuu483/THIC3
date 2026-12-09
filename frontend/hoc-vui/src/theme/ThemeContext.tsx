import { createContext, useContext, type ReactNode } from 'react';
import { DEFAULT_THEME } from './themePacks';
import type { ResolvedTheme } from './types';

const Ctx = createContext<ResolvedTheme>({ ...DEFAULT_THEME, source: 'default' });

export function ThemeScope({ theme, children }: { theme: ResolvedTheme; children: ReactNode }) {
  return <Ctx.Provider value={theme}>{children}</Ctx.Provider>;
}

export const useTheme = () => useContext(Ctx);
