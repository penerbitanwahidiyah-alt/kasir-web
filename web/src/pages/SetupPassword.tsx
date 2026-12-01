
import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';

export default function SetupPassword() {
  const navigate = useNavigate();

  const [ready, setReady] = useState(false);
  const [hasSession, setHasSession] = useState(false);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    let active = true;

    const checkSession = async () => {
      const { data, error } = await supabase.auth.getSession();
      if (!active) return;
      setHasSession(!error && !!data.session);
      setReady(true);
    };

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      setHasSession(!!session);
      setReady(true);
    });

    checkSession();

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (password.length < 8) {
      setError('Kata sandi minimal 8 karakter.');
      return;
    }

    if (password !== confirmPassword) {
      setError('Konfirmasi kata sandi tidak sama.');
      return;
    }

    setSaving(true);

    const { error } = await supabase.auth.updateUser({ password });

    setSaving(false);

    if (error) {
      setError(error.message);
      return;
    }

    setSuccess('Kata sandi berhasil dibuat. Mengarahkan ke dashboard...');

    setTimeout(() => {
      navigate('/dashboard', { replace: true });
    }, 1500);
  }

  if (!ready) {
    return (
      <div className="setup-page">
        <div className="setup-loading">Memeriksa undangan...</div>
      </div>
    );
  }

  return (
    <main className="setup-page">
      <section className="setup-shell">
        <aside className="setup-visual">
          <div>
            <div className="setup-brand">
              <div className="setup-brand-mark">K</div>
              <span>Kasirweb</span>
            </div>

            <div className="setup-visual-content">
              <span className="setup-eyebrow">SELAMAT DATANG</span>
              <h1>Satu langkah lagi untuk mulai bekerja.</h1>
              <p>
                Buat kata sandi akun Anda agar dapat menggunakan
                sistem kasir dengan aman dan nyaman.
              </p>
            </div>
          </div>

          <div className="setup-visual-footer">
            Sistem Manajemen Kasir · Kasirweb
          </div>
        </aside>

        <section className="setup-main">
          <div className="setup-form">
            <div className="setup-icon">✦</div>

            <div className="setup-heading">
              <span className="setup-eyebrow">AKTIVASI AKUN</span>
              <h2>Buat Kata Sandi</h2>
              <p>
                Buat kata sandi baru untuk mengaktifkan akun Kasirweb Anda.
              </p>
            </div>

            {!hasSession ? (
              <div className="alert alert-error">
                Tautan undangan tidak valid atau sudah kedaluwarsa.
                Silakan minta Superadmin mengirim undangan kembali.
              </div>
            ) : (
              <form className="setup-form-fields" onSubmit={handleSubmit}>
                <div className="setup-field">
                  <label htmlFor="new-password">Kata sandi baru</label>
                  <div className="setup-password-wrap">
                    <input
                      id="new-password"
                      type={showPassword ? 'text' : 'password'}
                      placeholder="Masukkan kata sandi"
                      autoComplete="new-password"
                      minLength={8}
                      required
                      value={password}
                      onChange={e => setPassword(e.target.value)}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(v => !v)}
                    >
                      {showPassword ? 'Sembunyikan' : 'Tampilkan'}
                    </button>
                  </div>
                  <p className="setup-hint">
                    Minimal 8 karakter.
                  </p>
                </div>

                <div className="setup-field">
                  <label htmlFor="confirm-password">Ulangi kata sandi</label>
                  <div className="setup-password-wrap">
                    <input
                      id="confirm-password"
                      type={showConfirm ? 'text' : 'password'}
                      placeholder="Masukkan ulang kata sandi"
                      autoComplete="new-password"
                      minLength={8}
                      required
                      value={confirmPassword}
                      onChange={e => setConfirmPassword(e.target.value)}
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirm(v => !v)}
                    >
                      {showConfirm ? 'Sembunyikan' : 'Tampilkan'}
                    </button>
                  </div>
                </div>

                {error && (
                  <div className="alert alert-error">{error}</div>
                )}

                {success && (
                  <div className="alert alert-success">{success}</div>
                )}

                <button
                  type="submit"
                  className="setup-submit"
                  disabled={saving}
                >
                  {saving ? 'Menyimpan...' : 'Simpan Kata Sandi'}
                  {!saving && <span>→</span>}
                </button>

                <p className="setup-security">
                  <span>●</span> Kata sandi Anda disimpan secara aman.
                </p>
              </form>
            )}
          </div>

          <div className="setup-copyright">
            © {new Date().getFullYear()} Kasirweb
          </div>
        </section>
      </section>
    </main>
  );
}
