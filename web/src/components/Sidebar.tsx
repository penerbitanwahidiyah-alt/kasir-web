import { NavLink, useNavigate } from 'react-router-dom';
import { supabase } from '@/lib/supabase';
import type { Role } from '../lib/auth';
import { icon } from '../lib/icons';

const links = [
  { to: '/dashboard', label: 'Dashboard', icon: icon(<><rect x="3" y="3" width="7" height="7" /><rect x="14" y="3" width="7" height="7" /><rect x="14" y="14" width="7" height="7" /><rect x="3" y="14" width="7" height="7" /></>) },
  { to: '/pos', label: 'Kasir (POS)', icon: icon(<><rect x="2" y="3" width="20" height="14" rx="2" /><path d="M8 21h8M12 17v4" /></>) },
  { to: '/transactions', label: 'Transaksi', icon: icon(<><path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z" /><polyline points="14 2 14 8 20 8" /><line x1="16" y1="13" x2="8" y2="13" /><line x1="16" y1="17" x2="8" y2="17" /></>) },
  { to: '/products', label: 'Produk', icon: icon(<><path d="M6 2L3 6v14a2 2 0 002 2h14a2 2 0 002-2V6l-3-4z" /><line x1="3" y1="6" x2="21" y2="6" /><path d="M16 10a4 4 0 01-8 0" /></>) },
  { to: '/inventory', label: 'Inventori', icon: icon(<path d="M21 16V8a2 2 0 00-1-1.73l-7-4a2 2 0 00-2 0l-7 4A2 2 0 003 8v8a2 2 0 001 1.73l7 4a2 2 0 002 0l7-4A2 2 0 0021 16z" />) },
  { to: '/categories', label: 'Kategori', icon: icon(<path d="M4 6h16M4 12h16M4 18h7" />) },
  { to: '/organizations', label: 'Organisasi', icon: icon(<><path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M23 21v-2a4 4 0 00-3-3.87M16 3.13a4 4 0 010 7.75" /></>) },
  { to: '/audit-logs', label: 'Audit Log', icon: icon(<><path d="M12 8v4l3 2" /><circle cx="12" cy="12" r="10" /><path d="M12 2v2M22 12h-2" /></>) },
  { to: '/users', label: 'Pengguna', icon: icon(<><path d="M16 21v-2a4 4 0 00-4-4H6a4 4 0 00-4 4v2" /><circle cx="9" cy="7" r="4" /><line x1="19" y1="8" x2="19" y2="14" /><line x1="22" y1="11" x2="16" y2="11" /></>) },
];

const superOnly = new Set(['/organizations', '/users']);
const manageOnly = new Set(['/audit-logs']);
const roleLabel: Record<Role, string> = { super_admin: 'Super Admin', admin: 'Admin', cashier: 'Kasir' };

type Props = { open: boolean; isSuperAdmin: boolean; role: Role; email: string };

export default function Sidebar({ open, isSuperAdmin, role, email }: Props) {
  const navigate = useNavigate();
  const canManage = role === 'admin' || role === 'super_admin';

  const logout = async () => {
    await supabase.auth.signOut();
    navigate('/');
  };

  return (
    <aside id="sidebar" className={`sidebar${open ? ' open' : ''}`} aria-label="Navigasi utama" data-lenis-prevent>
      <div className="sidebar-brand">
        <div className="logo-mark">
          <img src="/logo-wahidiyah-store.png" alt="Logo Wahidiyah Store" />
        </div>
        <div className="brand-text">
          <span className="brand-name">Wahidiyah Store</span>
          <span className="brand-sub">Kasir &amp; Inventori</span>
        </div>
      </div>
      <ul className="sidebar-list">
{links
  .filter(l =>
    (isSuperAdmin || !superOnly.has(l.to)) &&
    (canManage || !manageOnly.has(l.to))
  )
  .map(l => (
    <li key={l.to}>
      <NavLink
        to={l.to}
        title={l.label}
        className={({ isActive }) =>
          isActive ? 'sidebar-link active' : 'sidebar-link'
        }
      >
        {l.icon}
        <span className="nav-label">{l.label}</span>
      </NavLink>
    </li>
  ))}
      </ul>
      <div className="sidebar-user">
        <div className="avatar" aria-hidden="true">{email.slice(0, 2).toUpperCase()}</div>
        <div className="user-text">
          <span className="user-role">{roleLabel[role]}</span>
          <span className="user-email" title={email}>{email}</span>
        </div>
        <button className="icon-btn" onClick={logout} aria-label="Keluar" title="Keluar">
          {icon(<><path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4" /><polyline points="16 17 21 12 16 7" /><line x1="21" y1="12" x2="9" y2="12" /></>)}
        </button>
      </div>
    </aside>
  );
}
