import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from './supabase';

export type Role = 'super_admin' | 'admin' | 'cashier';
export type Profile = { id: string; email: string; role: Role; organization_id: string | null; organization_name: string | null };

type AuthState = {
  loading: boolean;
  session: Session | null;
  profile: Profile | null;
  profileError: string | null;
  signIn: (email: string, password: string) => Promise<string | null>;
  signOut: () => Promise<void>;
  reloadProfile: () => Promise<void>;
};

const Ctx = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);

  const loadProfile = useCallback(async (s: Session | null) => {
    if (!s) { setProfile(null); setProfileError(null); return; }
    const { data, error } = await supabase
      .from('profiles')
      .select('id, email, role, organization_id, organizations(name)')
      .eq('id', s.user.id)
      .maybeSingle();
    if (error) { setProfile(null); setProfileError(error.message); return; }
    if (!data) { setProfile(null); setProfileError('Akun belum punya profil. Hubungi super admin.'); return; }
    const org = data.organizations as unknown as { name: string } | null;
    setProfileError(null);
    setProfile({ id: data.id, email: data.email, role: data.role as Role, organization_id: data.organization_id, organization_name: org?.name ?? null });
  }, []);

  useEffect(() => {
    let alive = true;
    supabase.auth.getSession().then(async ({ data }) => {
      if (!alive) return;
      setSession(data.session);
      await loadProfile(data.session);
      if (alive) setLoading(false);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, s) => {
      setSession(s);
      // Jangan memanggil Supabase langsung di dalam callback ini (bisa deadlock); tunda satu tick.
      setTimeout(() => { if (alive) void loadProfile(s); }, 0);
    });
    return () => { alive = false; sub.subscription.unsubscribe(); };
  }, [loadProfile]);

  const signIn = useCallback(async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (!error) return null;
    return /invalid login/i.test(error.message) ? 'Email atau kata sandi salah.' : error.message;
  }, []);

  const signOut = useCallback(async () => { await supabase.auth.signOut(); }, []);
  const reloadProfile = useCallback(() => loadProfile(session), [loadProfile, session]);

  const value = useMemo(
    () => ({ loading, session, profile, profileError, signIn, signOut, reloadProfile }),
    [loading, session, profile, profileError, signIn, signOut, reloadProfile],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth(): AuthState {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAuth harus dipakai di dalam AuthProvider');
  return v;
}
