import { useEffect, useState, type FormEvent } from 'react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '../lib/auth';
import Layout from '../components/Layout';
import { plusGlyph } from '../lib/icons';
import Modal, { ModalFooter } from '../components/Modal';

type Org = { id: string; name: string };
type Cat = { id: string; name: string; organization_id: string; organizations: { name: string } | null };

function CategoryForm({ cat, orgs, onDone, onCancel }: { cat: Cat | null; orgs: Org[]; onDone: () => void; onCancel: () => void }) {
  const [orgId, setOrgId] = useState(cat?.organization_id ?? '');
  const [name, setName] = useState(cat?.name ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault(); setSaving(true); setError(null);
    const row = { name: name.trim(), organization_id: orgId };
    const { error } = cat
      ? await supabase.from('categories').update(row).eq('id', cat.id)
      : await supabase.from('categories').insert(row);
    setSaving(false);
    if (error) setError(error.message); else onDone();
  };

  return (
    <form onSubmit={submit}>
      {error && <div className="alert alert-error" role="alert">{error}</div>}
      <div className="form-group">
        <label htmlFor="cat-org">Organisasi</label>
        <select id="cat-org" required className="input select" value={orgId} onChange={e => setOrgId(e.target.value)}>
          <option value="">-- Pilih Organisasi --</option>
          {orgs.map(o => <option key={o.id} value={o.id}>{o.name}</option>)}
        </select>
      </div>
      <div className="form-group">
        <label htmlFor="cat-name">Nama Kategori</label>
        <input id="cat-name" required autoFocus className="input" value={name} onChange={e => setName(e.target.value)} />
      </div>
      <ModalFooter saving={saving} onCancel={onCancel} />
    </form>
  );
}

export default function CategoryList() {
  const { canManage } = useAuth();
  const [cats, setCats] = useState<Cat[]>([]);
  const [orgs, setOrgs] = useState<Org[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<Cat | 'new' | null>(null);

  const load = () =>
    supabase.from('categories').select('id, name, organization_id, organizations(name)').order('name').then(({ data }) => {
      setCats((data as any) || []);
      setLoading(false);
    });

  useEffect(() => {
    load();
    supabase.from('organizations').select('id, name').order('name').then(({ data }) => setOrgs(data || []));
  }, []);

   const close = () => setEditing(null);

  const deleteCategory = async (cat: Cat) => {
    const confirmed = window.confirm(
      `Yakin ingin menghapus kategori "${cat.name}"?`
    );

    if (!confirmed) return;

    const { error } = await supabase
      .from('categories')
      .delete()
      .eq('id', cat.id);

    if (error) {
      alert(`Gagal menghapus kategori: ${error.message}`);
      return;
    }

    await load();
  };

  return (
    <Layout
      title="Kategori"
      subtitle="Kelompokkan produk per organisasi"
      action={canManage ? <button className="btn btn-primary" onClick={() => setEditing('new')}>{plusGlyph} Kategori Baru</button> : undefined}
    >
      <div className="table-wrap">
        <table className="data-table">
          <thead><tr><th>Nama</th><th>Organisasi</th><th></th></tr></thead>
          <tbody>
            {loading ? <tr><td colSpan={3} className="empty">Memuat…</td></tr>
              : cats.length === 0 ? <tr><td colSpan={3} className="empty">Belum ada kategori.</td></tr>
              : cats.map(c => (
                <tr key={c.id}>
                  <td>{c.name}</td>
                  <td><span className="badge badge-info">{c.organizations?.name || '-'}</span></td>
                  <td className="num">
  {canManage && (
    <>
      <button
        className="btn btn-ghost btn-sm"
        onClick={() => setEditing(c)}
      >
        Ubah
      </button>

      <button
        className="btn btn-ghost btn-sm"
        style={{ color: 'var(--danger)' }}
        onClick={() => deleteCategory(c)}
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

      <Modal open={editing !== null} title={editing === 'new' ? 'Kategori Baru' : 'Ubah Kategori'} onClose={close}>
        {editing && <CategoryForm cat={editing === 'new' ? null : editing} orgs={orgs} onCancel={close} onDone={() => { close(); load(); }} />}
      </Modal>
    </Layout>
  );
}
