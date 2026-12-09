import { Link } from 'react-router-dom';
import { api } from '../api';
import { subjectLabel } from '../layout/Header';
import { useApp } from '../state/AppState';
import { THEME_PACKS } from '../theme/themePacks';
import { isCustomEnabled } from '../theme/resolveTheme';
import { Img } from '../ui/Img';
import { useAsync } from '../ui/useAsync';
import { ErrorBox, Loading } from '../ui/States';

/** Admin > Gói chủ đề: danh sách theme pack trong registry và các môn đang dùng (chỉ đọc). */
export function ThemePacksPage() {
  const app = useApp();
  const sums = useAsync(() => api.listAdminThemeSummaries(), []);
  if (sums.error) return <div className="adm-page-state"><ErrorBox error={sums.error} onRetry={sums.reload} /></div>;
  if (!sums.data) return <div className="adm-page-state"><Loading /></div>;
  const usedBy = (id: string) => app.subjects.filter((s) => {
    const p = sums.data!.find((x) => x.subjectId === s.id)?.published;
    return p && isCustomEnabled(p) && p.themeId === id;
  });
  return (
    <div className="adm-packs-page">
      <section className="adm-panel">
        <div className="adm-panel-head">
          <h2>Gói chủ đề (Theme pack)</h2>
          <p className="adm-muted">Gói là dữ liệu dùng lại cho nhiều môn, cùng một bố cục học sinh chuẩn. Thêm gói mới: khai báo trong <code>src/theme/themePacks.ts</code> (xem README). Gán gói cho môn ở <Link to="/giao-dien">Cấu hình giao diện</Link>.</p>
        </div>
        <ul className="adm-packs">
          {THEME_PACKS.map((p) => {
            const used = usedBy(p.id);
            const thumb = p.thumbnail ?? p.assets.background;
            return (
              <li key={p.id} className="adm-card adm-pack">
                <span className="adm-theme-thumb">{thumb ? <Img path={thumb} alt="" fit="cover" /> : <span className="adm-theme-thumb-empty" />}</span>
                <div>
                  <h3>{p.name} {p.group && <span className="adm-pill">{p.group}</span>}</h3>
                  <p className="adm-muted">{p.description}</p>
                  <p className="adm-small"><code>{p.id}</code> · Base layout: {p.baseLayout}</p>
                  <p className="adm-small">{used.length ? <>Đang áp dụng cho: {used.map((s) => <Link key={s.id} to={`/giao-dien?mon=${s.id}`}>{subjectLabel(s)}</Link>).reduce<React.ReactNode[]>((a, x, i) => (i ? [...a, ', ', x] : [x]), [])}</> : 'Chưa môn nào áp dụng.'}</p>
                </div>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
