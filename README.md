# Wahidiyah Store

Sistem Point-of-Sale (POS) lengkap dengan manajemen inventori, keuangan, dan pelaporan untuk dua organisasi: **BTWP** dan **BUWP**.

## Stack Teknologi

| Layer | Teknologi |
|-------|-----------|
| Web Frontend | React 18 + TypeScript + Vite + CSS biasa (`web/src/styles/global.css`) |
| Mobile | Belum ada (rencana: React Native + Expo) |
| Backend | Supabase (Auth, PostgreSQL, Edge Functions, Storage) |
| Deployment | Vercel (web) · Supabase (backend) |

---

## Prasyarat

Pastikan sudah terinstall:

- **Node.js** v20 atau lebih baru → [nodejs.org](https://nodejs.org)
- **npm** v10+ (sudah termasuk bersama Node.js)
- Akun/proyek **Supabase** (dikelola melalui Web Dashboard, tanpa perlu Supabase CLI)

---

## ⚠️ Catatan Folder OneDrive (Windows)

Jika proyek disimpan di dalam folder OneDrive, proses `npm install` kadang bisa terblokir oleh sinkronisasi OneDrive (`EPERM: operation not permitted`). Jika mengalami hal tersebut:
1. Pause sinkronisasi OneDrive sementara, atau
2. Pindahkan folder proyek ke luar OneDrive (misalnya `C:\Projects\kasir`).

---

## Struktur Proyek

```text
kasir/
├── web/                  # Aplikasi web (React + TypeScript + Vite)
│   ├── src/
│   │   ├── pages/        # Halaman: Login, Dashboard, POS, Inventory, dsb.
│   │   ├── App.tsx
│   │   ├── main.tsx
│   │   └── vite-env.d.ts
│   ├── index.html
│   ├── vite.config.ts
│   ├── tsconfig.json
│   ├── package.json
│   ├── .env
│   └── .env.example
├── mobile/               # Aplikasi kasir Android (React Native + Expo), lihat mobile/README.md
├── backend/              # Skema SQL (satu file) dan Edge Function Supabase
├── docs/                 # Panduan deployment (DEPLOYMENT_GUIDE.md)
├── .env                  # Template/salinan env di root
├── .env.example
├── package.json          # Root workspace config
└── README.md
```

---

## Instalasi

Dari root proyek (`kasir/`):

```bash
npm install
```

---

## Environment Variables

Aplikasi web membaca environment variable dari `web/.env` (lihat template di `web/.env.example`):

```env
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key
```

> File `.env` sudah masuk `.gitignore` dan tidak akan ter-commit.

---

## Menjalankan Aplikasi

### Frontend (Web Development)

Dari root proyek (`kasir/`):

```bash
npm run dev
```

Atau dari dalam folder `web/`:

```bash
cd web
npm run dev
```

Aplikasi akan berjalan di: **http://localhost:5173**

### Production Build

Dari root proyek (`kasir/`):

```bash
npm run build
```

Hasil build akan tersimpan di folder `dist/`.

### Type Check (TypeScript)

```bash
npx tsc -p web/tsconfig.json --noEmit
```

---

## Backend (Supabase Web Dashboard)

Backend menggunakan Supabase Cloud sepenuhnya — tidak ada server Node.js maupun Supabase CLI yang perlu diinstall.

1. Buka **Dashboard Supabase → SQL Editor → New Query**.
2. Copy-paste seluruh isi [manual_full_migration.sql](backend/supabase/manual_full_migration.sql) lalu klik **Run**.
   Ini **satu-satunya file skema**: tabel, RLS per organisasi/role, dan fungsi RPC yang aman. File ini aman dijalankan
   ulang kapan pun (untuk setup baru maupun memperbarui database yang sudah ada) dan tidak menghapus data.
3. Buat akun **super admin pertama**: tambahkan user di **Authentication → Users → Add user**, lalu jalankan di SQL Editor
   (contoh lengkap ada di komentar bagian atas `manual_full_migration.sql`):
   ```sql
   insert into public.profiles (id, email, role)
   select id, email, 'super_admin' from auth.users where email = 'emailmu@contoh.com'
   on conflict (id) do update set role = 'super_admin';
   ```
4. Deploy Edge Function `create-user` agar super admin bisa menambah akun dari menu **Pengguna**
   (lihat [Deployment Guide](docs/DEPLOYMENT_GUIDE.md), bagian Edge Function).
5. *(Opsional, hanya DB kosong)* Jalankan [seed_test_data.sql](backend/supabase/seed_test_data.sql) untuk mengisi data contoh.
   Akun di seed hanya baris `profiles` tanpa password, jadi tidak bisa dipakai login.
6. Isi `VITE_SUPABASE_URL` dan `VITE_SUPABASE_ANON_KEY` pada `web/.env` sesuai kredensial proyek Supabase Anda.

---

## Halaman yang Tersedia

| Halaman | Path |
|---------|------|
| Login | `/` |
| Dashboard | `/dashboard` |
| POS (Kasir) | `/pos` |
| Produk | `/products` |
| Kategori | `/categories` |
| Inventori | `/inventory` |
| Riwayat Transaksi | `/transactions` |
| Organisasi | `/organizations` (super admin) |
| Pengguna | `/users` (super admin) |

---

## Troubleshooting

### `EPERM: operation not permitted` saat `npm install`
**Penyebab:** OneDrive mengunci file saat sinkronisasi.  
**Solusi:** Pause OneDrive sync sementara, lalu jalankan ulang `npm install` (atau pindahkan proyek ke luar OneDrive).

### `Property 'env' does not exist on type 'ImportMeta'`
**Penyebab:** Type definition Vite belum terbaca oleh TypeScript.  
**Solusi:** Pastikan file `web/src/vite-env.d.ts` berisi `/// <reference types="vite/client" />` dan `web/tsconfig.json` mengarah ke `src`.

---

## Dokumentasi Tambahan

- [Deployment Guide](docs/DEPLOYMENT_GUIDE.md)
