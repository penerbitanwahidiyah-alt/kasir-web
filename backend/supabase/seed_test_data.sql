-- Seed test data for local testing
-- PERINGATAN: file ini MENGHAPUS semua organisasi, produk, profil, transaksi, dan riwayat stok.
-- Hanya untuk database kosong. Otomatis batal jika organisasi, profil, produk, atau transaksi sudah ada.
-- Untuk mengulang seed di database pengembangan, kosongkan tabelnya secara manual dulu.
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM public.profiles)
     OR EXISTS (SELECT 1 FROM public.products)
     OR EXISTS (SELECT 1 FROM public.organizations)
     OR EXISTS (SELECT 1 FROM public.transactions) THEN
    RAISE EXCEPTION 'Seed dibatalkan: database sudah berisi data (profiles/products/organizations/transactions).';
  END IF;
END $$;

-- Reset tables to a clean state
TRUNCATE TABLE public.products,
          public.categories,
          public.profiles,
          public.organizations RESTART IDENTITY CASCADE;

-- Organizations
INSERT INTO public.organizations (id, name) VALUES
  ('00000000-0000-0000-0000-000000000001', 'BTWP'),
  ('00000000-0000-0000-0000-000000000002', 'BUWP')
ON CONFLICT (id) DO NOTHING;

-- Profiles (users)
INSERT INTO public.profiles (id, email, role, organization_id) VALUES
  ('11111111-1111-1111-1111-111111111111', 'superadmin@example.com', 'super_admin', NULL),
  ('22222222-2222-2222-2222-222222222222', 'admin_btwp@example.com', 'admin', '00000000-0000-0000-0000-000000000001'),
  ('33333333-3333-3333-3333-333333333333', 'admin_buwp@example.com', 'admin', '00000000-0000-0000-0000-000000000002'),
  ('44444444-4444-4444-4444-444444444444', 'cashier_btwp@example.com', 'cashier', '00000000-0000-0000-0000-000000000001')
ON CONFLICT (id) DO NOTHING;

-- Categories
INSERT INTO public.categories (id, organization_id, name) VALUES
  ('55555555-5555-5555-5555-555555555555', '00000000-0000-0000-0000-000000000001', 'Makanan'),
  ('66666666-6666-6666-6666-666666666666', '00000000-0000-0000-0000-000000000002', 'Minuman')
ON CONFLICT (id) DO NOTHING;

-- Products
INSERT INTO public.products (id, organization_id, category_id, name, sku, price, stock, active) VALUES
  ('77777777-7777-7777-7777-777777777777', '00000000-0000-0000-0000-000000000001', '55555555-5555-5555-5555-555555555555', 'Nasi Goreng', 'NG001', 15000, 100, true),
  ('88888888-8888-8888-8888-888888888888', '00000000-0000-0000-0000-000000000002', '66666666-6666-6666-6666-666666666666', 'Es Teh', 'ET001', 5000, 200, true);

-- Ensure RLS is active (run after migrations)
SET row_security = ON;
