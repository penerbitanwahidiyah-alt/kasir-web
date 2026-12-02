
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

const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

async function handle(req: Request): Promise<Response> {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: cors });
  }

  if (req.method !== 'POST') {
    return json(405, { error: 'Metode tidak didukung' });
  }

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
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });

  // Verifikasi akun pemanggil.
  const { data: auth, error: authError } =
    await admin.auth.getUser(token);

  if (authError || !auth.user) {
    return json(401, {
      error: 'Sesi tidak valid, silakan login ulang',
    });
  }

  const { data: caller, error: callerError } = await admin
    .from('profiles')
    .select('id, role, organization_id')
    .eq('id', auth.user.id)
    .maybeSingle();

  if (callerError) {
    console.error('Caller lookup failed:', callerError);
    return json(500, { error: 'Gagal memeriksa hak akses' });
  }

  if (!caller || !['super_admin', 'admin'].includes(caller.role)) {
    return json(403, { error: 'Tidak memiliki izin menghapus pengguna' });
  }

  // Validasi permintaan.
  let body: Record<string, unknown>;

  try {
    const parsed = await req.json();

    if (
      typeof parsed !== 'object' ||
      parsed === null ||
      Array.isArray(parsed)
    ) {
      throw new Error('Format JSON tidak valid');
    }

    body = parsed as Record<string, unknown>;
  } catch {
    return json(400, { error: 'Permintaan JSON tidak valid' });
  }

  const targetId = String(body.user_id ?? '').trim();

  if (!UUID.test(targetId)) {
    return json(400, { error: 'ID pengguna tidak valid' });
  }

  if (targetId === caller.id) {
    return json(400, { error: 'Tidak bisa menghapus akun sendiri' });
  }

  const { data: target, error: targetError } = await admin
    .from('profiles')
    .select('id, role, organization_id')
    .eq('id', targetId)
    .maybeSingle();

  if (targetError) {
    console.error('Target lookup failed:', targetError);
    return json(500, { error: 'Gagal memeriksa pengguna tujuan' });
  }

  if (!target) {
    return json(404, { error: 'Pengguna tidak ditemukan' });
  }

  // Admin hanya boleh menghapus pengguna non-superadmin
  // dalam organisasinya sendiri.
  if (caller.role === 'admin') {
    if (
      target.role === 'super_admin' ||
      !caller.organization_id ||
      target.organization_id !== caller.organization_id
    ) {
      return json(403, {
        error: 'Admin hanya boleh menghapus pengguna di organisasinya sendiri',
      });
    }
  }

  // Lindungi Super Admin terakhir.
  if (target.role === 'super_admin') {
    const { count, error: countError } = await admin
      .from('profiles')
      .select('id', { count: 'exact', head: true })
      .eq('role', 'super_admin');

    if (countError) {
      console.error('Super Admin count failed:', countError);
      return json(500, {
        error: 'Gagal memeriksa jumlah Super Admin',
      });
    }

    if ((count ?? 0) <= 1) {
      return json(409, {
        error: 'Super Admin terakhir tidak boleh dihapus',
      });
    }
  }

  // Hapus akun Auth. profiles otomatis terhapus melalui ON DELETE CASCADE.
  const { error: deleteError } =
    await admin.auth.admin.deleteUser(target.id);

  if (deleteError) {
    console.error('Auth deletion failed:', deleteError);
    return json(500, {
      error: 'Gagal menghapus akun pengguna',
    });
  }

  return json(200, {
    id: target.id,
    message: 'Pengguna berhasil dihapus',
  });
}

Deno.serve(async (req: Request) => {
  try {
    return await handle(req);
  } catch (error) {
    console.error('delete-user unexpected error:', error);
    return json(500, {
      error: 'Terjadi kesalahan di server',
    });
  }
});
