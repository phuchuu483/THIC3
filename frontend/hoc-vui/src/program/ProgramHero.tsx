import { Link } from 'react-router-dom';
import { ChevronRight, Home } from 'lucide-react';
import type { Program } from '../api/types';
import { BannerTools } from '../layout/PageBanner';
import { ProgramImg, useProgramTheme } from './ProgramThemeProvider';

/**
 * Hero ngành dùng chung cho trang Khóa học và Trang chủ ngành: ảnh banner không chữ (cover, neo theo heroPosition)
 * + lớp xanh đậm bên trái; nhãn, tiêu đề, mô tả là chữ HTML lấy từ dữ liệu ngành. Chuông + đồng hồ ở góc phải trên.
 * Không có logo ngành và ô chọn ngành trên banner.
 */
export function ProgramHero({ program, preview, crumb = 'Khóa học', chip = 'Khóa học ngành', art }: {
  program: Program; preview?: boolean;
  /** Nhãn breadcrumb sau icon Trang chủ (vd. "Khóa học"). null = không có breadcrumb. */
  crumb?: string | null;
  /** Nhãn nhỏ trên tiêu đề. */
  chip?: string;
  /** Ảnh ghi đè (vd. Admin chọn banner riêng cho Trang chủ ngành); thiếu = banner của theme ngành. */
  art?: { path?: string; position?: string };
}) {
  const pt = useProgramTheme();
  const hero = art?.path ?? pt.assets.hero;
  const pos = art?.path ? art.position ?? pt.assets.heroPosition : pt.assets.heroPosition;
  return (
    <header className={`pc-hero${hero ? ' pc-hero--art' : ''}`} style={{ '--hero-pos': pos ?? '70% 50%' } as React.CSSProperties}>
      {hero && (
        <div className="pc-hero-art" aria-hidden>
          <ProgramImg path={hero} fit="cover" position="var(--hero-pos)" priority />
        </div>
      )}
      <nav className="pc-crumbs" aria-label="Đường dẫn">
        {preview ? <span><Home size={16} aria-hidden /><span className="sr-only">Trang chủ</span></span> : <Link to="/" aria-label="Trang chủ"><Home size={16} /></Link>}
        {crumb && <><ChevronRight size={14} aria-hidden /><span aria-current="page">{crumb}</span></>}
      </nav>
      <div className="pc-hero-body">
        <div className="pc-hero-text">
          <span className="pc-hero-chip">{chip}</span>
          <h1>{program.name}</h1>
          {program.description && <p>{program.description}</p>}
        </div>
      </div>
      <BannerTools />
    </header>
  );
}
