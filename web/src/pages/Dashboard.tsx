import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { rupiah } from '../lib/format';
import { useAuth } from '../lib/auth';
import Layout from '../components/Layout';

type Stats = { revenue: number; transactions: number; stock: number };

export default function Dashboard() {
  const { session } = useAuth();
  const [stats, setStats] = useState<Stats | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Dijumlah di database (satu baris hasil), jadi tidak terpotong batas 1000 baris API.
  useEffect(() => {
    supabase.rpc('dashboard_stats').then(({ data, error }) => {
      if (error) { setError(error.message); return; }
      const row = (data as Stats[] | null)?.[0];
      setStats({ revenue: Number(row?.revenue ?? 0), transactions: Number(row?.transactions ?? 0), stock: Number(row?.stock ?? 0) });
    });
  }, []);

  return (
    <Layout title="Dashboard" subtitle={`Selamat datang, ${session.user.email}`}>
      {error && <div className="alert alert-error" role="alert">{error}</div>}
      <div className="stat-grid">
        <div className="stat-card"><div className="stat-label">Total Pendapatan</div><div className="stat-value">{stats ? rupiah(stats.revenue) : '…'}</div></div>
        <div className="stat-card"><div className="stat-label">Total Transaksi</div><div className="stat-value">{stats ? stats.transactions : '…'}</div></div>
        <div className="stat-card"><div className="stat-label">Total Stok</div><div className="stat-value">{stats ? stats.stock : '…'}</div></div>
      </div>
    </Layout>
  );
}
