
import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/lib/supabase';
import { arrowGlyph, checkGlyph, lockGlyph } from '../lib/icons';

export default function Login() {
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const [resetLoading, setResetLoading] = useState(false);
const [resetMessage, setResetMessage] = useState<string | null>(null);

const handleForgotPassword = async () => {
  if (!email.trim()) {
    setError('Masukkan alamat email terlebih dahulu.');
    return;
  }

  setResetLoading(true);
  setError(null);
  setResetMessage(null);

  const { error } = await supabase.auth.resetPasswordForEmail(
    email.trim(),
    {
      redirectTo: `${window.location.origin}/reset-password`,
    }
  );

  setResetLoading(false);

  if (error) {
    setError(error.message);
    return;
  }

  setResetMessage('Jika email terdaftar, tautan pemulihan akan dikirim ke email tersebut.');
};

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    setLoading(false);

    if (error) {
      setError(error.message);
      return;
    }

    if (data.session) {
      navigate('/dashboard');
    }
  };

  return (
    <main className="login-page">
      <div className="login-shell fade-in">
        <section className="login-visual">
          <div className="login-brand">
            <div className="login-brand-mark">
              <img src="/logo-wahidiyah-store.png" alt="Logo Wahidiyah Store" />
            </div>
            <span>Wahidiyah Store</span>
          </div>

          <div className="login-visual-content">
            <span className="login-kicker">SISTEM KASIR DIGITAL</span>

            <h1>
              Kelola toko.
              <br />
              Lebih mudah.
            </h1>

            <p>
              Solusi sederhana untuk membantu mengelola
              penjualan, produk, dan persediaan toko
              dalam satu sistem.
            </p>

            <div className="login-benefits">
              <div className="login-benefit">
                <span>{checkGlyph}</span>
                <p>Pengelolaan penjualan lebih praktis</p>
              </div>
              <div className="login-benefit">
                <span>{checkGlyph}</span>
                <p>Pemantauan stok barang lebih mudah</p>
              </div>
              <div className="login-benefit">
                <span>{checkGlyph}</span>
                <p>Data tersusun berdasarkan organisasi</p>
              </div>
            </div>
          </div>

          <div className="login-visual-footer">
            Sistem Manajemen Penjualan
          </div>
        </section>

        <section className="login-main">
          <div className="login-mobile-brand">
            <div className="login-brand-mark">
              <img src="/logo-wahidiyah-store.png" alt="Logo Wahidiyah Store" />
            </div>
            <span>Wahidiyah Store</span>
          </div>

          <div className="login-form-content">
            <div className="login-heading">
              <span className="login-kicker">SELAMAT DATANG</span>
              <h2>Masuk ke akun Anda</h2>
              <p>
                Silakan masukkan email dan kata sandi
                untuk melanjutkan.
              </p>
            </div>

            {error && (
              <div className="alert alert-error" role="alert">
                {error}
              </div>
            )}

            <form onSubmit={submit} className="login-form">
              <div className="login-input-group">
                <label htmlFor="login-email">Alamat Email</label>
                <input
                  id="login-email"
                  type="email"
                  required
                  autoComplete="email"
                  placeholder="nama@email.com"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                />
              </div>

              <div className="login-input-group">
                <label htmlFor="login-password">Kata Sandi</label>

                <div className="login-password-field">
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    placeholder="Masukkan kata sandi"
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                  />

                  <button
                    type="button"
                    onClick={() => setShowPassword(value => !value)}
                    aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                  >
                    {showPassword ? 'Sembunyikan' : 'Lihat'}
                  </button>
                </div>
                
              </div>
              <div style={{ textAlign: 'right', marginTop: '-8px' }}>
  <button
    type="button"
    onClick={handleForgotPassword}
    disabled={resetLoading}
    style={{
      border: 'none',
      background: 'none',
      color: '#166534',
      cursor: 'pointer',
      fontWeight: 600,
      fontSize: '13px',
    }}
  >
    {resetLoading ? 'Mengirim...' : 'Lupa Kata Sandi?'}
  </button>
</div>

{resetMessage && (
  <div className="alert alert-success" role="status">
    {resetMessage}
  </div>
)}
              <button
                type="submit"
                disabled={loading}
                className="login-submit"
              >
                <span>
                  {loading ? 'Memverifikasi...' : 'Masuk ke Dashboard'}
                </span>
                <span className="login-submit-arrow">{arrowGlyph}</span>
              </button>
            </form>

            <div className="login-security">
              <span>{lockGlyph}</span>
              <p>Akses hanya untuk pengguna yang terdaftar.</p>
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
