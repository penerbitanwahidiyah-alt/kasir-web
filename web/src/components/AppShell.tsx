import { useEffect, useState } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import type { Session } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';
import type { AuthContext, Role } from '../lib/auth';
import { useSmoothScroll } from '../lib/useSmoothScroll';
import { menuGlyph } from '../lib/icons';
import Sidebar from './Sidebar';

type Profile = { role: Role; organization_id: string | null };
type ProfileState = 'loading' | 'ok' | 'missing' | 'error';

const blockedMessage = {
  missing: 'Akun ini belum punya profil, jadi belum bisa melihat data. Minta admin menambahkannya di tabel profiles.',
  error: 'Profil akun gagal dimuat. Periksa koneksi lalu muat ulang halaman.',
} as const;

// Satu shell untuk semua halaman terproteksi: sidebar tidak dibongkar-pasang saat pindah menu,
// dan pengecekan sesi serta profil (role) cukup dilakukan sekali di sini.
export default function AppShell() {
  const [session, setSession] = useState<Session | null>(null);
  const [checking, setChecking] = useState(true);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [profileState, setProfileState] = useState<ProfileState>('loading');
  const [menuOpen, setMenuOpen] = useState(false);
  const { pathname } = useLocation();
  useSmoothScroll();

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_e, s) => { setSession(s); setChecking(false); });
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setChecking(false); });
    return () => subscription.unsubscribe();
  }, []);

  const userId = session?.user.id;
  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    setProfileState('loading');
    supabase.from('profiles').select('role, organization_id').eq('id', userId).maybeSingle().then(({ data, error }) => {
      if (cancelled) return;
      if (error) setProfileState('error');
      else if (!data) setProfileState('missing');
      else { setProfile(data as Profile); setProfileState('ok'); }
    });
    return () => { cancelled = true; };
  }, [userId]);

  useEffect(() => setMenuOpen(false), [pathname]);

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setMenuOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [menuOpen]);

  if (checking) return <div className="boot" />;
  if (!session) return <Navigate to="/" replace />;
  if (profileState === 'loading') return <div className="boot" />;

  if (profileState !== 'ok' || !profile) {
    return (
      <div className="login-wrap">
        <div className="login-box">
          <h1 className="login-title">Akses belum tersedia</h1>
          <p className="text-muted text-sm" style={{ marginBottom: '1.25rem' }}>{blockedMessage[profileState === 'error' ? 'error' : 'missing']}</p>
          <button className="btn btn-ghost btn-block" onClick={() => supabase.auth.signOut()}>Keluar</button>
        </div>
      </div>
    );
  }

  const auth: AuthContext = {
    session,
    role: profile.role,
    organizationId: profile.organization_id,
    canManage: profile.role === 'admin' || profile.role === 'super_admin',
    isSuperAdmin: profile.role === 'super_admin',
  };

  return (
    <div className="app-shell">
      <Sidebar open={menuOpen} isSuperAdmin={auth.isSuperAdmin} role={auth.role} email={session.user.email ?? ''} />
      <div className={`sidebar-overlay${menuOpen ? ' open' : ''}`} onClick={() => setMenuOpen(false)} />
      <main className="main-content">
        <button className="icon-btn mobile-menu-btn" onClick={() => setMenuOpen(true)} aria-label="Buka menu" aria-expanded={menuOpen} aria-controls="sidebar">{menuGlyph}</button>
        <div key={pathname} className="page-enter">
          <Outlet context={auth} />
        </div>
      </main>
    </div>
  );
}
