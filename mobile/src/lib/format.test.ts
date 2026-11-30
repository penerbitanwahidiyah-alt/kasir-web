import { number, rupiah, tanggal } from './format';

test('number memberi pemisah ribuan titik', () => {
  expect(number(0)).toBe('0');
  expect(number(999)).toBe('999');
  expect(number(15000)).toBe('15.000');
  expect(number(1234567)).toBe('1.234.567');
  expect(number(-2500)).toBe('-2.500');
});

test('rupiah', () => {
  expect(rupiah(15000)).toBe('Rp 15.000');
  expect(rupiah(-500)).toBe('-Rp 500');
  expect(rupiah(0)).toBe('Rp 0');
});

test('tanggal memformat dan menolak input rusak', () => {
  const d = new Date(2026, 10, 27, 14, 5);
  expect(tanggal(d.toISOString())).toBe('27 Nov 2026 14:05');
  expect(tanggal('bukan tanggal')).toBe('-');
});
