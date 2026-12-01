import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/lib/supabase';
import { rupiah } from '../lib/format';
import Layout from '../components/Layout';
import { closeGlyph, minusGlyph, plusGlyph } from '../lib/icons';

type Product = {
  id: string;
  name: string;
  price: number;
  stock: number;
  category_id: string | null;
  organization_id: string;
  organizations: { name: string }[] | null;
};

type Category = {
  id: string;
  name: string;
};

type CartItem = {
  product_id: string;
  name: string;
  organization_name: string;
  price: number;
  qty: number;
  stock: number;
};

export default function POS() {
  const navigate = useNavigate();

  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [selectedCategory, setSelectedCategory] = useState('all');

  const [cart, setCart] = useState<CartItem[]>([]);
  const [payment, setPayment] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Mengambil produk dan kategori dari Supabase
  useEffect(() => {
    const fetchData = async () => {
      const [productResult, categoryResult] = await Promise.all([
        supabase
          .from('products')
          .select(`id,name,price,stock,category_id,organization_id,organizations(name)`)
          .order('name'),

        supabase
          .from('categories')
          .select('id, name')
          .order('name'),
      ]);

      if (productResult.error) {
        setError(productResult.error.message);
      } else {
        setProducts(productResult.data || []);
      }

      if (categoryResult.error) {
        setError(categoryResult.error.message);
      } else {
        setCategories(categoryResult.data || []);
      }
    };

    fetchData();
  }, []);

  // Filter produk berdasarkan kategori
  const filteredProducts =
    selectedCategory === 'all'
      ? products
      : products.filter(
          (product) => product.category_id === selectedCategory
        );

  // Menambahkan produk ke keranjang
  const addToCart = (product: Product) => {
    setCart((previousCart) => {
      const existingItem = previousCart.find(
        (item) => item.product_id === product.id
      );

      if (!existingItem) {
        return [
          ...previousCart,
          {
            product_id: product.id,
            name: product.name,
            organization_name: product.organizations?.[0]?.name || '-',
            price: Number(product.price),
            qty: 1,
            stock: product.stock,
          },
        ];
      }

      return previousCart.map((item) =>
        item.product_id === product.id
          ? {
              ...item,
              qty: Math.min(item.qty + 1, item.stock),
            }
          : item
      );
    });
  };

  // Menambahkan nominal ke pembayaran
  const addPayment = (amount: number) => {
    const currentPayment = Number(payment) || 0;
    setPayment(String(currentPayment + amount));
  };

  // Mengubah jumlah produk
  const updateQty = (id: string, delta: number) => {
    setCart((previousCart) =>
      previousCart.map((item) =>
        item.product_id === id
          ? {
              ...item,
              qty: Math.min(
                item.stock,
                Math.max(1, item.qty + delta)
              ),
            }
          : item
      )
    );
  };

  // Menghapus produk dari keranjang
  const removeItem = (id: string) => {
    setCart((previousCart) =>
      previousCart.filter((item) => item.product_id !== id)
    );
  };

  // Perhitungan transaksi
  const total = cart.reduce(
    (sum, item) => sum + item.price * item.qty,
    0
  );

  const paid = parseFloat(payment) || 0;
  const change = paid - total;

  // Menyimpan transaksi
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);

    if (cart.length === 0) {
      setError('Keranjang kosong');
      return;
    }

    if (paid < total) {
      setError('Pembayaran tidak cukup');
      return;
    }

    setLoading(true);

    const { error } = await supabase.rpc('create_transaction', {
      p_items: cart.map((item) => ({
        product_id: item.product_id,
        quantity: item.qty,
      })),
      p_payment_amount: paid,
    });

    setLoading(false);

    if (error) {
      setError(error.message);
      return;
    }

    navigate('/transactions');
  };

  return (
    <Layout
      title="Kasir"
      subtitle="Pilih produk untuk memulai transaksi"
    >
      {error && (
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      )}

      <div className="pos-grid">
        <section>
          <h2 className="section-title">Produk</h2>

          {/* Tombol kategori */}
          <div
            className="pos-category-filter"
            role="group"
            aria-label="Filter kategori produk"
          >
            <button
              type="button"
              className={`category-filter-btn ${
                selectedCategory === 'all' ? 'active' : ''
              }`}
              aria-pressed={selectedCategory === 'all'}
              onClick={() => setSelectedCategory('all')}
            >
              Semua
            </button>

            {categories.map((category) => (
              <button
                key={category.id}
                type="button"
                className={`category-filter-btn ${
                  selectedCategory === category.id ? 'active' : ''
                }`}
                aria-pressed={selectedCategory === category.id}
                onClick={() => setSelectedCategory(category.id)}
              >
                {category.name}
              </button>
            ))}
          </div>

          {/* Daftar produk */}
          <div className="product-grid">
            {filteredProducts.map((product) => (
              <button
                key={product.id}
                type="button"
                className="product-tile"
                disabled={product.stock <= 0}
                onClick={() => addToCart(product)}
              >
                <div className="tile-name">
                  {product.name}
                </div>

                <div className="text-muted text-sm">
                {product.organizations?.[0]?.name || '-'}
                </div>

                <div className="tile-price">
                  {rupiah(product.price)}
                </div>

                <div className="tile-stock">
                  {product.stock > 0
                    ? `Stok: ${product.stock}`
                    : 'Habis'}
                </div>
              </button>
            ))}

            {filteredProducts.length === 0 && (
              <p className="text-muted text-sm">
                Tidak ada produk pada kategori ini.
              </p>
            )}
          </div>
        </section>

        {/* Keranjang */}
        <aside id="pos-cart" className="card pos-cart">
          <h2 className="section-title">Keranjang</h2>

          {cart.length === 0 ? (
            <p className="text-muted text-sm mb-3">
              Belum ada item.
            </p>
          ) : (
            <table className="data-table mb-3">
              <thead>
                <tr>
                  <th>Produk</th>
                  <th>Qty</th>
                  <th className="num">Subtotal</th>
                  <th></th>
                </tr>
              </thead>

              <tbody>
                {cart.map((item) => (
                  <tr key={item.product_id}>
                    <td>
                    <strong>{item.name}</strong>
                    <div className="text-muted text-sm">
                      {item.organization_name}
                    </div>
                    </td>

                    <td>
                      <span className="qty">
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() =>
                            updateQty(item.product_id, -1)
                          }
                          aria-label={`Kurangi ${item.name}`}
                        >
                          {minusGlyph}
                        </button>

                        {item.qty}

                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() =>
                            updateQty(item.product_id, 1)
                          }
                          aria-label={`Tambah ${item.name}`}
                        >
                          {plusGlyph}
                        </button>
                      </span>
                    </td>

                    <td className="num">
                      {rupiah(item.price * item.qty)}
                    </td>

                    <td>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() =>
                          removeItem(item.product_id)
                        }
                        aria-label={`Hapus ${item.name}`}
                      >
                        {closeGlyph}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          <div className="summary">
            <div className="summary-row">
              <span className="text-muted text-sm">
                Total
              </span>
              <span className="total">
                {rupiah(total)}
              </span>
            </div>

            {paid > 0 && (
              <div className="summary-row">
                <span className="text-muted text-sm">
                  {change >= 0 ? 'Kembalian' : 'Kurang'}
                </span>

                <strong
                  style={{
                    color:
                      change >= 0
                        ? 'var(--success)'
                        : 'var(--danger)',
                  }}
                >
                  {rupiah(Math.abs(change))}
                </strong>
              </div>
            )}
          </div>

          <form onSubmit={submit}>

<div className="form-group">
  <label htmlFor="payment">
    Jumlah Pembayaran
  </label>

  <input
    id="payment"
    type="number"
    min="0"
    step="1"
    required
    className="input"
    value={payment}
    onChange={(event) =>
      setPayment(event.target.value)
    }
  />

  <div className="payment-shortcuts">
    {[1000, 2000, 5000, 10000, 20000, 50000, 100000].map(
      (amount) => (
        <button
          key={amount}
          type="button"
          className="payment-shortcut-btn"
          onClick={() => addPayment(amount)}
        >
          {amount >= 1000
            ? `${amount / 1000}k`
            : amount}
        </button>
      )
    )}
  </div>

  <button
    type="button"
    className="payment-reset-btn"
    onClick={() => setPayment('')}
  >
    Reset pembayaran
  </button>
</div>


            <button
              type="submit"
              disabled={loading || cart.length === 0}
              className="btn btn-primary btn-block"
            >
              {loading
                ? 'Menyimpan…'
                : 'Simpan Transaksi'}
            </button>
          </form>
        </aside>
      </div>

      {/* Layar sempit: keranjang ada di bawah produk, jadi total selalu terlihat dan bisa diloncati. */}
      {cart.length > 0 && (
        <button
          type="button"
          className="pos-cartbar"
          onClick={() => document.getElementById('pos-cart')?.scrollIntoView({ behavior: 'smooth' })}
        >
          <span>{cart.reduce((n, item) => n + item.qty, 0)} item · Lihat keranjang</span>
          <strong>{rupiah(total)}</strong>
        </button>
      )}
    </Layout>
  );
}
