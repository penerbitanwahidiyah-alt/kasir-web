export type Product = {
  id: string;
  name: string;
  sku: string | null;
  price: number;
  stock: number;
  organization_id: string;
};

export type CartLine = { productId: string; name: string; price: number; qty: number; stock: number };
export type Cart = CartLine[];

/** Tambah 1 buah; tidak melebihi stok, dan produk stok 0 tidak bisa masuk. */
export function addToCart(cart: Cart, p: Product): Cart {
  if (p.stock <= 0) return cart;
  const existing = cart.find(l => l.productId === p.id);
  if (!existing) return [...cart, { productId: p.id, name: p.name, price: p.price, qty: 1, stock: p.stock }];
  return cart.map(l => (l.productId === p.id ? { ...l, qty: Math.min(l.qty + 1, l.stock) } : l));
}

/** Ubah jumlah dengan batas 1..stok. Jumlah <= 0 menghapus baris. */
export function setQty(cart: Cart, productId: string, qty: number): Cart {
  if (qty <= 0) return removeLine(cart, productId);
  return cart.map(l => (l.productId === productId ? { ...l, qty: Math.min(Math.floor(qty), l.stock) } : l));
}

export function changeQty(cart: Cart, productId: string, delta: number): Cart {
  const line = cart.find(l => l.productId === productId);
  return line ? setQty(cart, productId, line.qty + delta) : cart;
}

export function removeLine(cart: Cart, productId: string): Cart {
  return cart.filter(l => l.productId !== productId);
}

export const totalOf = (cart: Cart): number => cart.reduce((sum, l) => sum + l.price * l.qty, 0);
export const countOf = (cart: Cart): number => cart.reduce((sum, l) => sum + l.qty, 0);

/** Hanya produk dan jumlah. Harga SENGAJA tidak dikirim: server mengambilnya dari database. */
export const toRpcItems = (cart: Cart) => cart.map(l => ({ product_id: l.productId, quantity: l.qty }));

/** "Rp 50.000" / "50000" -> 50000; teks tanpa angka -> 0 */
export function parseAmount(text: string): number {
  const digits = text.replace(/\D/g, '');
  return digits === '' ? 0 : Number(digits);
}

/** Uang pas + pembulatan ke atas ke kelipatan 10rb/50rb/100rb, tanpa duplikat (maks. 4 pilihan). */
export function quickAmounts(total: number): number[] {
  if (total <= 0) return [];
  const out = [total];
  for (const d of [10000, 50000, 100000]) {
    const v = Math.ceil(total / d) * d;
    if (v > total && !out.includes(v)) out.push(v);
  }
  return out.slice(0, 4);
}
