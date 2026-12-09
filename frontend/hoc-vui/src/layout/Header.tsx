import { useEffect, useState } from 'react';
import { preload } from 'react-dom';
import { Bell, Clock } from 'lucide-react';
import type { Subject, User } from '../api';
import { assetUrl } from '../theme/assets';
import { useTheme } from '../theme/ThemeContext';
import { Img } from '../ui/Img';
import { greeting } from '../ui/format';

interface Props { user?: User; subject?: Subject; subjects: Subject[]; onSubjectChange?: (id: string) => void; showHero?: boolean }

export const subjectLabel = (s: Subject) => (s.levelLabel ? `${s.name} – ${s.levelLabel}` : s.name);

export function Header({ user, subject, subjects, onSubjectChange, showHero = true }: Props) {
  const { assets } = useTheme();
  const now = useNow();
  // Banner là ảnh LCP: preload theo theme đang áp dụng (không preload cứng trong index.html)
  const banner = assets.bannerRight;
  const bannerSrc = showHero ? assetUrl(banner) : undefined;
  if (bannerSrc) preload(bannerSrc, { as: 'image', fetchPriority: 'high' });

  return (
    <>
    {/* Ô chọn môn nằm trên banner; chuông + đồng hồ nằm trong banner (trang không có banner thì đồng hồ ở đây) */}
    {((subjects.length > 1 && onSubjectChange) || !showHero) && (
    <div className="topbar">
        {subjects.length > 1 && onSubjectChange && (
          <label className="subject-switch">
            <span className="sr-only">Chọn môn học</span>
            <select value={subject?.id} onChange={(e) => onSubjectChange(e.target.value)}>
              {subjects.map((s) => <option key={s.id} value={s.id}>{subjectLabel(s)}</option>)}
            </select>
          </label>
        )}
        {!showHero && <ClockChip now={now} />}
      </div>
    )}
    {showHero && (
    <header className={`hero${banner ? ' hero--banner' : ''}`}>
      {banner ? (
        <div className="hero-art" aria-hidden>
          <Img path={banner} alt="" fit="cover" priority />
        </div>
      ) : assets.bannerMascot ? (
        <div className="hero-mascot" aria-hidden>
          <Img path={assets.bannerMascot} alt="" priority />
        </div>
      ) : null}
      <div className="hero-text">
        <p className="hero-greet">{greeting(now)}{user ? `, ${user.name}!` : '!'} 👋</p>
        <h1>
          {subject?.name ?? 'Đang tải…'}
          {subject?.levelLabel && <span className="hero-chip">{subject.levelLabel}</span>}
        </h1>
        {subject?.tagline && <p className="hero-tagline">{subject.tagline}</p>}
      </div>
      <div className="hero-tools">
        <button type="button" className="hero-bell" aria-label="Thông báo (chưa có thông báo mới)" title="Chưa có thông báo mới">
          <Bell size={20} />
        </button>
        <ClockChip now={now} />
      </div>
    </header>
    )}
    </>
  );
}

function ClockChip({ now }: { now: Date }) {
  return (
    <div className="clock" aria-label="Thời gian hiện tại">
      <Clock size={22} />
      <div>
        <strong>{now.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}</strong>
        <span>{now.toLocaleDateString('vi-VN')}</span>
      </div>
    </div>
  );
}

function useNow() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(t);
  }, []);
  return now;
}
