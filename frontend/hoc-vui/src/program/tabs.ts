import { Award, FolderOpen, LayoutGrid, Route, Wrench, type LucideIcon } from 'lucide-react';
import type { ProgramModuleKey } from '../api/types';

export type ProgramTabKey = 'subjects' | 'roadmap' | 'practice' | 'assessment' | 'resources';

/** Tab trang Khóa học. slug = đoạn URL (/khoa-hoc/:programId/:slug); tab đầu không có slug. */
export const PROGRAM_TABS: { key: ProgramTabKey; slug: string; label: string; icon: LucideIcon; module: ProgramModuleKey }[] = [
  { key: 'subjects', slug: '', label: 'Danh sách môn học', icon: LayoutGrid, module: 'subjects' },
  { key: 'roadmap', slug: 'lo-trinh', label: 'Lộ trình học', icon: Route, module: 'roadmap' },
  { key: 'practice', slug: 'du-an-thuc-hanh', label: 'Dự án & Thực hành', icon: Wrench, module: 'practice' },
  { key: 'assessment', slug: 'danh-gia-chung-nhan', label: 'Đánh giá & Chứng nhận', icon: Award, module: 'assessment' },
  { key: 'resources', slug: 'tai-lieu', label: 'Tài liệu', icon: FolderOpen, module: 'resources' },
];

export const tabBySlug = (slug: string | undefined) => PROGRAM_TABS.find((t) => t.slug === (slug ?? ''));
export const tabPath = (programId: string, key: ProgramTabKey) => {
  const t = PROGRAM_TABS.find((x) => x.key === key)!;
  return `/khoa-hoc/${encodeURIComponent(programId)}${t.slug ? `/${t.slug}` : ''}`;
};
