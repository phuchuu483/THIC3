import { Link } from 'react-router-dom';
import { ArrowRight, BookOpen, Coins, Gamepad2, Info, LayoutGrid, Repeat, Store } from 'lucide-react';
import type { Dashboard, Program, ProgramSubject, Subject, User } from '../../api/types';
import { ActivityFeed, Badges, Missions } from '../../dashboard/Modules';
import { GameCard, GamePreviewAction } from '../../dashboard/GameCard';
import { Leaderboard } from '../../dashboard/Leaderboard';
import { LessonGrid } from '../../dashboard/LessonGrid';
import { StatCards } from '../../dashboard/StatCards';
import { useNow } from '../../layout/PageBanner';
import { useTheme } from '../../theme/ThemeContext';
import { Img, ThemedIcon } from '../../ui/Img';
import { greeting, num } from '../../ui/format';
import { ProgramHero } from '../ProgramHero';
import { ProgramThemeProvider } from '../ProgramThemeProvider';
import type { ResolvedProgramTheme } from '../types';
import '../program.css';
import { homeWidgetOn } from './resolveHome';
import type { HomeWidgetKey, ResolvedProgramHome } from './types';
import './programHome.css';

/** Trang chủ chỉ xem trước tối đa 4 vật phẩm; danh mục đầy đủ ở /cua-hang. */
const SHOP_PREVIEW_MAX = 4;
/** Số bài hiển thị trên trang chủ (lưới tối đa 8 cột). Toàn bộ bài ở trang môn. */
export const HOME_LESSON_MAX = 8;

export interface ProgramHomeViewProps {
  program: Program;
  /** Theme ngành (trang Khóa học): banner dùng chung + thứ tự môn. */
  course: ResolvedProgramTheme;
  /** Môn mở của ngành, đã áp thứ tự/ẩn của Admin (dữ liệu backend). */
  subjects: ProgramSubject[];
  /** Môn đang chọn (thuộc ngành) – quyết định bài học, nhiệm vụ, BXH, cửa hàng theo dữ liệu môn. */
  subject: Subject;
  onSubjectChange?: (id: string) => void;
  d: Dashboard;
  user?: User;
  home: ResolvedProgramHome;
  /** Live Preview Admin: không điều hướng (khung inert). */
  preview?: boolean;
  /** Dữ liệu của môn vừa đổi đang tải. */
  busy?: boolean;
  dataNote?: string;
}

/**
 * Bài hiển thị trên trang chủ: ≤ 8 bài, ưu tiên cửa sổ quanh bài đang học / chưa học đầu tiên.
 * Không thêm, không đổi tên bài; thứ tự theo dữ liệu.
 */
export function homeLessonWindow<T extends { order: number; status: string }>(lessons: T[], max = HOME_LESSON_MAX): { items: T[]; from: number; total: number } {
  const sorted = [...lessons].sort((a, b) => a.order - b.order);
  if (sorted.length <= max) return { items: sorted, from: 0, total: sorted.length };
  const focus = sorted.findIndex((l) => l.status === 'in_progress');
  const idx = focus >= 0 ? focus : Math.max(0, sorted.findIndex((l) => l.status === 'not_started'));
  const from = Math.max(0, Math.min(idx - 2, sorted.length - max));
  return { items: sorted.slice(from, from + max), from, total: sorted.length };
}

/**
 * Trang chủ cấp ngành (renderer thuần, dùng chung trang học sinh và Live Preview Admin).
 * Tái sử dụng widget của dashboard môn (KPI, bài học, nhiệm vụ, BXH, huy hiệu, hoạt động, thẻ trò chơi).
 * Mọi số liệu lấy từ API; widget chỉ hiện khi module của môn có thật và Admin không tắt.
 */
export function ProgramHomeView({ program, course, subjects, subject, onSubjectChange, d, user, home, preview, busy, dataNote }: ProgramHomeViewProps) {
  const on = (k: HomeWidgetKey) => homeWidgetOn(home, subject, k);
  const side = [
    on('leaderboard') && <Leaderboard key="lb" board={d.leaderboard} user={user} />,
    on('badges') && d.badges.length > 0 && <Badges key="ba" badges={d.badges} />,
    on('recentActivity') && <ActivityFeed key="ac" items={d.activity} />,
  ].filter(Boolean);
  const row = [
    on('pointsConversion') && <PointConversionCard key="ex" d={d} home={home} />,
    on('dailyMissions') && d.missions.length > 0 && <Missions key="mi" missions={d.missions} />,
  ].filter(Boolean);

  return (
    <div className="ph-page">
      <ProgramHomeHero program={program} user={user} home={home} course={course} preview={preview} />
      {dataNote && <p className="ph-note" role="note"><Info size={15} aria-hidden /> {dataNote}</p>}
      <StatCards d={d} shopEnabled={subject.features.shop && !preview} />

      <div className={`ph-body${side.length ? '' : ' no-side'}`}>
        <div className="ph-main">
          {on('lessons') && (
            <ProgramLessonPanel program={program} subjects={subjects} subject={subject} onSubjectChange={onSubjectChange} d={d} preview={preview} busy={busy} />
          )}
          {row.length > 0 && <div className={`ph-row${row.length === 1 ? ' is-single' : ''}`}>{row}</div>}
          {on('shopPreview') && d.shopPreview.length > 0 && <RewardShopPreview d={d} home={home} preview={preview} />}
        </div>
        {side.length > 0 && <aside className="ph-side" aria-label="Xếp hạng, thành tích và hoạt động">{side}</aside>}
      </div>
    </div>
  );
}

/**
 * Banner Trang chủ ngành: dùng CHUNG component hero của trang Khóa học (ảnh, lớp xanh, nhãn, chữ, chuông + đồng hồ)
 * trong phạm vi theme ngành. Nhãn là lời chào; ảnh riêng chỉ khi Admin chọn banner cho Trang chủ ngành.
 */
export function ProgramHomeHero({ program, user, home, course, preview }: {
  program: Program; user?: User; home: ResolvedProgramHome; course: ResolvedProgramTheme; preview?: boolean;
}) {
  const now = useNow();
  return (
    <ProgramThemeProvider theme={course}>
      <ProgramHero
        program={program}
        preview={preview}
        crumb="Trang chủ ngành"
        chip={`${greeting(now)}${user ? `, ${user.name}` : ''}! 👋`}
        art={home.assets.hero ? { path: home.assets.hero, position: home.assets.heroPosition } : undefined}
      />
    </ProgramThemeProvider>
  );
}

/** Bài học của môn đang chọn trong ngành; chọn môn khác ngay trên thẻ. */
function ProgramLessonPanel({ program, subjects, subject, onSubjectChange, d, preview, busy }: {
  program: Program; subjects: ProgramSubject[]; subject: Subject; onSubjectChange?: (id: string) => void; d: Dashboard; preview?: boolean; busy?: boolean;
}) {
  const current = subjects.find((s) => s.id === subject.id);
  const name = current?.name ?? subject.name;
  const win = homeLessonWindow(d.lessons);
  return (
    <section className="card ph-lessons" aria-labelledby="ph-lessons-title" aria-busy={busy || undefined}>
      <div className="card-head ph-lessons-head">
        <span className="card-head-icon"><BookOpen aria-hidden /></span>
        <h2 id="ph-lessons-title">Bài học trong khóa học: <span className="ph-subject-name">{name}</span></h2>
        <div className="ph-lessons-tools">
          {subjects.length > 1 && onSubjectChange && (
            <label className="ph-subject-switch">
              <span className="sr-only">Chọn môn học</span>
              <select value={subject.id} onChange={(e) => onSubjectChange(e.target.value)} disabled={preview}>
                {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </label>
          )}
          {!preview && <Link to="/" className="card-link">Xem tất cả bài học <ArrowRight size={16} /></Link>}
          {!preview && <Link to={`/khoa-hoc/${encodeURIComponent(program.id)}`} className="card-link"><LayoutGrid size={15} /> Tất cả môn</Link>}
        </div>
      </div>
      <LessonGrid lessons={win.items} />
      {win.total > win.items.length && (
        <p className="ph-lessons-more muted small">Đang hiển thị bài {win.from + 1}–{win.from + win.items.length} / {win.total}. Xem đủ ở trang môn học.</p>
      )}
    </section>
  );
}

/** Điểm → Xu: chỉ hiển thị quy tắc và giao dịch mới nhất do server trả. Không tính/cấp xu ở client. */
export function PointConversionCard({ d, home }: { d: Dashboard; home: ResolvedProgramHome }) {
  const { stats } = useTheme().assets;
  const art = home.assets.pointsDecoration;
  const reward = home.assets.pointsReward;
  return (
    <section className="card ph-exchange" aria-labelledby="ph-exchange-title">
      <div className="card-head">
        <span className="card-head-icon"><ThemedIcon path={stats.coins} fallback={Repeat} alt="" /></span>
        <h2 id="ph-exchange-title">Điểm → Xu</h2>
      </div>
      <div className="ph-exchange-body">
        <div className="ph-exchange-text">
          <p className="muted small">Hoàn thành bài kiểm tra, bài tập để nhận điểm. Điểm sẽ được tự động quy đổi thành xu.</p>
          <div className="exchange-rule" aria-label={`Tỷ lệ quy đổi: ${d.exchange.points} điểm bằng ${d.exchange.coins} xu`}>
            <strong>{num(d.exchange.points)} điểm</strong><span aria-hidden>=</span><strong><Coins size={18} className="coin-ic" aria-hidden /> {num(d.exchange.coins)} xu</strong>
          </div>
          {d.lastExchange ? (
            <div className="exchange-last">
              <div><span className="muted small">{d.lastExchange.label}</span><strong>{d.lastExchange.score}</strong></div>
              <span aria-hidden>→</span>
              <div className="exchange-got">
                <span className="muted small">Bạn nhận:</span>
                <strong>{reward && <Img path={reward} alt="" className="ph-reward-ic" />}+{num(d.lastExchange.coins)} xu</strong>
              </div>
            </div>
          ) : <p className="muted small">Chưa có giao dịch quy đổi.</p>}
        </div>
        {art && <div className="ph-exchange-art" aria-hidden><Img path={art} alt="" /></div>}
      </div>
    </section>
  );
}

/** Cửa hàng trò chơi: 4 sản phẩm nổi bật theo dữ liệu thật; mở khóa đi qua luồng xác nhận đổi xu của trang Cửa hàng. */
export function RewardShopPreview({ d, home, preview }: { d: Dashboard; home: ResolvedProgramHome; preview?: boolean }) {
  const { stats } = useTheme().assets;
  const art = home.assets.shopDecoration;
  return (
    <section className="card shop ph-shop" aria-labelledby="ph-shop-title">
      <div className="card-head shop-head">
        <span className="card-head-icon"><ThemedIcon path={stats.shop} fallback={Store} alt="" /></span>
        <div>
          <h2 id="ph-shop-title">Cửa hàng trò chơi</h2>
          <p className="muted small">Dùng xu để mở khóa trò chơi và nhận phần thưởng học tập.</p>
        </div>
        {!preview && (
          <Link to="/cua-hang" className="btn btn--soft">
            <ThemedIcon path={stats.games} fallback={Gamepad2} alt="" className="ph-btn-ic" /> Vào Cửa hàng ngay <ArrowRight size={16} />
          </Link>
        )}
      </div>
      <div className="ph-shop-row">
        {art && <div className="ph-shop-art" aria-hidden><Img path={art} alt="" fit="cover" /></div>}
        <div className="games">
          {d.shopPreview.slice(0, SHOP_PREVIEW_MAX).map((g) => <GameCard key={g.id} game={g} action={<GamePreviewAction game={g} />} />)}
        </div>
      </div>
    </section>
  );
}

/** Skeleton giữ khung bố cục (không nhảy layout khi dữ liệu về). */
export function ProgramHomeSkeleton() {
  return (
    <div className="ph-page ph-skeleton" role="status" aria-label="Đang tải trang chủ ngành">
      <div className="skeleton ph-sk-hero" />
      <div className="ph-sk-stats">{[0, 1, 2, 3, 4].map((i) => <div key={i} className="skeleton ph-sk-stat" />)}</div>
      <div className="ph-body">
        <div className="ph-main"><div className="skeleton ph-sk-card" /><div className="skeleton ph-sk-card ph-sk-card--sm" /></div>
        <div className="ph-side"><div className="skeleton ph-sk-card" /></div>
      </div>
    </div>
  );
}
