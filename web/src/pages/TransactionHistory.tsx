import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { rupiah, tanggal } from '../lib/format';
import Layout from '../components/Layout';
import { useAuth } from '../lib/auth';

type Tx = {
  id: string; total_amount: number; payment_amount: number; change_given: number; status: string; created_at: string;
  organizations: { name: string } | null;
};

export default function TransactionHistory() {
  const { canManage } = useAuth();
  const [rows, setRows] = useState<Tx[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    supabase.from('transactions')
      .select('id, total_amount, payment_amount, change_given, status, created_at, organizations(name)')
      .order('created_at', { ascending: false })
      .then(({ data, error }) => {
        if (error) setError(error.message); else setRows((data as any) || []);
        setLoading(false);
      });
  }, []);

  const cancelTransaction = async (tx: Tx) => {
    if (tx.status !== 'completed') return;

    const confirmed = window.confirm(
      `Batalkan transaksi tanggal ${tanggal(tx.created_at)}?\n\nStok produk akan dikembalikan.`
    );

    if (!confirmed) return;

    setBusyId(tx.id);
    setError(null);
    setNotice(null);

    const { error } = await supabase.rpc('cancel_transaction', {
      p_transaction_id: tx.id,
    });

    if (error) {
      setError(error.message);
      setBusyId(null);
      return;
    }

    setRows(current =>
      current.map(row =>
        row.id === tx.id ? { ...row, status: 'cancelled' } : row
      )
    );

    setNotice('Transaksi berhasil dibatalkan dan stok telah dikembalikan.');
    setBusyId(null);
  };

  return (
    <Layout title="Riwayat Transaksi" subtitle="Semua penjualan yang tercatat">
      {error && <div className="alert alert-error" role="alert">{error}</div>}
      {notice && <div className="alert alert-success" role="status">{notice}</div>}

      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
  <th>Tanggal</th>
  <th>Organisasi</th>
  <th className="num">Total</th>
  <th className="num">Pembayaran</th>
  <th className="num">Kembalian</th>
  <th>Status</th>
  <th>Aksi</th>
</tr>
          </thead>
          <tbody>
            {loading ? <tr><td colSpan={6} className="empty">Memuat…</td></tr>
              : rows.length === 0 ? <tr><td colSpan={6} className="empty">Belum ada transaksi.</td></tr>
              : rows.map(t => (
                <tr key={t.id}>
                  <td>{tanggal(t.created_at)}</td>
                  <td><span className="badge badge-info">{t.organizations?.name || '-'}</span></td>
                  <td className="num">{rupiah(t.total_amount)}</td>
                  <td className="num">{rupiah(t.payment_amount)}</td>
                  <td className="num">{rupiah(t.change_given)}</td>
                  <td>
  <span className={`badge ${t.status === 'completed' ? 'badge-success' : 'badge-gray'}`}>
    {t.status === 'completed' ? 'Selesai' : 'Batal'}
  </span>
</td>
<td>
  {canManage && t.status === 'completed' && (
    <button
      className="btn btn-danger btn-sm"
      disabled={busyId !== null}
      onClick={() => cancelTransaction(t)}
    >
      {busyId === t.id ? 'Memproses…' : 'Batalkan'}
    </button>
  )}
</td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
    </Layout>
  );
}
