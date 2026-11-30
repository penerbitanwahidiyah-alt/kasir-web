import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { rupiah, tanggal } from '../lib/format';
import Layout from '../components/Layout';

type Tx = {
  id: string; total_amount: number; payment_amount: number; change_given: number; status: string; created_at: string;
  organizations: { name: string } | null;
};

export default function TransactionHistory() {
  const [rows, setRows] = useState<Tx[]>([]);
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

  return (
    <Layout title="Riwayat Transaksi" subtitle="Semua penjualan yang tercatat">
      {error && <div className="alert alert-error" role="alert">{error}</div>}
      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr><th>Tanggal</th><th>Organisasi</th><th className="num">Total</th><th className="num">Pembayaran</th><th className="num">Kembalian</th><th>Status</th></tr>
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
                  <td><span className={`badge ${t.status === 'completed' ? 'badge-success' : 'badge-gray'}`}>{t.status === 'completed' ? 'Selesai' : 'Batal'}</span></td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
    </Layout>
  );
}
