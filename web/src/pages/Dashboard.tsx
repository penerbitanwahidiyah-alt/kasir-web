
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '@/lib/supabase';
import { rupiah } from '../lib/format';
import { useAuth } from '../lib/auth';
import Layout from '../components/Layout';
import { arrowGlyph, bagGlyph, boxGlyph, gridGlyph, infoGlyph, plusGlyph, receiptGlyph, trendGlyph } from '../lib/icons';

type Stats = {
  revenue: number;
  transactions: number;
  stock: number;
};

export default function Dashboard() {
  const { session, role } = useAuth();
  const [stats, setStats] = useState<Stats | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    supabase.rpc('dashboard_stats').then(({ data, error }) => {
      if (!active) return;

      if (error) {
        setError(error.message);
        return;
      }

      const row = (data as Stats[] | null)?.[0];

      setStats({
        revenue: Number(row?.revenue ?? 0),
        transactions: Number(row?.transactions ?? 0),
        stock: Number(row?.stock ?? 0),
      });
    });

    return () => {
      active = false;
    };
  }, []);

  const displayName = session.user.email?.split('@')[0] || 'Pengguna';

  return (
    <Layout
      title="Dashboard"
      subtitle="Ringkasan aktivitas toko Anda"
    >
      <div className="dashboard-page">
        <section className="dashboard-welcome">
          <div>
            <span className="dashboard-eyebrow">WAHIDIYAH STORE</span>
            <h2>Selamat datang, {displayName}</h2>
            <p>
              Pantau aktivitas penjualan dan persediaan toko
              Anda melalui dashboard ini.
            </p>
          </div>

          <Link to="/pos" className="dashboard-main-action">
            {plusGlyph} Transaksi Baru
          </Link>
        </section>

        {error && (
          <div className="alert alert-error" role="alert">
            {error}
          </div>
        )}

        <section className="dashboard-stats">
          <article className="dashboard-stat dashboard-stat-featured">
            <div className="dashboard-stat-top">
              <span>Total Pendapatan</span>
              <span className="dashboard-stat-icon">Rp</span>
            </div>
            <strong>{stats ? rupiah(stats.revenue) : 'Memuat...'}</strong>
            <small>Akumulasi pendapatan tercatat</small>
          </article>

          <article className="dashboard-stat">
            <div className="dashboard-stat-top">
              <span>Total Transaksi</span>
              <span className="dashboard-stat-icon">{trendGlyph}</span>
            </div>
            <strong>{stats ? stats.transactions.toLocaleString('id-ID') : '...'}</strong>
            <small>Jumlah transaksi tercatat</small>
          </article>

          <article className="dashboard-stat">
            <div className="dashboard-stat-top">
              <span>Total Stok</span>
              <span className="dashboard-stat-icon">{gridGlyph}</span>
            </div>
            <strong>{stats ? stats.stock.toLocaleString('id-ID') : '...'}</strong>
            <small>Total unit persediaan barang</small>
          </article>
        </section>

        <section className="dashboard-content-grid">
          <div className="dashboard-panel dashboard-quick-panel">
            <div className="dashboard-panel-heading">
              <div>
                <h3>Akses Cepat</h3>
                <p>Pilih menu untuk mulai bekerja</p>
              </div>
            </div>

            <div className="dashboard-quick-grid">
              <Link to="/pos" className="dashboard-quick-card">
                <span className="dashboard-quick-icon">{plusGlyph}</span>
                <strong>Kasir / POS</strong>
                <small>Mulai transaksi penjualan</small>
                <span className="dashboard-quick-arrow">{arrowGlyph}</span>
              </Link>

              <Link to="/products" className="dashboard-quick-card">
                <span className="dashboard-quick-icon">{bagGlyph}</span>
                <strong>Produk</strong>
                <small>Kelola daftar produk</small>
                <span className="dashboard-quick-arrow">{arrowGlyph}</span>
              </Link>

              <Link to="/inventory" className="dashboard-quick-card">
                <span className="dashboard-quick-icon">{boxGlyph}</span>
                <strong>Persediaan</strong>
                <small>Pantau dan sesuaikan stok</small>
                <span className="dashboard-quick-arrow">{arrowGlyph}</span>
              </Link>

              <Link to="/transactions" className="dashboard-quick-card">
                <span className="dashboard-quick-icon">{receiptGlyph}</span>
                <strong>Riwayat Transaksi</strong>
                <small>Lihat catatan penjualan</small>
                <span className="dashboard-quick-arrow">{arrowGlyph}</span>
              </Link>
            </div>
          </div>

          <div className="dashboard-panel dashboard-info-panel">
            <div className="dashboard-panel-heading">
              <div>
                <h3>Informasi Akun</h3>
                <p>Informasi akses saat ini</p>
              </div>
            </div>

            <div className="dashboard-account">
              <div className="dashboard-avatar">
                {displayName.charAt(0).toUpperCase()}
              </div>
              <div>
                <strong>{session.user.email}</strong>
                <span>{role === 'super_admin' ? 'Super Admin' : role === 'admin' ? 'Admin Organisasi' : 'Kasir'}</span>
              </div>
            </div>

            <div className="dashboard-info-row">
              <span>Status akun</span>
              <span className="dashboard-status">
                <i /> Aktif
              </span>
            </div>

            <div className="dashboard-info-row">
              <span>Hak akses</span>
              <strong>
                {role === 'super_admin'
                  ? 'Semua organisasi'
                  : role === 'admin'
                    ? 'Organisasi sendiri'
                    : 'Kasir'}
              </strong>
            </div>

            {role !== 'cashier' && (
              <Link to="/users" className="dashboard-manage-link">
                Kelola pengguna {arrowGlyph}
              </Link>
            )}
          </div>
        </section>

        <section className="dashboard-bottom-note">
          <div className="dashboard-note-icon">{infoGlyph}</div>
          <div>
            <strong>Kelola toko dengan lebih teratur</strong>
            <p>
              Gunakan menu di samping untuk mengakses seluruh
              fitur sesuai hak akses akun Anda.
            </p>
          </div>
        </section>
      </div>
    </Layout>
  );
}
