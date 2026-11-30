import { addToCart, changeQty, setQty, removeLine, totalOf, countOf, toRpcItems, parseAmount, quickAmounts, type Product } from './cart';

const p = (id: string, price: number, stock: number): Product =>
  ({ id, name: 'P' + id, sku: null, price, stock, organization_id: 'o' });

test('tambah produk baru dan menambah qty', () => {
  let c = addToCart([], p('1', 5000, 3));
  c = addToCart(c, p('1', 5000, 3));
  expect(c).toHaveLength(1);
  expect(c[0].qty).toBe(2);
});

test('tidak melebihi stok dan stok 0 ditolak', () => {
  let c = addToCart([], p('1', 5000, 2));
  for (let i = 0; i < 5; i++) c = addToCart(c, p('1', 5000, 2));
  expect(c[0].qty).toBe(2);
  expect(addToCart([], p('2', 1000, 0))).toEqual([]);
});

test('setQty / changeQty dibatasi dan qty <= 0 menghapus', () => {
  let c = addToCart([], p('1', 5000, 4));
  expect(setQty(c, '1', 99)[0].qty).toBe(4);
  expect(setQty(c, '1', 2.9)[0].qty).toBe(2);
  expect(changeQty(c, '1', -1)).toEqual([]);
  expect(changeQty(c, 'x', 1)).toBe(c);
  expect(removeLine(c, '1')).toEqual([]);
});

test('total, jumlah, dan payload RPC tanpa harga', () => {
  let c = addToCart([], p('1', 5000, 5));
  c = addToCart(c, p('1', 5000, 5));
  c = addToCart(c, p('2', 2500, 5));
  expect(totalOf(c)).toBe(12500);
  expect(countOf(c)).toBe(3);
  expect(toRpcItems(c)).toEqual([{ product_id: '1', quantity: 2 }, { product_id: '2', quantity: 1 }]);
  expect(JSON.stringify(toRpcItems(c))).not.toMatch(/price/);
});

test('parseAmount', () => {
  expect(parseAmount('Rp 50.000')).toBe(50000);
  expect(parseAmount('')).toBe(0);
  expect(parseAmount('abc')).toBe(0);
});

test('quickAmounts: uang pas dulu, tanpa duplikat, maks 4', () => {
  expect(quickAmounts(0)).toEqual([]);
  expect(quickAmounts(12500)).toEqual([12500, 20000, 50000, 100000]);
  expect(quickAmounts(50000)).toEqual([50000, 100000]);
  expect(quickAmounts(7000).length).toBeLessThanOrEqual(4);
});
