// Edge Function: create-user
//
// Membuat akun login (Supabase Auth) + baris public.profiles. Hanya super admin yang
// boleh memanggilnya. Dibutuhkan karena membuat user Auth memerlukan service-role key,
// yang TIDAK BOLEH ada di browser.
//
// Deploy (tanpa CLI): Dashboard -> Edge Functions -> Deploy a new function -> Via Editor,
// beri nama persis "create-user", paste isi file ini, lalu Deploy. Biarkan "Verify JWT" aktif.
// SUPABASE_URL, SUPABASE_ANON_KEY, dan SUPABASE_SERVICE_ROLE_KEY disuntikkan otomatis.
//
// Permintaan:  POST { email, password, role, organization_id }
//   role: 'super_admin' | 'admin' | 'cashier'
//   organization_id: wajib untuk 'admin' dan 'cashier', diabaikan untuk 'super_admin'.

import { createClient } from 'npm:@supabase/supabase-js@2';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

const ROLES = ['super_admin', 'admin', 'cashier'] as const;
type Role = (typeof ROLES)[number];
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function handle(req: Request): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json(405, { error: 'Metode tidak didukung' });

  const url = Deno.env.get('SUPABASE_URL');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !serviceKey) return json(500, { error: 'Konfigurasi server belum lengkap' });

  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '').trim();
  if (!token) return json(401, { error: 'Belum login' });

  const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });

  // 1. Siapa pemanggilnya? Diverifikasi ke server Auth, bukan dipercaya dari isi permintaan.
  const { data: auth, error: authError } = await admin.auth.getUser(token);
  if (authError || !auth.user) return json(401, { error: 'Sesi tidak valid, silakan login ulang' });

  // 2. Harus super admin (dibaca dari database, bukan dari klaim di token).
  const { data: caller, error: callerError } = await admin
    .from('profiles').select('role').eq('id', auth.user.id).maybeSingle();
  if (callerError) {
    console.error('profiles lookup failed', callerError);
    return json(500, { error: 'Gagal memeriksa hak akses' });
  }
  if (caller?.role !== 'super_admin') return json(403, { error: 'Hanya super admin yang boleh menambah akun' });

  // 3. Validasi isi permintaan.
  let body: Record<string, unknown>;
  try {
    const parsed = await req.json();
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) throw new Error('bukan objek');
    body = parsed as Record<string, unknown>;
  } catch {
    return json(400, { error: 'Isi permintaan bukan JSON yang valid' });
  }

  const email = String(body.email ?? '').trim().toLowerCase();
  const password = String(body.password ?? '');
  const role = String(body.role ?? '') as Role;
  const orgInput = body.organization_id ? String(body.organization_id) : null;

  if (!EMAIL.test(email) || email.length > 254) return json(400, { error: 'Format email tidak valid' });
  if (password.length < 8) return json(400, { error: 'Kata sandi minimal 8 karakter' });
  if (password.length > 72) return json(400, { error: 'Kata sandi maksimal 72 karakter' });
  if (!ROLES.includes(role)) return json(400, { error: 'Role tidak valid' });

  let organizationId: string | null = null;
  if (role !== 'super_admin') {
    if (!orgInput || !UUID.test(orgInput)) return json(400, { error: 'Organisasi wajib dipilih untuk role ini' });
    const { data: org, error: orgError } = await admin.from('organizations').select('id').eq('id', orgInput).maybeSingle();
    if (orgError) {
      console.error('organizations lookup failed', orgError);
      return json(500, { error: 'Gagal memeriksa organisasi' });
    }
    if (!org) return json(400, { error: 'Organisasi tidak ditemukan' });
    organizationId = org.id;
  }

  // 4. Buat user Auth (email langsung terkonfirmasi, tidak perlu verifikasi email).
  const { data: created, error: createError } = await admin.auth.admin.createUser({
    email, password, email_confirm: true,
  });
  if (createError || !created.user) {
    const exists = createError?.code === 'email_exists' || /already|registered|exists/i.test(createError?.message ?? '');
    if (exists) return json(409, { error: 'Email sudah terdaftar' });
    console.error('createUser failed', createError);
    return json(400, { error: createError?.message ?? 'Gagal membuat akun' });
  }

  // 5. Buat profil. Jika gagal, batalkan user Auth supaya tidak ada akun yatim tanpa profil.
  const { error: profileError } = await admin.from('profiles').insert({
    id: created.user.id, email, role, organization_id: organizationId,
  });
  if (profileError) {
    try {
      const { error: rollbackError } = await admin.auth.admin.deleteUser(created.user.id);
      if (rollbackError) console.error('rollback deleteUser failed', created.user.id, rollbackError);
    } catch (e) {
      console.error('rollback deleteUser threw', created.user.id, e);
    }
    if (profileError.code === '23505') return json(409, { error: 'Email sudah dipakai profil lain' });
    console.error('profile insert failed', profileError);
    return json(500, { error: 'Gagal menyimpan profil, akun dibatalkan' });
  }

  return json(201, { id: created.user.id, email, role, organization_id: organizationId });
}

// Error tak terduga tetap dijawab JSON + header CORS, supaya browser menampilkan pesan, bukan "CORS error".
Deno.serve(async (req: Request) => {
  try {
    return await handle(req);
  } catch (e) {
    console.error('create-user unexpected error', e);
    return json(500, { error: 'Terjadi kesalahan di server' });
  }
});
