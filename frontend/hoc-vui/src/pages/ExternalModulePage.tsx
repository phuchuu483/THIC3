import { Link, useLocation } from 'react-router-dom';
import { isMockApi } from '../api';
import { useTheme } from '../theme/ThemeContext';
import { Img } from '../ui/Img';

/**
 * Route của module có sẵn trong hệ thống chính (Training/Testing/Thi thử, trò chơi).
 * Gói này không chứa logic đó; khi tích hợp, route này trỏ sang module thật.
 */
export function ExternalModulePage() {
  const { pathname } = useLocation();
  const { assets } = useTheme();
  return (
    <div className="page">
      <div className="card empty">
        <Img path={assets.emptyState} alt="" />
        <h2>Module chưa được nối</h2>
        <p className="muted">
          Đường dẫn <code>{pathname}</code> thuộc module Training/Testing hoặc trò chơi của hệ thống chính.
          {isMockApi && ' Bạn đang chạy với mock API.'}
        </p>
        <Link to="/" className="btn btn--primary">Về trang chủ</Link>
      </div>
    </div>
  );
}
