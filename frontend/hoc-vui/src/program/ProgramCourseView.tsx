import { Link, useLocation } from 'react-router-dom';
import { CheckCircle2, Circle, CircleDot, Info, Layers } from 'lucide-react';
import type { ProgramOverview, ProgramSubject } from '../api/types';
import { ProgramHero } from './ProgramHero';
import { ProgramStats } from './ProgramStats';
import { CertificatePanel, CourseAchievements, CourseMissions, ProgramProgress } from './ProgramSide';
import { ProgramImg, ProgramThemeProvider, useProgramTheme } from './ProgramThemeProvider';
import { arrangeSubjects, moduleState, type ModuleState } from './resolveProgramTheme';
import { returnState, SubjectCardGrid, type SubjectNav } from './SubjectCardGrid';
import { PROGRAM_TABS, tabPath, type ProgramTabKey } from './tabs';
import type { ResolvedProgramTheme } from './types';
import './program.css';

export interface ProgramCourseViewProps {
  overview: ProgramOverview;
  theme: ResolvedProgramTheme;
  tab: ProgramTabKey;
  /** Chọn môn hiện tại trước khi điều hướng sang trang môn / bài học. */
  onSelectSubject?: (subjectId: string) => void;
  /** Live Preview Admin: không điều hướng, khung inert. */
  preview?: boolean;
  /** Nhãn dữ liệu minh họa (Admin preview / mock). */
  dataNote?: string;
}

/**
 * Trang Khóa học cấp ngành (component thuần, dùng chung cho trang học sinh và Live Preview Admin).
 * Mọi số liệu lấy từ ProgramOverview; module không hỗ trợ -> ghi rõ, module Admin tắt -> ẩn.
 */
export function ProgramCourseView({ overview: o, theme: pt, tab, onSelectSubject, preview, dataNote }: ProgramCourseViewProps) {
  const subjects = arrangeSubjects(o.subjects, pt);
  const st = (k: Parameters<typeof moduleState>[2]) => moduleState(o, pt, k);
  const tabs = PROGRAM_TABS.map((t) => ({ ...t, state: st(t.module) })).filter((t) => t.state !== 'off');
  const current = tabs.find((t) => t.key === tab);
  const loc = useLocation();
  // Nút học trong trang Khóa học mở thẳng màn hình bài học và quay lại đúng trang/tab này (không sang trang môn '/').
  const returnTo = preview ? undefined : `${loc.pathname}${loc.search}`;
  const nav: SubjectNav = { onOpen: onSelectSubject, returnTo, fallbackHref: tabPath(o.program.id, 'roadmap') };
  const showAch = st('achievements') === 'on' && !!o.achievements;
  const showMis = st('missions') === 'on' && !!o.missions;
  const showCert = st('certificate') === 'on' && !!o.certificate;
  const assessmentHref = tabs.some((t) => t.key === 'assessment' && t.state === 'on') ? tabPath(o.program.id, 'assessment') : undefined;

  return (
    <ProgramThemeProvider theme={pt} className={preview ? 'is-preview' : ''}>
      <div className="pc-page">
        <ProgramHero program={o.program} preview={preview} />
        {dataNote && <p className="pc-data-note" role="note"><Info size={15} aria-hidden /> {dataNote}</p>}
        <ProgramStats stats={o.stats} />

        <div className="pc-body">
          <div className="pc-main">
            <nav className="pc-tabs" aria-label="Mục của khóa học">
              {tabs.map((t) => {
                const active = t.key === tab;
                const cls = `pc-tab${active ? ' is-active' : ''}${t.state === 'unsupported' ? ' is-unsupported' : ''}`;
                const inner = <><t.icon size={18} aria-hidden /><span>{t.label}</span>{t.state === 'unsupported' && <em className="pc-soon">Chưa hỗ trợ</em>}</>;
                return preview
                  ? <span key={t.key} className={cls} aria-current={active ? 'page' : undefined}>{inner}</span>
                  : <Link key={t.key} to={tabPath(o.program.id, t.key)} className={cls} aria-current={active ? 'page' : undefined}>{inner}</Link>;
              })}
            </nav>

            <section className="pc-panel pc-tabpanel" aria-label={current?.label ?? 'Nội dung'}>
              <TabContent tab={tab} state={current?.state ?? 'off'} o={o} subjects={subjects} nav={nav} preview={preview} showAch={showAch} showCert={showCert} />
            </section>
          </div>

          <aside className="pc-side" aria-label="Tiến độ và thành tích">
            <ProgramProgress
              p={o.progress}
              cont={o.continue}
              onContinue={() => o.continue && onSelectSubject?.(o.continue.subjectId)}
              returnTo={returnTo}
              preview={preview}
            />
            {showAch && <CourseAchievements items={o.achievements!} allHref={preview ? undefined : assessmentHref} />}
            {showMis && <CourseMissions items={o.missions!} />}
            {showCert && <CertificatePanel cert={o.certificate!} />}
          </aside>
        </div>
      </div>
    </ProgramThemeProvider>
  );
}

function TabContent({ tab, state, o, subjects, nav, preview, showAch, showCert }: {
  tab: ProgramTabKey; state: ModuleState; o: ProgramOverview; subjects: ProgramSubject[]; nav: SubjectNav; preview?: boolean; showAch: boolean; showCert: boolean;
}) {
  if (state === 'off') {
    return <Notice title="Mục này đang tắt">Quản trị viên đã tắt mục này cho ngành. <BackLink o={o} preview={preview} /></Notice>;
  }
  if (state === 'unsupported') {
    return <Notice title="Chưa hỗ trợ">Hệ thống chưa có dữ liệu cho mục này. Nội dung sẽ hiển thị khi module được triển khai. <BackLink o={o} preview={preview} /></Notice>;
  }
  switch (tab) {
    case 'subjects':
      return (
        <>
          <SectionHead title="Các môn học trong khóa học" sub="Hoàn thành lần lượt các môn học để tích lũy kiến thức và nhận chứng nhận ngành." />
          <SubjectCardGrid subjects={subjects} nav={nav} />
        </>
      );
    case 'roadmap':
      return (
        <>
          <SectionHead title="Lộ trình học" sub="Thứ tự môn và bài học của ngành. Bài đã học, đang học và chưa học được đánh dấu theo tiến độ của bạn." />
          {subjects.length ? (
            <ol className="pc-roadmap">
              {subjects.map((s, i) => (
                <li key={s.id} className={`pc-step pc-step--${s.status}`}>
                  <span className="pc-step-no" aria-hidden>{i + 1}</span>
                  <div className="pc-step-body">
                    <h3>{s.name} <small>{s.lessonsDone}/{s.lessonsTotal} bài · {s.progress}%</small></h3>
                    {s.lessons.length ? (
                      <ol className="pc-lessons">
                        {s.lessons.map((l) => (
                          <li key={l.id} className={`is-${l.status}`}>
                            {l.status === 'done' ? <CheckCircle2 size={16} aria-hidden /> : l.status === 'in_progress' ? <CircleDot size={16} aria-hidden /> : <Circle size={16} aria-hidden />}
                            {preview || s.access === 'locked' ? <span>{l.title}</span> : <Link to={l.href} state={returnState(nav.returnTo)} onClick={() => nav.onOpen?.(s.id)}>{l.title}</Link>}
                            <span className="sr-only">{l.status === 'done' ? ' (đã học)' : l.status === 'in_progress' ? ' (đang học)' : ' (chưa học)'}</span>
                          </li>
                        ))}
                      </ol>
                    ) : <p className="pc-muted">Môn chưa có bài học.</p>}
                  </div>
                </li>
              ))}
            </ol>
          ) : <p className="pc-muted">Ngành chưa có môn học khả dụng.</p>}
        </>
      );
    case 'assessment':
      return (
        <>
          <SectionHead title="Đánh giá & Chứng nhận" sub="Mức độ hoàn thành từng môn, thành tích đã đạt và điều kiện nhận chứng nhận ngành." />
          <table className="pc-table">
            <thead><tr><th scope="col">Môn học</th><th scope="col">Bài hoàn thành</th><th scope="col">Trạng thái</th></tr></thead>
            <tbody>
              {subjects.map((s) => (
                <tr key={s.id}>
                  <td>{s.name}</td>
                  <td>{s.lessonsDone}/{s.lessonsTotal} ({s.progress}%)</td>
                  <td>{s.access === 'locked' ? 'Chưa mở' : s.status === 'completed' ? 'Đã hoàn thành' : s.status === 'in_progress' ? 'Đang học' : 'Chưa bắt đầu'}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {showAch && o.achievements && <CourseAchievements items={o.achievements} max={o.achievements.length} />}
          {showCert && o.certificate && <CertificatePanel cert={o.certificate} />}
        </>
      );
    default:
      return <Notice title="Chưa hỗ trợ">Hệ thống chưa có dữ liệu cho mục này.</Notice>;
  }
}

function SectionHead({ title, sub }: { title: string; sub?: string }) {
  const pt = useProgramTheme();
  return (
    <div className="pc-section-head">
      <span className="pc-panel-ic" aria-hidden><ProgramImg path={pt.assets.stats.lessons} placeholder={<Layers />} /></span>
      <div>
        <h2>{title}</h2>
        {sub && <p>{sub}</p>}
      </div>
    </div>
  );
}

function Notice({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="pc-empty" role="status">
      <Info aria-hidden />
      <p><b>{title}.</b> {children}</p>
    </div>
  );
}

function BackLink({ o, preview }: { o: ProgramOverview; preview?: boolean }) {
  if (preview) return null;
  return <Link to={tabPath(o.program.id, 'subjects')}>Về danh sách môn học</Link>;
}
