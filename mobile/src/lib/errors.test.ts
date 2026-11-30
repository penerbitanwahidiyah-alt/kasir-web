import { isNetworkError, UnknownOutcomeError } from './errors';

test('galat server (ada kode) bukan galat jaringan', () => {
  expect(isNetworkError({ code: 'P0001', message: 'Pembayaran kurang dari total' })).toBe(false);
  expect(isNetworkError({ code: '42501', message: 'permission denied' })).toBe(false);
});

test('galat tanpa kode dianggap hasil tidak diketahui', () => {
  expect(isNetworkError({ code: '', message: 'TypeError: Network request failed' })).toBe(true);
  expect(isNetworkError({ message: 'Failed to fetch' })).toBe(true);
  expect(isNetworkError(null)).toBe(false);
});

test('pesan menyuruh cek Riwayat', () => {
  expect(new UnknownOutcomeError().message).toMatch(/Riwayat/);
});
