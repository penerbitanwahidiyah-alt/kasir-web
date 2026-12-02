
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import Layout from '../components/Layout';

type AuditLog = {
  id: string;
  organization_id: string | null;
  user_id: string | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  description: string | null;
  old_data: Record<string, unknown> | null;
  new_data: Record<string, unknown> | null;
  created_at: string;
};

const actionLabels: Record<string, string> = {
  create: 'Menambahkan',
  insert: 'Menambahkan',
  update: 'Mengubah',
  delete: 'Menghapus',
  cancel: 'Membatalkan',
};

const entityLabels: Record<string, string> = {
  product: 'Produk',
  transaction: 'Transaksi',
  profile: 'Pengguna',
};

const fieldLabels: Record<string, string> = {
  sku: 'Kode Produk',
  name: 'Nama',
  price: 'Harga',
  stock: 'Stok',
  active: 'Status',
  category_id: 'Kategori',
  cashier_id: 'Kasir',
  total_amount: 'Total Transaksi',
  payment_amount: 'Jumlah Pembayaran',
  change_given: 'Kembalian',
  status: 'Status',
  role: 'Peran Pengguna',
  organization_id: 'Organisasi',
};

const formatDate = (value: string) =>
  new Date(value).toLocaleString('id-ID', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });

const formatValue = (key: string, value: unknown): string => {
  if (value === null || value === undefined) return '-';

  if (key === 'price' || key === 'total_amount' ||
      key === 'payment_amount' || key === 'change_given') {
    return typeof value === 'number'
      ? `Rp ${value.toLocaleString('id-ID')}`
      : String(value);
  }

  if (key === 'active') {
    return value ? 'Aktif' : 'Tidak aktif';
  }

  if (key === 'status') {
    const labels: Record<string, string> = {
      completed: 'Selesai',
      pending: 'Menunggu',
      cancelled: 'Dibatalkan',
    };
    return labels[String(value)] ?? String(value);
  }

  if (key === 'category_id' || key === 'organization_id' ||
      key === 'cashier_id') {
    return String(value).slice(0, 8) + '...';
  }

  return String(value);
};

export default function AuditLog() {
  const [rows, setRows] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionFilter, setActionFilter] = useState('all');
  const [entityFilter, setEntityFilter] = useState('all');
  const [selected, setSelected] = useState<AuditLog | null>(null);

  useEffect(() => {
    let active = true;

    const load = async () => {
      setLoading(true);
      setError(null);

      let query = supabase
        .from('audit_logs')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(500);

      if (actionFilter !== 'all') query = query.eq('action', actionFilter);
      if (entityFilter !== 'all') query = query.eq('entity_type', entityFilter);

      const { data, error } = await query;

      if (!active) return;

      if (error) {
        setError(error.message);
        setRows([]);
      } else {
        setRows((data ?? []) as AuditLog[]);
      }

      setLoading(false);
    };

    load();
    return () => { active = false; };
  }, [actionFilter, entityFilter]);

  const changes = selected
    ? Object.keys({
        ...(selected.old_data ?? {}),
        ...(selected.new_data ?? {}),
      }).filter(key =>
        JSON.stringify(selected.old_data?.[key]) !==
        JSON.stringify(selected.new_data?.[key])
      )
    : [];

  return (
    <Layout
      title="Audit Log"
      subtitle="Riwayat aktivitas dan perubahan data sistem"
    >
      {error && (
        <div className="alert alert-error" role="alert">
          Gagal memuat riwayat: {error}
        </div>
      )}

      <div className="form-row" style={{ marginBottom: '1rem' }}>
        <div className="form-group">
          <label htmlFor="audit-action">Jenis Aktivitas</label>
          <select
            id="audit-action"
            className="input select"
            value={actionFilter}
            onChange={e => setActionFilter(e.target.value)}
          >
            <option value="all">Semua Aktivitas</option>
            {Object.entries(actionLabels).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
        </div>

        <div className="form-group">
          <label htmlFor="audit-entity">Jenis Data</label>
          <select
            id="audit-entity"
            className="input select"
            value={entityFilter}
            onChange={e => setEntityFilter(e.target.value)}
          >
            <option value="all">Semua Data</option>
            {Object.entries(entityLabels).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>Waktu</th>
              <th>Aktivitas</th>
              <th>Jenis Data</th>
              <th>Pengguna</th>
              <th>Detail</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={5} className="empty">Memuat...</td></tr>
            ) : rows.length === 0 ? (
              <tr><td colSpan={5} className="empty">Belum ada aktivitas tercatat.</td></tr>
            ) : rows.map(row => (
              <tr key={row.id}>
                <td>{formatDate(row.created_at)}</td>
                <td>
                  <span className="badge badge-info">
                    {actionLabels[row.action] ?? row.action}
                  </span>
                </td>
                <td>{entityLabels[row.entity_type] ?? row.entity_type}</td>
                <td>{row.user_id ? row.user_id.slice(0, 8) + '...' : 'Sistem'}</td>
                <td>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => setSelected(row)}
                  >
                    Lihat
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {selected && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="audit-detail-title"
          className="modal-backdrop"
          onClick={() => setSelected(null)}
        >
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h2 id="audit-detail-title">Detail Aktivitas</h2>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setSelected(null)}
                aria-label="Tutup"
              >
                ×
              </button>
            </div>

            <div className="modal-body">
              <p>
                <strong>Aktivitas:</strong>{' '}
                {actionLabels[selected.action] ?? selected.action}{' '}
                {entityLabels[selected.entity_type] ?? selected.entity_type}
              </p>
              <p>
                <strong>Waktu:</strong> {formatDate(selected.created_at)}
              </p>
              {selected.description && (
                <p><strong>Keterangan:</strong> {selected.description}</p>
              )}

              <h3>Perubahan yang Dilakukan</h3>

              {changes.length > 0 ? (
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Informasi</th>
                        <th>Sebelumnya</th>
                        <th>Sekarang</th>
                      </tr>
                    </thead>
                    <tbody>
                      {changes.map(key => (
                        <tr key={key}>
                          <td>{fieldLabels[key] ?? key}</td>
                          <td>{formatValue(key, selected.old_data?.[key])}</td>
                          <td>
                            <strong>
                              {formatValue(key, selected.new_data?.[key])}
                            </strong>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p>
                  {selected.action === 'insert' || selected.action === 'create'
                    ? 'Data baru telah ditambahkan.'
                    : selected.action === 'delete'
                    ? 'Data telah dihapus.'
                    : 'Tidak ada rincian perubahan.'}
                </p>
              )}

              <details style={{ marginTop: '1rem' }}>
                <summary>Informasi tambahan</summary>
                <p><strong>ID Data:</strong> {selected.entity_id ?? '-'}</p>
                <p><strong>ID Pengguna:</strong> {selected.user_id ?? 'Sistem'}</p>
              </details>
            </div>
          </div>
        </div>
      )}
    </Layout>
  );
}
