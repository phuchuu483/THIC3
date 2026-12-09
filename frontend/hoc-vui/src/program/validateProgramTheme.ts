import type { ProgramModuleKey } from '../api/types';
import type { ColorToken } from '../theme/types';
import { ALLOWED_ASSETS } from '../theme/validate';
import { validateAssignmentsConfig } from '../assignments/resolveAssignments';
import { validateAttemptConfig } from '../attempt/resolveAttempt';
import { validateHomeConfig } from './home/resolveHome';
import { PROGRAM_MODULE_KEYS } from './resolveProgramTheme';
import type { ProgramAssetSlot, ProgramThemeConfig, ProgramThemePack } from './types';

const HEX = /^#[0-9a-fA-F]{6}$/;
const POS = /^(100|[1-9]?\d)% (100|[1-9]?\d)%$/;
const ID = /^[\w-]{1,80}$/;
const COLOR_KEYS: ColorToken[] = ['primary', 'secondary', 'card', 'text', 'accent', 'border'];

/** Loại ảnh hợp lệ theo vị trí (giống validate.ts của theme môn). */
export const PROGRAM_ASSET_KIND: Record<ProgramAssetSlot, RegExp> = {
  hero: /\/(banners|backgrounds)\/[\w-]+\.(webp|jpe?g)$/,
  background: /\/(backgrounds|illustrations)\/[\w-]+\.(webp|jpe?g)$/,
  sidebarMascot: /\/mascots\/[\w-]+\.(png|webp)$/,
  programIcon: /\/icons\/[\w/-]+\.(png|webp)$/,
  certificateArt: /\/(illustrations|badges|icons)\/[\w/-]+\.(png|webp)$/,
  certificateMascot: /\/mascots\/[\w-]+\.(png|webp)$/,
};
export const PROGRAM_COVER_KIND = /\/(covers|backgrounds|banners|previews)\/[\w-]+\.(webp|jpe?g)$/;
export const PROGRAM_ICON_KIND = /\/icons\/[\w/-]+\.(png|webp)$/;
export const PROGRAM_ASSET_SLOTS = Object.keys(PROGRAM_ASSET_KIND) as ProgramAssetSlot[];

const TOP = new Set(['programId', 'themeId', 'override', 'subjectOrder', 'subjects', 'modules', 'home', 'assignments', 'attempt', 'version', 'publishedAt', 'publishedBy', 'note']);
const SUBJECT_KEYS = new Set(['assetKey', 'cover', 'icon', 'coverPosition', 'hidden']);

const asset = (v: unknown, rule: RegExp) => typeof v === 'string' && ALLOWED_ASSETS.includes(v) && rule.test('/' + v);

/**
 * Validate cấu hình giao diện ngành – dùng chung client và (bản port) server.
 * Chỉ nhận màu hex, asset trong allowlist manifest, vị trí dạng "x% y%", khoá trong registry. Không nhận HTML/JS/URL.
 */
export function validateProgramThemeConfig(input: unknown, packs: ProgramThemePack[]): { ok: true; value: ProgramThemeConfig } | { ok: false; errors: string[] } {
  const errors: string[] = [];
  const c = input as Partial<ProgramThemeConfig> | null;
  if (!c || typeof c !== 'object') return { ok: false, errors: ['Cấu hình không hợp lệ'] };
  if (typeof c.programId !== 'string' || !ID.test(c.programId)) errors.push('Thiếu hoặc sai programId');
  if (c.themeId !== null && !packs.some((p) => p.id === c.themeId)) errors.push(`Theme ngành không tồn tại: ${String(c.themeId)}`);
  for (const k of Object.keys(c)) if (!TOP.has(k)) errors.push(`Trường không được phép: ${k}`);

  const ov = c.override ?? {};
  for (const k of Object.keys(ov)) if (k !== 'tokens' && k !== 'assets') errors.push(`Trường không được phép: override.${k}`);
  for (const [k, v] of Object.entries(ov.tokens ?? {})) {
    if (!COLOR_KEYS.includes(k as ColorToken)) errors.push(`Token không được phép: ${k}`);
    else if (typeof v !== 'string' || !HEX.test(v)) errors.push(`Màu không hợp lệ cho ${k}`);
  }
  for (const [k, v] of Object.entries(ov.assets ?? {})) {
    if (v === undefined) continue;
    if (k === 'heroPosition') { if (typeof v !== 'string' || !POS.test(v)) errors.push('Vị trí ảnh hero phải dạng "x% y%"'); continue; }
    if (!(k in PROGRAM_ASSET_KIND)) errors.push(`Khoá asset không được phép: ${k}`);
    else if (!asset(v, PROGRAM_ASSET_KIND[k as ProgramAssetSlot])) errors.push(`Ảnh không hợp lệ cho ${k}: ${String(v)}`);
  }

  if (c.subjectOrder !== undefined) {
    if (!Array.isArray(c.subjectOrder) || c.subjectOrder.some((x) => typeof x !== 'string' || !ID.test(x))) errors.push('subjectOrder phải là danh sách ID môn');
    else if (new Set(c.subjectOrder).size !== c.subjectOrder.length) errors.push('subjectOrder có ID trùng');
  }
  const pack = c.themeId ? packs.find((p) => p.id === c.themeId) : undefined;
  for (const [id, s] of Object.entries(c.subjects ?? {})) {
    if (!ID.test(id) || !s || typeof s !== 'object') { errors.push(`Cấu hình môn không hợp lệ: ${id}`); continue; }
    for (const k of Object.keys(s)) if (!SUBJECT_KEYS.has(k)) errors.push(`Trường không được phép cho môn ${id}: ${k}`);
    if (s.assetKey !== undefined && (typeof s.assetKey !== 'string' || !(pack && Object.hasOwn(pack.assets.subjects, s.assetKey)))) errors.push(`Bộ ảnh môn không có trong theme: ${String(s.assetKey)}`);
    if (s.cover !== undefined && !asset(s.cover, PROGRAM_COVER_KIND)) errors.push(`Ảnh bìa không hợp lệ cho môn ${id}`);
    if (s.icon !== undefined && !asset(s.icon, PROGRAM_ICON_KIND)) errors.push(`Icon không hợp lệ cho môn ${id}`);
    if (s.coverPosition !== undefined && (typeof s.coverPosition !== 'string' || !POS.test(s.coverPosition))) errors.push(`Vị trí ảnh bìa môn ${id} phải dạng "x% y%"`);
    if (s.hidden !== undefined && typeof s.hidden !== 'boolean') errors.push(`hidden của môn ${id} phải là boolean`);
  }
  for (const [k, v] of Object.entries(c.modules ?? {})) {
    if (!PROGRAM_MODULE_KEYS.includes(k as ProgramModuleKey)) errors.push(`Module không có trong registry: ${k}`);
    else if (typeof v !== 'boolean') errors.push(`Module ${k} phải là boolean`);
  }

  const home = c.home !== undefined ? validateHomeConfig(c.home) : undefined;
  if (home) errors.push(...home.errors);
  const assignments = c.assignments !== undefined ? validateAssignmentsConfig(c.assignments) : undefined;
  if (assignments) errors.push(...assignments.errors);
  const attempt = c.attempt !== undefined ? validateAttemptConfig(c.attempt) : undefined;
  if (attempt) errors.push(...attempt.errors);

  if (errors.length) return { ok: false, errors };
  const subjects = Object.fromEntries(Object.entries(c.subjects ?? {}).map(([id, s]) => [id, Object.fromEntries(Object.entries(s).filter(([, v]) => v !== undefined && v !== ''))]));
  return {
    ok: true,
    value: {
      programId: c.programId!,
      themeId: c.themeId ?? null,
      override: { tokens: { ...ov.tokens }, assets: { ...ov.assets } },
      ...(c.subjectOrder?.length && { subjectOrder: [...c.subjectOrder] }),
      ...(Object.keys(subjects).length && { subjects }),
      ...(c.modules && Object.keys(c.modules).length && { modules: { ...c.modules } }),
      ...(home?.value && { home: home.value }),
      ...(assignments?.value && { assignments: assignments.value }),
      ...(attempt?.value && { attempt: attempt.value }),
      version: c.version ?? 0,
      publishedAt: c.publishedAt ?? null,
    },
  };
}
