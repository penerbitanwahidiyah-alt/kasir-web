
import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/lib/supabase';
import { checkGlyph, lockGlyph, storeGlyph } from '../lib/icons';

export default function ResetPassword() {
  const navigate = useNavigate();

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [message, setMessage] = useState('');
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setMessage('');
    setSuccess(false);

    if (password.length < 8) {
      setMessage('Kata sandi minimal 8 karakter.');
      return;
    }

    if (password !== confirmPassword) {
      setMessage('Konfirmasi kata sandi tidak sama.');
      return;
    }

    setLoading(true);

    const { error } = await supabase.auth.updateUser({ password });

    setLoading(false);

    if (error) {
      setMessage(error.message);
      return;
    }

    setSuccess(true);
    setMessage('Kata sandi berhasil diperbarui.');

    setTimeout(() => navigate('/'), 2000);
  };

  return (
    <main className="login-page">
      <div className="login-shell fade-in">
        <section className="login-visual">
          <div className="login-brand">
            <div className="login-brand-mark">{storeGlyph}</div>
            <span>Wahidiyah Store</span>
          </div>

          <div className="login-visual-content">
            <span className="login-kicker">KEAMANAN AKUN</span>
            <h1>
              Lindungi akun.
              <br />
              Perbarui akses.
            </h1>
            <p>
              Buat kata sandi baru untuk menjaga keamanan
              akun dan aktivitas toko Anda.
            </p>

            <div className="login-benefits">
              <div className="login-benefit">
                <span>{checkGlyph}</span>
                <p>Kata sandi baru yang aman</p>
              </div>
              <div className="login-benefit">
                <span>{checkGlyph}</span>
                <p>Akses akun tetap terlindungi</p>
              </div>
            </div>
          </div>

          <div className="login-visual-footer">
            Sistem Manajemen Penjualan
          </div>
        </section>

        <section className="login-main">
          <div className="login-mobile-brand">
            <div className="login-brand-mark">{storeGlyph}</div>
            <span>Wahidiyah Store</span>
          </div>

          <div className="login-form-content">
            <div className="login-heading">
              <span className="login-kicker">PEMULIHAN AKUN</span>
              <h2>Buat Kata Sandi Baru</h2>
              <p>
                Masukkan kata sandi baru untuk akun Anda.
              </p>
            </div>

            {message && (
              <div
                className={success ? 'alert alert-success' : 'alert alert-error'}
                role="status"
              >
                {message}
              </div>
            )}

            <form onSubmit={submit} className="login-form">
              <div className="login-input-group">
                <label htmlFor="new-password">Kata Sandi Baru</label>
                <div className="login-password-field">
                  <input
                    id="new-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={8}
                    autoComplete="new-password"
                    placeholder="Minimal 8 karakter"
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(value => !value)}
                  >
                    {showPassword ? 'Sembunyikan' : 'Lihat'}
                  </button>
                </div>
              </div>

              <div className="login-input-group">
                <label htmlFor="confirm-password">
                  Konfirmasi Kata Sandi
                </label>
                <input
                  id="confirm-password"
                  type="password"
                  required
                  autoComplete="new-password"
                  placeholder="Ulangi kata sandi baru"
                  value={confirmPassword}
                  onChange={e => setConfirmPassword(e.target.value)}
                />
              </div>

              <button
                type="submit"
                disabled={loading || success}
                className="login-submit"
              >
                <span>
                  {loading ? 'Menyimpan...' : 'Simpan Kata Sandi'}
                </span>
                <span>{lockGlyph}</span>
              </button>
            </form>

            <div className="login-security">
              <span>{lockGlyph}</span>
              <p>Kata sandi Anda tidak dapat dilihat oleh pengguna lain.</p>
            </div>
          </div>

          <footer className="login-copyright">
            © {new Date().getFullYear()} Wahidiyah Store
          </footer>
        </section>
      </div>
    </main>
  );
}
