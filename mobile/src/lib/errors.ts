/**
 * Galat dari server database selalu membawa kode (mis. "P0001" untuk RAISE EXCEPTION).
 * Galat tanpa kode berarti permintaan tidak sampai / jawabannya tidak pernah kembali
 * (sinyal putus, timeout): hasil di server TIDAK diketahui.
 */
export function isNetworkError(e: { code?: string | null; message?: string } | null | undefined): boolean {
  if (!e) return false;
  if (e.code) return false;
  return true;
}

export class UnknownOutcomeError extends Error {
  constructor() {
    super('Koneksi terputus saat memproses. Transaksi MUNGKIN sudah tersimpan. Buka tab Riwayat dan cek dulu sebelum mencoba lagi, supaya tidak tercatat dua kali.');
    this.name = 'UnknownOutcomeError';
  }
}
