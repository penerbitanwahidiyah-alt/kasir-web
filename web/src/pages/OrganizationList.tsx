import { useEffect, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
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
  const [openActionId, setOpenActionId] = useState<string | null>(null);
  const [actionMenuPosition, setActionMenuPosition] = useState({
    top: 0,
    left: 0,
  });
  useEffect(() => {
    if (!openActionId) return;
  
    const handleOutsideClick = (event: MouseEvent) => {
      const target = event.target as HTMLElement;
      if (!target.closest('[data-action-dropdown]')) {
        setOpenActionId(null);
      }
    };
  
    document.addEventListener('click', handleOutsideClick);
    return () => document.removeEventListener('click', handleOutsideClick);
  }, [openActionId]);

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
          <thead><tr><th>Nama</th><th className="num">Aksi</th></tr></thead>
          <tbody>
            {loading ? <tr><td colSpan={2} className="empty">Memuat…</td></tr>
              : orgs.length === 0 ? <tr><td colSpan={2} className="empty">Belum ada organisasi.</td></tr>
              : orgs.map(o => (
                <tr key={o.id}>
                  <td>{o.name}</td>
                  <td className="num">

<div data-action-dropdown style={{ display: 'inline-block' }}>
  <button
    type="button"
    className="btn btn-ghost btn-sm"
    aria-expanded={openActionId === o.id}
    onClick={event => {
      if (openActionId === o.id) {
        setOpenActionId(null);
        return;
      }

      const rect = event.currentTarget.getBoundingClientRect();
      setActionMenuPosition({
        top: rect.bottom + 6,
        left: Math.max(8, rect.right - 180),
      });
      setOpenActionId(o.id);
    }}
  >
    Aksi ▾
  </button>
</div>

{openActionId === o.id && createPortal(
  <div
    data-action-dropdown
    style={{
      position: 'fixed',
      top: actionMenuPosition.top,
      left: actionMenuPosition.left,
      minWidth: '180px',
      padding: '6px',
      background: 'var(--surface, #fff)',
      border: '1px solid var(--border, #ddd)',
      borderRadius: '8px',
      boxShadow: '0 6px 18px rgba(0,0,0,0.12)',
      zIndex: 9999,
      display: 'grid',
      gap: '4px',
      textAlign: 'left',
    }}
  >
    <button
      type="button"
      className="btn btn-ghost btn-sm"
      onClick={() => {
        setOpenActionId(null);
        setEditing(o);
      }}
    >
      Ubah Organisasi
    </button>

    <button
      type="button"
      className="btn btn-danger btn-sm"
      onClick={() => {
        setOpenActionId(null);
        deleteOrganization(o);
      }}
    >
      Hapus Organisasi
    </button>
  </div>,
  document.body
)}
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
