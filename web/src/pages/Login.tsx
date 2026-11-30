import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/lib/supabase';

export default function Login() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault(); setLoading(true); setError(null);
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    setLoading(false);
    if (error) setError(error.message);
    else if (data.session) navigate('/dashboard');
  };

  return (
    <div className="login-wrap">
      <div className="login-box fade-in">
        <div className="login-logo">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d="M3 9l2-5h14l2 5" /><path d="M3 9a3 3 0 006 0 3 3 0 006 0 3 3 0 006 0" /><path d="M5 12v7a2 2 0 002 2h10a2 2 0 002-2v-7" />
          </svg>
          Wahidiyah Store
        </div>
        <h1 style={{ fontSize: '1.4rem', fontWeight: 700, marginBottom: '0.3rem' }}>Masuk ke Kasir</h1>
        <p className="text-muted text-sm" style={{ marginBottom: '1.5rem' }}>Gunakan akun staf Anda.</p>

        {error && <div className="alert alert-error" role="alert">{error}</div>}

        <form onSubmit={submit}>
          <div className="form-group">
            <label htmlFor="email">Email</label>
            <input id="email" type="email" required autoComplete="email" placeholder="nama@wahidiyahstore.id" className="input" value={email} onChange={e => setEmail(e.target.value)} />
          </div>
          <div className="form-group">
            <label htmlFor="password">Kata Sandi</label>
            <div className="flex gap-2">
              <input id="password" type={showPw ? 'text' : 'password'} required autoComplete="current-password" className="input" value={password} onChange={e => setPassword(e.target.value)} />
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setShowPw(p => !p)}>{showPw ? 'Sembunyi' : 'Lihat'}</button>
            </div>
          </div>
          <button type="submit" disabled={loading} className="btn btn-primary btn-block">{loading ? 'Memverifikasi…' : 'Masuk'}</button>
        </form>
      </div>
    </div>
  );
}
