const latin1 = (b: Uint8Array) => Array.from(b, x => String.fromCharCode(x)).join('');
import { buildReceipt, buildTestPage, receiptText, sanitize, wrap, twoCol, type ReceiptData } from './escpos';

const data: ReceiptData = {
  storeName: 'Wahidiyah Store Cabang Utama',
  id: 'abcdef12-0000-0000-0000-000000000000',
  createdAt: new Date(2026, 10, 27, 14, 5).toISOString(),
  cashier: 'kasir@toko.id',
  items: [
    { name: 'Kopi Susu Gula Aren Premium Botol Besar', qty: 2, unitPrice: 15000, total: 30000 },
    { name: 'Roti', qty: 1, unitPrice: 5000, total: 5000 },
  ],
  total: 35000, paid: 50000, change: 15000,
};

test('sanitize membuang aksen dan karakter non-ASCII', () => {
  expect(sanitize('Café Ñandú')).toBe('Cafe Nandu');
  expect(sanitize('Teh 😀')).toBe('Teh ?');
  expect(sanitize('a\nb')).toBe('a b');
});

test('wrap tidak pernah melebihi lebar, kata panjang dipotong', () => {
  for (const l of wrap('Kopi Susu Gula Aren Premium Botol Besar sekali', 16)) expect(l.length).toBeLessThanOrEqual(16);
  expect(wrap('x'.repeat(40), 32)).toEqual(['x'.repeat(32), 'x'.repeat(8)]);
  expect(wrap('', 10)).toEqual(['']);
});

test('twoCol selalu selebar width dan memotong kiri bila perlu', () => {
  expect(twoCol('TOTAL', 'Rp 1', 16)).toHaveLength(16);
  const t = twoCol('Nama panjang sekali sekali', 'Rp 100.000', 20);
  expect(t).toHaveLength(20);
  expect(t.endsWith('Rp 100.000')).toBe(true);
});

test.each([32, 48] as const)('receiptText: tiap baris <= %i karakter', w => {
  for (const l of receiptText(data, w).split('\n')) expect(l.length).toBeLessThanOrEqual(w);
});

test('receiptText memuat total, bayar, kembali', () => {
  const t = receiptText(data, 32);
  expect(t).toMatch(/TOTAL\s+Rp 35\.000/);
  expect(t).toMatch(/BAYAR\s+Rp 50\.000/);
  expect(t).toMatch(/KEMBALI\s+Rp 15\.000/);
  expect(t).toContain('ABCDEF12');
});

test('buildReceipt: diawali ESC @, diakhiri feed, hanya byte valid', () => {
  const b = buildReceipt(data, 32);
  expect(Array.from(b.slice(0, 2))).toEqual([0x1b, 0x40]);
  expect(Array.from(b.slice(-3))).toEqual([0x1b, 0x64, 4]);
  expect(b.every(x => x <= 0xff)).toBe(true);
});

test('buildReceipt: teks cetak (di luar perintah) tetap ASCII dan memuat total', () => {
  const b = buildReceipt(data, 32);
  const s = latin1(b);
  expect(s).toContain('Rp 35.000');
  expect(s).toContain('Terima kasih');
});

test('buildTestPage valid', () => {
  const b = buildTestPage(48);
  expect(Array.from(b.slice(0, 2))).toEqual([0x1b, 0x40]);
  expect(latin1(b)).toContain('TES PRINTER');
});
