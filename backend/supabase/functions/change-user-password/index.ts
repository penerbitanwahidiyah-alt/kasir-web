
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

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function handle(req: Request): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json(405, { error: 'Metode tidak didukung' });

  const url = Deno.env.get('SUPABASE_URL');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

  if (!url || !serviceKey) {
    return json(500, { error: 'Konfigurasi server belum lengkap' });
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

  // Periksa role langsung dari database.
  const { data: caller, error: callerError } = await admin
    .from('profiles')
    .select('role')
    .eq('id', auth.user.id)
    .maybeSingle();

  if (callerError) {
    console.error('Caller lookup failed', callerError);
    return json(500, { error: 'Gagal memeriksa hak akses' });
  }

  if (caller?.role !== 'super_admin') {
    return json(403, { error: 'Hanya Super Admin yang boleh mengganti kata sandi' });
  }

  // Baca permintaan.
  let body: Record<string, unknown>;

  try {
    const parsed = await req.json();

    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
      throw new Error('Format tidak valid');
    }

    body = parsed as Record<string, unknown>;
  } catch {
    return json(400, { error: 'Permintaan JSON tidak valid' });
  }

  const userId = String(body.user_id ?? '').trim();
  const password = body.password;

  if (!UUID.test(userId)) {
    return json(400, { error: 'ID pengguna tidak valid' });
  }

  if (typeof password !== 'string' || password.length < 8) {
    return json(400, { error: 'Kata sandi minimal 8 karakter' });
  }

  if (password.length > 72) {
    return json(400, { error: 'Kata sandi terlalu panjang' });
  }

  // Pastikan pengguna tujuan memiliki profil.
  const { data: target, error: targetError } = await admin
    .from('profiles')
    .select('id')
    .eq('id', userId)
    .maybeSingle();

  if (targetError) {
    console.error('Target lookup failed', targetError);
    return json(500, { error: 'Gagal memeriksa pengguna tujuan' });
  }

  if (!target) {
    return json(404, { error: 'Pengguna tidak ditemukan' });
  }

  // Ubah kata sandi melalui Supabase Admin API.
  const { error: updateError } = await admin.auth.admin.updateUserById(
    userId,
    { password }
  );

  if (updateError) {
    console.error('Password update failed', updateError);
    return json(400, { error: 'Gagal memperbarui kata sandi pengguna' });
  }

  return json(200, {
    message: 'Kata sandi berhasil diperbarui',
  });
}

Deno.serve(async (req: Request) => {
  try {
    return await handle(req);
  } catch (e) {
    console.error('change-user-password unexpected error', e);
    return json(500, { error: 'Terjadi kesalahan di server' });
  }
});
