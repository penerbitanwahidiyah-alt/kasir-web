
import { useEffect, useState, type FormEvent } from 'react';
import { supabase } from '@/lib/supabase';
import { tanggal } from '../lib/format';
import { useAuth } from '../lib/auth';
import Layout from '../components/Layout';
import Modal, { ModalFooter } from '../components/Modal';

type Org = { id: string; name: string };
type Cat = { id: string; name: string; organization_id: string };

type Item = {
  id: string;
  name: string;
  stock: number;
  organization_id: string;
  category_id: string | null;
  organizations: { name: string } | null;
  categories: { name: string } | null;
};

type Movement = {
  id: string;
  change: number;
  notes: string | null;
  created_at: string;
  performed_by: string;
};

type Action = { mode: 'add' | 'reduce' | 'history'; item: Item };

function StockForm({ action, onDone, onCancel }: {
  action: Action;
  onDone: () => void;
  onCancel: () => void;
}) {
  const add = action.mode === 'add';
  const [amount, setAmount] = useState('1');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const qty = parseInt(amount, 10);
    if (isNaN(qty) || qty <= 0) {
      setError('Jumlah harus lebih besar dari 0');
      return;
    }

    if (!add && qty > action.item.stock) {
      setError(`Stok hanya tersisa ${action.item.stock}`);
      return;
    }

    setSaving(true);
    const { error } = await supabase.rpc('adjust_stock', {
      p_product_id: action.item.id,
      p_change: add ? qty : -qty,
      p_notes: notes.trim(),
    });
    setSaving(false);

    if (error) setError(error.message);
    else onDone();
  };

  return (
    <form onSubmit={submit}>
      {error && <div className="alert alert-error" role="alert">{error}</div>}
      <p className="text-muted text-sm mb-3">
        {action.item.name} · stok saat ini <strong>{action.item.stock}</strong>
      </p>
      <div className="form-group">
        <label htmlFor="s-amount">Jumlah</label>
        <input id="s-amount" type="number" min="1" step="1" required autoFocus
          className="input" value={amount}
          onChange={e => setAmount(e.target.value)} />
      </div>
      <div className="form-group">
        <label htmlFor="s-notes">Catatan (opsional)</label>
        <textarea id="s-notes" className="input" rows={3}
          value={notes} onChange={e => setNotes(e.target.value)} />
      </div>
      <ModalFooter saving={saving} onCancel={onCancel}
        variant={add ? 'success' : 'danger'} />
    </form>
  );
}

function History({ productId }: { productId: string }) {
  const [rows, setRows] = useState<Movement[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    supabase.from('stock_movements')
      .select('id, change, notes, created_at, performed_by')
      .eq('product_id', productId)
      .order('created_at', { ascending: false })
      .then(({ data, error }) => {
        if (error) setError(error.message);
        else setRows(data || []);
      });
  }, [productId]);

  if (error) return <div className="alert alert-error" role="alert">{error}</div>;
  if (!rows) return <p className="text-muted">Memuat…</p>;
  if (rows.length === 0) return <p className="text-muted">Belum ada riwayat.</p>;

  return (
    <table className="data-table">
      <thead>
        <tr><th>Tanggal</th><th>Perubahan</th><th>Catatan</th></tr>
      </thead>
      <tbody>
        {rows.map(m => (
          <tr key={m.id}>
            <td>{tanggal(m.created_at)}</td>
            <td>
              <span className={`badge ${m.change > 0 ? 'badge-success' : 'badge-danger'}`}>
                {m.change > 0 ? `+${m.change}` : m.change}
              </span>
            </td>
            <td>{m.notes || '-'}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

const titles = {
  add: 'Tambah Stok',
  reduce: 'Kurangi Stok',
  history: 'Riwayat Stok',
};

export default function InventoryList() {
  const { canManage } = useAuth();

  const [items, setItems] = useState<Item[]>([]);
  const [orgs, setOrgs] = useState<Org[]>([]);
  const [cats, setCats] = useState<Cat[]>([]);
  const [loading, setLoading] = useState(true);
  const [action, setAction] = useState<Action | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [orgFilter, setOrgFilter] = useState('');
  const [catFilter, setCatFilter] = useState('');
  const [stockFilter, setStockFilter] = useState('all');

  useEffect(() => {
    supabase.from('organizations').select('id, name')
      .order('name')
      .then(({ data }) => setOrgs(data || []));

    supabase.from('categories')
      .select('id, name, organization_id')
      .order('name')
      .then(({ data }) => setCats(data || []));
  }, []);

  const load = () => {
    setLoading(true);

    let q = supabase.from('products')
      .select(`
        id,
        name,
        stock,
        organization_id,
        category_id,
        organizations(name),
        categories(name)
      `)
      .order('name');

    if (orgFilter) q = q.eq('organization_id', orgFilter);
    if (catFilter) q = q.eq('category_id', catFilter);
    if (stockFilter === 'in_stock') q = q.gt('stock', 0);
    if (stockFilter === 'out_of_stock') q = q.eq('stock', 0);

    return q.then(({ data, error }) => {
      if (error) {
        setError(error.message);
      } else {
        setError(null);
        setItems((data as any) || []);
      }
      setLoading(false);
    });
  };

  useEffect(() => {
    load();
  }, [orgFilter, catFilter, stockFilter]);

  const close = () => setAction(null);

  return (
    <Layout title="Inventori" subtitle="Pantau dan sesuaikan stok produk">

      {error && <div className="alert alert-error" role="alert">{error}</div>}

      <div className="toolbar">
        <div className="form-group">
          <label htmlFor="inv-org">Organisasi</label>
          <select id="inv-org" className="input select"
            value={orgFilter}
            onChange={e => {
              setOrgFilter(e.target.value);
              setCatFilter('');
            }}>
            <option value="">Semua Organisasi</option>
            {orgs.map(o => (
              <option key={o.id} value={o.id}>{o.name}</option>
            ))}
          </select>
        </div>

        <div className="form-group">
          <label htmlFor="inv-cat">Kategori</label>
          <select id="inv-cat" className="input select"
            value={catFilter}
            onChange={e => setCatFilter(e.target.value)}>
            <option value="">Semua Kategori</option>
            {cats
              .filter(c => !orgFilter || c.organization_id === orgFilter)
              .map(c => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
          </select>
        </div>

        <div className="form-group">
          <label htmlFor="inv-stock">Stok</label>
          <select id="inv-stock" className="input select"
            value={stockFilter}
            onChange={e => setStockFilter(e.target.value)}>
            <option value="all">Semua</option>
            <option value="in_stock">Tersedia</option>
            <option value="out_of_stock">Habis</option>
          </select>
        </div>
      </div>

      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>Organisasi</th>
              <th>Kategori</th>
              <th>Produk</th>
              <th className="num">Stok</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={5} className="empty">Memuat…</td></tr>
            ) : items.length === 0 ? (
              <tr><td colSpan={5} className="empty">Tidak ada produk yang cocok.</td></tr>
            ) : items.map(p => (
              <tr key={p.id}>
                <td>
                  <span className="badge badge-info">
                    {p.organizations?.name || '-'}
                  </span>
                </td>
                <td>
                  {p.categories?.name
                    ? <span className="badge badge-gray">{p.categories.name}</span>
                    : '-'}
                </td>
                <td>{p.name}</td>
                <td className="num">
                  <span className={`badge ${p.stock > 0 ? 'badge-success' : 'badge-danger'}`}>
                    {p.stock}
                  </span>
                </td>
                <td className="num">
                  <div className="flex gap-2" style={{ justifyContent: 'flex-end' }}>
                    {canManage && (
                      <>
                        <button className="btn btn-success btn-sm"
                          onClick={() => setAction({ mode: 'add', item: p })}>
                          Tambah
                        </button>
                        <button className="btn btn-danger btn-sm"
                          onClick={() => setAction({ mode: 'reduce', item: p })}>
                          Kurangi
                        </button>
                      </>
                    )}
                    <button className="btn btn-ghost btn-sm"
                      onClick={() => setAction({ mode: 'history', item: p })}>
                      Riwayat
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Modal open={action !== null}
        title={action ? `${titles[action.mode]} · ${action.item.name}` : ''}
        onClose={close}>
        {action?.mode === 'history' && <History productId={action.item.id} />}
        {action && action.mode !== 'history' && (
          <StockForm
            action={action}
            onCancel={close}
            onDone={() => {
              close();
              load();
            }}
          />
        )}
      </Modal>
    </Layout>
  );
}
