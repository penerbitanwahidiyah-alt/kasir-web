import { useEffect, useState, type FormEvent } from 'react';
import { Navigate } from 'react-router-dom';
import { supabase } from '@/lib/supabase';
import { useAuth } from '../lib/auth';
import Layout from '../components/Layout';
import { plusGlyph } from '../lib/icons';
import Modal, { ModalFooter } from '../components/Modal';

type Org = { id: string; name: string };

function OrgForm({ org, onDone, onCancel }: { org: Org | null; onDone: () => void; onCancel: () => void }) {
  const [name, setName] = useState(org?.name ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault(); setSaving(true); setError(null);
    const row = { name: name.trim() };
    const { error } = org
      ? await supabase.from('organizations').update(row).eq('id', org.id)
      : await supabase.from('organizations').insert(row);
    setSaving(false);
    if (error) setError(error.message); else onDone();
  };

  return (
    <form onSubmit={submit}>
      {error && <div className="alert alert-error" role="alert">{error}</div>}
      <div className="form-group">
        <label htmlFor="org-name">Nama Organisasi</label>
        <input id="org-name" required autoFocus className="input" value={name} onChange={e => setName(e.target.value)} />
      </div>
      <ModalFooter saving={saving} onCancel={onCancel} />
    </form>
  );
}

export default function OrganizationList() {
  const { isSuperAdmin } = useAuth();
  const [orgs, setOrgs] = useState<Org[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<Org | 'new' | null>(null);

  const load = () =>
    supabase.from('organizations').select('id, name').order('name').then(({ data }) => {
      setOrgs(data || []);
      setLoading(false);
    });
  useEffect(() => { if (isSuperAdmin) load(); }, [isSuperAdmin]);

  if (!isSuperAdmin) return <Navigate to="/dashboard" replace />;

  const close = () => setEditing(null);

  const deleteOrganization = async (org: Org) => {
    const typedName = window.prompt(
      `PERINGATAN: Seluruh data organisasi "${org.name}" akan ikut terhapus.\n\nKetik nama organisasi untuk melanjutkan:`
    );

    if (typedName !== org.name) {
      if (typedName !== null) {
        alert('Nama organisasi tidak cocok. Penghapusan dibatalkan.');
      }
      return;
    }

    const { error } = await supabase
      .from('organizations')
      .delete()
      .eq('id', org.id);

    if (error) {
      alert(`Gagal menghapus organisasi: ${error.message}`);
      return;
    }

    await load();
  };

  return (
    <Layout
      title="Organisasi"
      subtitle="Pemilik produk dan transaksi"
      action={<button className="btn btn-primary" onClick={() => setEditing('new')}>{plusGlyph} Organisasi Baru</button>}
    >
      <div className="table-wrap">
        <table className="data-table">
          <thead><tr><th>Nama</th><th></th></tr></thead>
          <tbody>
            {loading ? <tr><td colSpan={2} className="empty">Memuat…</td></tr>
              : orgs.length === 0 ? <tr><td colSpan={2} className="empty">Belum ada organisasi.</td></tr>
              : orgs.map(o => (
                <tr key={o.id}>
                  <td>{o.name}</td>
                  <td className="num">
  <div className="flex gap-2" style={{ justifyContent: 'flex-end' }}>
    <button
      className="btn btn-ghost btn-sm"
      onClick={() => setEditing(o)}
    >
      Ubah
    </button>

    <button
      className="btn btn-danger btn-sm"
      onClick={() => deleteOrganization(o)}
    >
      Hapus
    </button>
  </div>
</td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>

      <Modal open={editing !== null} title={editing === 'new' ? 'Organisasi Baru' : 'Ubah Organisasi'} onClose={close}>
        {editing && <OrgForm org={editing === 'new' ? null : editing} onCancel={close} onDone={() => { close(); load(); }} />}
      </Modal>
    </Layout>
  );
}
