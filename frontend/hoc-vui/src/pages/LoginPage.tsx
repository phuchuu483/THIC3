import { useState, type FormEvent } from 'react';
import { Eye, EyeOff, LogIn } from 'lucide-react';
import { login } from '../api/thic3';
import { assetUrl, BRAND_LOGO } from '../theme/assets';
import './login.css';

/** Chỉ chuyển tới đường dẫn nội bộ (chống open redirect qua ?tiep=). */
function safeNext(v: string | null): string | null {
  return v && v.startsWith('/') && !v.startsWith('//') && !v.startsWith('/dang-nhap') ? v : null;
}

/**
 * /dang-nhap – đăng nhập bằng tài khoản THIC3 (POST /api/login, cookie HttpOnly).
 * Xong: admin -> trang quản trị THIC3 (/admin), học viên -> trang được yêu cầu hoặc trang chủ.
 */
export function LoginPage() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(true);
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const user = await login(username.trim(), password, remember);
      const next = safeNext(new URLSearchParams(window.location.search).get('tiep'));
      window.location.replace(next ?? (user.role === 'admin' ? '/admin' : '/'));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không đăng nhập được. Vui lòng thử lại.');
      setBusy(false);
    }
  }

  return (
    <main className="login" style={{ backgroundImage: `url(${assetUrl('logistics-home/assets/backgrounds/warehouse-interior.webp')})` }}>
      <div className="login-veil" aria-hidden />
      <section className="login-card" aria-labelledby="login-title">
        <img className="login-mascot" src={assetUrl('assets/mascots/cat-thumbs-up.png')} alt="" width={180} height={180} />
        <div className="login-brand">
          <img src={assetUrl(BRAND_LOGO)} alt="" width={40} height={40} />
          <div>
            <div className="login-brand-name">Học Vui</div>
            <div className="login-brand-sub">Học · Luyện · Nhận xu · Chơi</div>
          </div>
        </div>
        <h1 id="login-title">Xin chào, cùng học nhé!</h1>
        <form onSubmit={submit} className="login-form">
          <label>
            <span>Tên đăng nhập</span>
            <input value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" required maxLength={48} autoFocus />
          </label>
          <label>
            <span>Mật khẩu</span>
            <span className="login-pass">
              <input type={show ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required maxLength={128} />
              <button type="button" className="login-eye" onClick={() => setShow((v) => !v)} aria-label={show ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}>
                {show ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </span>
          </label>
          <label className="login-remember">
            <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
            <span>Ghi nhớ đăng nhập</span>
          </label>
          {error && <p className="login-error" role="alert">{error}</p>}
          <button type="submit" className="btn btn--primary login-submit" disabled={busy}>
            <LogIn size={18} /> {busy ? 'Đang đăng nhập…' : 'Đăng nhập'}
          </button>
        </form>
      </section>
    </main>
  );
}
