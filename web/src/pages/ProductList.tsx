import { useEffect, useState, type FormEvent } from 'react';
import { supabase } from '@/lib/supabase';
import { rupiah } from '../lib/format';
import { useAuth } from '../lib/auth';
import Layout from '../components/Layout';
import { plusGlyph } from '../lib/icons';
import Modal, { ModalFooter } from '../components/Modal';

type Org = { id: string; name: string };
type Cat = { id: string; name: string; organization_id: string };
type Product = {
  id: string; name: string; sku: string | null; price: number; stock: number; description: string | null;
  organization_id: string; category_id: string | null;
  organizations: { name: string } | null; categories: { name: string } | null;
};

type FormProps = { product: Product | null; orgs: Org[]; cats: Cat[]; onDone: () => void; onCancel: () => void };

function ProductForm({ product, orgs, cats, onDone, onCancel }: FormProps) {
  const [orgId, setOrgId] = useState(product?.organization_id ?? '');
  const [categoryId, setCategoryId] = useState(product?.category_id ?? '');
  const [name, setName] = useState(product?.name ?? '');
  const [sku, setSku] = useState(product?.sku ?? '');
  const [price, setPrice] = useState(product?.price?.toString() ?? '');
  const [stock, setStock] = useState(product?.stock?.toString() ?? '0');
  const [description, setDescription] = useState(product?.description ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const orgCats = cats.filter(c => c.organization_id === orgId);

  const submit = async (e: FormEvent) => {
    e.preventDefault(); setSaving(true); setError(null);
    const row = {
      organization_id: orgId,
      category_id: categoryId || null,
      name: name.trim(),
      sku: sku.trim() || null,
      price: parseFloat(price) || 0,
      description: description.trim() || null,
      // Stok produk yang sudah ada hanya boleh berubah lewat adjust_stock (menu Inventori).
      ...(product ? {} : { stock: parseInt(stock, 10) || 0 }),
    };
    const { error } = product
      ? await supabase.from('products').update(row).eq('id', product.id)
      : await supabase.from('products').insert(row);
    setSaving(false);
    if (error) setError(error.message); else onDone();
  };

  return (
    <form onSubmit={submit}>
      {error && <div className="alert alert-error" role="alert">{error}</div>}
      <div className="form-row">
        <div className="form-group">
          <label htmlFor="p-org">Organisasi</label>
          <select id="p-org" required className="input select" value={orgId} onChange={e => { setOrgId(e.target.value); setCategoryId(''); }}>
            <option value="">-- Pilih --</option>
            {orgs.map(o => <option key={o.id} value={o.id}>{o.name}</option>)}
          </select>
        </div>
        <div className="form-group">
          <label htmlFor="p-cat">Kategori</label>
          <select id="p-cat" className="input select" value={categoryId} disabled={!orgId} onChange={e => setCategoryId(e.target.value)}>
            <option value="">-- Tanpa kategori --</option>
            {orgCats.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
      </div>
      <div className="form-group">
        <label htmlFor="p-name">Nama Produk</label>
        <input id="p-name" required autoFocus className="input" value={name} onChange={e => setName(e.target.value)} />
      </div>
      <div className="form-row">
        <div className="form-group">
          <label htmlFor="p-sku">SKU</label>
          <input id="p-sku" className="input" value={sku} onChange={e => setSku(e.target.value)} />
        </div>
        <div className="form-group">
          <label htmlFor="p-price">Harga Jual (Rp)</label>
          <input id="p-price" type="number" min="0" step="1" required className="input" value={price} onChange={e => setPrice(e.target.value)} />
        </div>
      </div>
      {product ? (
        <p className="hint">Stok saat ini {product.stock}. Untuk menambah/mengurangi stok (tercatat di riwayat), gunakan menu Inventori.</p>
      ) : (
        <div className="form-group">
          <label htmlFor="p-stock">Stok Awal</label>
          <input id="p-stock" type="number" min="0" step="1" required className="input" value={stock} onChange={e => setStock(e.target.value)} />
        </div>
      )}
      <div className="form-group">
        <label htmlFor="p-desc">Deskripsi</label>
        <textarea id="p-desc" className="input" rows={3} value={description} onChange={e => setDescription(e.target.value)} />
      </div>
      <ModalFooter saving={saving} onCancel={onCancel} />
    </form>
  );
}

export default function ProductList() {
  const { canManage } = useAuth();
  const [products, setProducts] = useState<Product[]>([]);
  const [orgs, setOrgs] = useState<Org[]>([]);
  const [cats, setCats] = useState<Cat[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [orgFilter, setOrgFilter] = useState('');
  const [catFilter, setCatFilter] = useState('');
  const [stockFilter, setStockFilter] = useState('all');
  const [editing, setEditing] = useState<Product | 'new' | null>(null);

  useEffect(() => {
    supabase.from('organizations').select('id, name').order('name').then(({ data }) => setOrgs(data || []));
    supabase.from('categories').select('id, name, organization_id').order('name').then(({ data }) => setCats(data || []));
  }, []);

  const load = () => {
    let q = supabase
      .from('products')
      .select('id, name, sku, price, stock, description, organization_id, category_id, organizations(name), categories(name)')
      .order('name');
    if (orgFilter) q = q.eq('organization_id', orgFilter);
    if (catFilter) q = q.eq('category_id', catFilter);
    if (stockFilter === 'in_stock') q = q.gt('stock', 0);
    if (stockFilter === 'out_of_stock') q = q.eq('stock', 0);
    return q.then(({ data, error }) => {
      if (error) setError(error.message); else { setError(null); setProducts((data as any) || []); }
      setLoading(false);
    });
  };
  useEffect(() => { load(); }, [orgFilter, catFilter, stockFilter]);

  const close = () => setEditing(null);

  const deleteProduct = async (product: Product) => {
    const confirmed = window.confirm(
      `Yakin ingin menghapus produk "${product.name}"?`
    );

    if (!confirmed) return;

    setError(null);

    const { error } = await supabase
      .from('products')
      .delete()
      .eq('id', product.id);

    if (error) {
      setError(error.message);
      return;
    }

    await load();
  };

  return (
    <Layout
      title="Produk"
      subtitle="Kelola daftar produk dan harga"
      action={canManage ? <button className="btn btn-primary" onClick={() => setEditing('new')}>{plusGlyph} Produk Baru</button> : undefined}
    >
      {error && <div className="alert alert-error" role="alert">{error}</div>}

      <div className="toolbar">
        <div className="form-group">
          <label htmlFor="f-org">Organisasi</label>
          <select id="f-org" className="input select" value={orgFilter} onChange={e => { setOrgFilter(e.target.value); setCatFilter(''); }}>
            <option value="">Semua</option>
            {orgs.map(o => <option key={o.id} value={o.id}>{o.name}</option>)}
          </select>
        </div>
        <div className="form-group">
          <label htmlFor="f-cat">Kategori</label>
          <select id="f-cat" className="input select" value={catFilter} onChange={e => setCatFilter(e.target.value)}>
            <option value="">Semua</option>
            {cats.filter(c => !orgFilter || c.organization_id === orgFilter).map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
        <div className="form-group">
          <label htmlFor="f-stock">Stok</label>
          <select id="f-stock" className="input select" value={stockFilter} onChange={e => setStockFilter(e.target.value)}>
            <option value="all">Semua</option>
            <option value="in_stock">Tersedia</option>
            <option value="out_of_stock">Habis</option>
          </select>
        </div>
      </div>

      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr><th>Organisasi</th><th>Kategori</th><th>Produk</th><th>SKU</th><th className="num">Harga</th><th className="num">Stok</th><th></th></tr>
          </thead>
          <tbody>
            {loading ? <tr><td colSpan={7} className="empty">Memuat…</td></tr>
              : products.length === 0 ? <tr><td colSpan={7} className="empty">Tidak ada produk yang cocok.</td></tr>
              : products.map(p => (
                <tr key={p.id}>
                  <td><span className="badge badge-info">{p.organizations?.name || '-'}</span></td>
                  <td>{p.categories?.name ? <span className="badge badge-gray">{p.categories.name}</span> : '-'}</td>
                  <td>{p.name}</td>
                  <td>{p.sku || '-'}</td>
                  <td className="num">{rupiah(p.price)}</td>
                  <td className="num"><span className={`badge ${p.stock > 0 ? 'badge-success' : 'badge-danger'}`}>{p.stock}</span></td>
                  <td className="num">
                  {canManage && (
                    <>
                      <button
                        className="btn btn-ghost btn-sm"
                        onClick={() => setEditing(p)}
                      >
                        Ubah
                      </button>

                      <button
                        className="btn btn-ghost btn-sm"
                        style={{ color: 'var(--danger)' }}
                        onClick={() => deleteProduct(p)}
                      >
                        Hapus
                      </button>
                    </>
                  )}
                </td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>

      <Modal open={editing !== null} title={editing === 'new' ? 'Produk Baru' : 'Ubah Produk'} onClose={close}>
        {editing && (
          <ProductForm product={editing === 'new' ? null : editing} orgs={orgs} cats={cats} onCancel={close} onDone={() => { close(); load(); }} />
        )}
      </Modal>
    </Layout>
  );
}
