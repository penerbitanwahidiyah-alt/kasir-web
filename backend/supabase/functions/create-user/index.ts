
// Edge Function: create-user
// Mengundang anggota melalui email. Hanya Superadmin yang boleh mengundang.

import { createClient } from 'npm:@supabase/supabase-js@2';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, 'Content-Type': 'application/json' },
  });

const ROLES = ['super_admin', 'admin', 'cashier'] as const;
type Role = (typeof ROLES)[number];
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function handle(req: Request): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json(405, { error: 'Metode tidak didukung' });

  const url = Deno.env.get('SUPABASE_URL');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const appUrl = Deno.env.get('APP_URL');

  if (!url || !serviceKey || !appUrl) {
    return json(500, { error: 'Konfigurasi server belum lengkap. Periksa APP_URL.' });
  }

  const token = (req.headers.get('Authorization') ?? '')
    .replace(/^Bearer\s+/i, '')
    .trim();

  if (!token) return json(401, { error: 'Belum login' });

  const admin = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // Verifikasi identitas pemanggil.
  const { data: auth, error: authError } = await admin.auth.getUser(token);

  if (authError || !auth.user) {
    return json(401, { error: 'Sesi tidak valid, silakan login ulang' });
  }

  // Hanya Superadmin yang boleh mengundang anggota.
  const { data: caller, error: callerError } = await admin
    .from('profiles')
    .select('role')
    .eq('id', auth.user.id)
    .maybeSingle();

  if (callerError) {
    console.error('profiles lookup failed', callerError);
    return json(500, { error: 'Gagal memeriksa hak akses' });
  }

  if (caller?.role !== 'super_admin') {
    return json(403, { error: 'Hanya Superadmin yang boleh menambah akun' });
  }

  // Validasi permintaan.
  let body: Record<string, unknown>;

  try {
    const parsed = await req.json();
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
      throw new Error('bukan objek');
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return json(400, { error: 'Isi permintaan bukan JSON yang valid' });
  }

  const email = String(body.email ?? '').trim().toLowerCase();
  const role = String(body.role ?? '') as Role;
  const orgInput = body.organization_id ? String(body.organization_id) : null;

  if (!EMAIL.test(email) || email.length > 254) {
    return json(400, { error: 'Format email tidak valid' });
  }

  if (!ROLES.includes(role)) {
    return json(400, { error: 'Role tidak valid' });
  }

  let organizationId: string | null = null;

  if (role !== 'super_admin') {
    if (!orgInput || !UUID.test(orgInput)) {
      return json(400, { error: 'Organisasi wajib dipilih untuk role ini' });
    }

    const { data: org, error: orgError } = await admin
      .from('organizations')
      .select('id')
      .eq('id', orgInput)
      .maybeSingle();

    if (orgError) {
      console.error('organizations lookup failed', orgError);
      return json(500, { error: 'Gagal memeriksa organisasi' });
    }

    if (!org) return json(400, { error: 'Organisasi tidak ditemukan' });

    organizationId = org.id;
  }

  // Siapkan alamat halaman untuk membuat kata sandi.
  let setupUrl: string;

  try {
    setupUrl = new URL('/setup-password', appUrl).toString();
  } catch {
    return json(500, { error: 'APP_URL tidak valid' });
  }

  // Kirim undangan melalui Supabase Auth.
  const { data: invited, error: inviteError } =
    await admin.auth.admin.inviteUserByEmail(email, {
      redirectTo: setupUrl,
    });

  if (inviteError || !invited.user) {
    const exists =
      inviteError?.code === 'email_exists' ||
      /already|registered|exists/i.test(inviteError?.message ?? '');

    if (exists) return json(409, { error: 'Email sudah terdaftar' });

    console.error('inviteUserByEmail failed', inviteError);
    return json(400, { error: inviteError?.message ?? 'Gagal mengirim undangan' });
  }

  // Simpan profil anggota.
  const { error: profileError } = await admin.from('profiles').insert({
    id: invited.user.id,
    email,
    role,
    organization_id: organizationId,
  });

  // Batalkan akun jika profil gagal disimpan.
  if (profileError) {
    try {
      const { error: rollbackError } =
        await admin.auth.admin.deleteUser(invited.user.id);

      if (rollbackError) {
        console.error('rollback deleteUser failed', rollbackError);
      }
    } catch (e) {
      console.error('rollback deleteUser threw', e);
    }

    if (profileError.code === '23505') {
      return json(409, { error: 'Email sudah dipakai profil lain' });
    }

    console.error('profile insert failed', profileError);
    return json(500, { error: 'Gagal menyimpan profil anggota' });
  }

  return json(201, {
    id: invited.user.id,
    email,
    role,
    organization_id: organizationId,
    message: 'Undangan berhasil dikirim',
  });
}

Deno.serve(async (req: Request) => {
  try {
    return await handle(req);
  } catch (e) {
    console.error('create-user unexpected error', e);
    return json(500, { error: 'Terjadi kesalahan di server' });
  }
});
