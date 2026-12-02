import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import AppShell from './components/AppShell';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import POS from './pages/POS';
import TransactionHistory from './pages/TransactionHistory';
import ProductList from './pages/ProductList';
import InventoryList from './pages/InventoryList';
import CategoryList from './pages/CategoryList';
import OrganizationList from './pages/OrganizationList';
import UserList from './pages/UserList';
import SetupPassword from './pages/SetupPassword';
import ResetPassword from './pages/ResetPassword';
import AuditLog from './pages/AuditLog';

// Form tambah/ubah berupa modal di halaman daftar, jadi tidak ada route create/edit.
export default function App() {
  return (
    <Router>
      <Routes>
        <Route path="/" element={<Login />} />
        <Route path="/setup-password" element={<SetupPassword />} />
        <Route path="/reset-password" element={<ResetPassword />} />
        <Route element={<AppShell />}>
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/pos" element={<POS />} />
          <Route path="/transactions" element={<TransactionHistory />} />
          <Route path="/products" element={<ProductList />} />
          <Route path="/inventory" element={<InventoryList />} />
          <Route path="/categories" element={<CategoryList />} />
          <Route path="/organizations" element={<OrganizationList />} />
          <Route path="/audit-logs" element={<AuditLog />} />
          <Route path="/users" element={<UserList />} />
        </Route>
      </Routes>
    </Router>
  );
}
