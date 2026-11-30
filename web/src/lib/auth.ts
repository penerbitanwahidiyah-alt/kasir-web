import { useOutletContext } from 'react-router-dom';
import type { Session } from '@supabase/supabase-js';

export type Role = 'super_admin' | 'admin' | 'cashier';

export type AuthContext = {
  session: Session;
  role: Role;
  organizationId: string | null;
  /** Boleh menambah/mengubah produk, kategori, dan stok (admin organisasi atau super admin). */
  canManage: boolean;
  isSuperAdmin: boolean;
};

// Ini hanya untuk tampilan. Pengamannya tetap RLS dan fungsi RPC di database.
export const useAuth = () => useOutletContext<AuthContext>();
