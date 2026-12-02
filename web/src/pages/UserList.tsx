import { useEffect, useRef,useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { Navigate } from 'react-router-dom';
import { FunctionsHttpError } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';
import { useAuth, type Role } from '../lib/auth';
import Layout from '../components/Layout';
import { plusGlyph } from '../lib/icons';
import Modal, { ModalFooter } from '../components/Modal';

type Org = { id: string; name: string };
type Row = { id: string; email: string; role: Role; organization_id: string | null; organizations: { name: string } | null };

const roleLabel: Record<Role, string> = { super_admin: 'Super Admin', admin: 'Admin', cashier: 'Kasir' };
const roleBadge: Record<Role, string> = { super_admin: 'badge-warning', admin: 'badge-info', cashier: 'badge-gray' };

async function readError(error: unknown): Promise<string> {
  if (error instanceof FunctionsHttpError) {
    if (error.context.status === 404) return 'Edge Function "create-user" belum di-deploy di Supabase.';
    try {
      const body = await error.context.json();
      if (body && typeof body.error === 'string') return body.error;
    } catch { /* isi bukan JSON, pakai pesan umum di bawah */ }
  }
  return 'Gagal menghubungi server. Coba lagi.';
}

type FormProps = {
  user: Row | null;
  orgs: Org[];
  selfId: string;
  onDone: (message: string) => void;
  onCancel: () => void;
};

function UserForm({ user, orgs, selfId, onDone, onCancel }: FormProps) {
  const editing = user !== null;
  const isSelf = user?.id === selfId;
  const [email, setEmail] = useState(user?.email ?? '');

  const [role, setRole] = useState<Role>(user?.role ?? 'cashier');
  const [orgId, setOrgId] = useState(user?.organization_id ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const needsOrg = role !== 'super_admin';

  const submit = async (e: FormEvent) => {
    e.preventDefault(); setSaving(true); setError(null);
    const organization_id = needsOrg ? orgId : null;

    if (editing) {
      const { error } = await supabase.from('profiles').update({ role, organization_id }).eq('id', user.id);
      setSaving(false);
      if (error) setError(error.message); else onDone(`Akun ${user.email} diperbarui.`);
      return;
    }

    const { error } = await supabase.functions.invoke('create-user', {
      body: { email: email.trim(), role, organization_id },    });
    if (error) { setError(await readError(error)); setSaving(false); return; }
    setSaving(false);
    onDone(`Undangan untuk ${email.trim().toLowerCase()} berhasil dikirim.`);  };

  return (
    <form onSubmit={submit}>
      {error && <div className="alert alert-error" role="alert">{error}</div>}

      <div className="form-group">
        <label htmlFor="u-email">Email</label>
        <input id="u-email" type="email" required autoFocus={!editing} disabled={editing} autoComplete="off"
          className="input" value={email} onChange={e => setEmail(e.target.value)} />
      </div>


      <div className="form-row">
        <div className="form-group">
          <label htmlFor="u-role">Role</label>
          <select id="u-role" className="input select" value={role} disabled={isSelf} onChange={e => setRole(e.target.value as Role)}>
            <option value="cashier">Kasir</option>
            <option value="admin">Admin organisasi</option>
            <option value="super_admin">Super Admin</option>
          </select>
        </div>
        <div className="form-group">
          <label htmlFor="u-org">Organisasi</label>
          <select id="u-org" className="input select" required={needsOrg} disabled={!needsOrg || isSelf} value={needsOrg ? orgId : ''} onChange={e => setOrgId(e.target.value)}>
            <option value="">{needsOrg ? '-- Pilih --' : 'Semua organisasi'}</option>
            {orgs.map(o => <option key={o.id} value={o.id}>{o.name}</option>)}
          </select>
        </div>
      </div>
      {isSelf && <p className="hint">Role akun sendiri tidak bisa diubah dari sini.</p>}

      <ModalFooter saving={saving} onCancel={onCancel} label={editing ? 'Simpan' : 'Kirim Undangan'} />    </form>
  );
}

type PasswordFormProps = {
  user: Row;
  onDone: (message: string) => void;
  onCancel: () => void;
};

function PasswordForm({ user, onDone, onCancel }: PasswordFormProps) {
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (password.length < 8) {
      setError('Kata sandi minimal 8 karakter.');
      return;
    }

    if (password !== confirmation) {
      setError('Konfirmasi kata sandi tidak cocok.');
      return;
    }

    setSaving(true);

    const { error } = await supabase.functions.invoke(
      'change-user-password',
      {
        body: {
          user_id: user.id,
          password,
        },
      }
    );

    setSaving(false);

    if (error) {
      setError(await readError(error));
      return;
    }

    onDone(`Kata sandi akun ${user.email} berhasil diperbarui.`);
  };

  return (
    <form onSubmit={submit}>
      {error && (
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      )}

      <p className="hint">
        Masukkan kata sandi baru untuk akun {user.email}.
      </p>

      <div className="form-group">
        <label htmlFor="new-password">Kata Sandi Baru</label>
        <input
          id="new-password"
          className="input"
          type="password"
          minLength={8}
          autoComplete="new-password"
          required
          value={password}
          onChange={e => setPassword(e.target.value)}
        />
      </div>

      <div className="form-group">
        <label htmlFor="confirm-password">Konfirmasi Kata Sandi</label>
        <input
          id="confirm-password"
          className="input"
          type="password"
          minLength={8}
          autoComplete="new-password"
          required
          value={confirmation}
          onChange={e => setConfirmation(e.target.value)}
        />
      </div>

      <ModalFooter
        saving={saving}
        onCancel={onCancel}
        label="Simpan Kata Sandi"
      />
    </form>
  );
}

export default function UserList() {
  const { canManage ,isSuperAdmin, session } = useAuth();
  const [rows, setRows] = useState<Row[]>([]);
  const [orgs, setOrgs] = useState<Org[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [editing, setEditing] = useState<Row | 'new' | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [passwordUser, setPasswordUser] = useState<Row | null>(null);
  const [openActionId, setOpenActionId] = useState<string | null>(null);
const actionButtonRef = useRef<HTMLButtonElement | null>(null);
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
  
    return () => {
      document.removeEventListener('click', handleOutsideClick);
    };
  }, [openActionId]);

  const load = () =>
    supabase.from('profiles').select('id, email, role, organization_id, organizations(name)').order('email').then(({ data, error }) => {
      if (error) setError(error.message); else { setError(null); setRows((data ?? []) as unknown as Row[]); }
      setLoading(false);
    });

  useEffect(() => {
    if (!canManage) return;
    load();
    supabase.from('organizations').select('id, name').order('name').then(({ data }) => setOrgs(data ?? []));
  }, [canManage]);

  if (!canManage) return <Navigate to="/dashboard" replace />;
  const close = () => setEditing(null);
  const deleteUser = async (user: Row) => {
    if (user.id === session.user.id) {
      alert('Tidak bisa menghapus akun sendiri.');
      return;
    }

    const confirmed = window.confirm(
      `Yakin ingin menghapus akun ${user.email}?\n\nPengguna tersebut tidak akan bisa login lagi.`
    );

    if (!confirmed) return;

    setDeletingId(user.id);
    setError(null);
    setNotice(null);

    const { error } = await supabase.functions.invoke('delete-user', {
      body: { user_id: user.id },
    });

    if (error) {
      setError(await readError(error));
      setDeletingId(null);
      return;
    }

    setRows(current => current.filter(row => row.id !== user.id));
    setNotice(`Akun ${user.email} berhasil dihapus.`);
    setDeletingId(null);
  };

 
return (
  <Layout
    title="Pengguna"
    subtitle="Kelola akun, role, dan organisasi"
    action={isSuperAdmin ? (
      <button
        className="btn btn-primary"
        onClick={() => {
          setNotice(null);
          setEditing('new');
        }}
      >
        {plusGlyph} Pengguna Baru
      </button>
    ) : null}
  >
    {error && <div className="alert alert-error" role="alert">{error}</div>}
    {notice && <div className="alert alert-success" role="status">{notice}</div>}

    <div className="table-wrap">
      <table className="data-table">
        <thead>
          <tr>
            <th>Email</th>
            <th>Role</th>
            <th>Organisasi</th>
            <th>Aksi</th>
          </tr>
        </thead>
        <tbody>
          {loading ? (
            <tr><td colSpan={4} className="empty">Memuat…</td></tr>
          ) : rows.length === 0 ? (
            <tr><td colSpan={4} className="empty">Belum ada pengguna.</td></tr>
          ) : rows.map(u => (
            <tr key={u.id}>
              <td>
                {u.email}
                {u.id === session.user.id && (
                  <span className="text-muted text-sm"> (Anda)</span>
                )}
              </td>
              <td>
                <span className={`badge ${roleBadge[u.role]}`}>
                  {roleLabel[u.role]}
                </span>
              </td>
              <td>
                {u.role === 'super_admin'
                  ? <span className="text-muted">Semua</span>
                  : u.organizations?.name ?? '-'}
              </td>
<td className="num">
  <div
    data-action-dropdown
    style={{ display: 'inline-block' }}
  >
    <button
      ref={actionButtonRef}
      type="button"
      className="btn btn-ghost btn-sm"
      aria-expanded={openActionId === u.id}
      onClick={(event) => {
        if (openActionId === u.id) {
          setOpenActionId(null);
          return;
        }

        const rect = event.currentTarget.getBoundingClientRect();

        setActionMenuPosition({
          top: rect.bottom + 6,
          left: Math.max(8, rect.right - 180),
        });

        setOpenActionId(u.id);
      }}
    >
      Aksi ▾
    </button>
  </div>

  {openActionId === u.id &&
    createPortal(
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
        {isSuperAdmin && (
          <>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              style={{ justifyContent: 'flex-start' }}
              onClick={() => {
                setOpenActionId(null);
                setNotice(null);
                setEditing(u);
              }}
            >
              Ubah Pengguna
            </button>

            <button
              type="button"
              className="btn btn-ghost btn-sm"
              style={{ justifyContent: 'flex-start' }}
              onClick={() => {
                setOpenActionId(null);
                setNotice(null);
                setPasswordUser(u);
              }}
            >
              Ganti Kata Sandi
            </button>
          </>
        )}

        {u.id !== session.user.id && (
          <button
            type="button"
            className="btn btn-danger btn-sm"
            style={{ justifyContent: 'flex-start' }}
            disabled={deletingId !== null}
            onClick={() => {
              setOpenActionId(null);
              deleteUser(u);
            }}
          >
            {deletingId === u.id ? 'Menghapus…' : 'Hapus Pengguna'}
          </button>
        )}
      </div>,
      document.body
    )}
</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>

    <Modal
      open={editing !== null}
      title={editing === 'new' ? 'Pengguna Baru' : 'Ubah Pengguna'}
      onClose={close}
    >
      {editing && (
        <UserForm
          user={editing === 'new' ? null : editing}
          orgs={orgs}
          selfId={session.user.id}
          onCancel={close}
          onDone={message => {
            close();
            setNotice(message);
            load();
          }}
        />
      )}
    </Modal>

    <Modal
      open={passwordUser !== null}
      title="Ganti Kata Sandi"
      onClose={() => setPasswordUser(null)}
    >
      {passwordUser && (
        <PasswordForm
          user={passwordUser}
          onCancel={() => setPasswordUser(null)}
          onDone={message => {
            setPasswordUser(null);
            setNotice(message);
          }}
        />
      )}
    </Modal>
  </Layout>
);
}
