# Wahidiyah Kasir (Mobile)

Aplikasi kasir Android (React Native + Expo) untuk Wahidiyah Store. Memakai backend Supabase yang sama dengan aplikasi web.

**Cakupan:** login, kasir (POS), riwayat transaksi, struk, dan cetak struk lewat printer termal Bluetooth.
Tidak ada: scan barcode, mode offline, manajemen produk/pengguna (itu tetap lewat web).

## Cara kerja singkat

- Login memakai akun Supabase yang sama dengan web. Hak akses diatur RLS di database, bukan di aplikasi.
- Transaksi dibuat lewat fungsi database `create_transaction`. Aplikasi **hanya mengirim produk dan jumlah**; harga, total, kembalian, dan pengurangan stok dihitung server.
- Aplikasi hanya memakai **anon key**. Jangan pernah menaruh `service_role` key di sini.
- Aplikasi kasir terikat ke satu organisasi (`profiles.organization_id`). Super admin memilih organisasi dulu di halaman kasir; satu transaksi selalu untuk satu organisasi.

## Prasyarat

- Node.js 20+ dan npm
- Backend Supabase sudah memakai `backend/supabase/manual_full_migration.sql` (berisi `create_transaction` dan aturan RLS)
- Untuk cetak Bluetooth: ponsel **Android** dan printer termal ESC/POS (Bluetooth klasik/SPP)

## Menjalankan

```bash
cd mobile
npm install
cp .env.example .env      # Windows: copy .env.example .env
# isi EXPO_PUBLIC_SUPABASE_URL dan EXPO_PUBLIC_SUPABASE_ANON_KEY (sama dengan web/.env)
```

**Cetak Bluetooth tidak jalan di Expo Go.** Modul Bluetooth adalah kode native, jadi butuh *development build*:

```bash
# Opsi A: build di komputer sendiri (butuh Android Studio + SDK, ponsel terhubung USB / emulator)
npx expo run:android

# Opsi B: build di cloud Expo (butuh akun Expo gratis), hasilnya APK untuk dipasang di ponsel
npm install -g eas-cli
eas login
eas build --profile development --platform android
```

Lalu jalankan `npx expo start --dev-client` dan buka aplikasinya di ponsel.

Kalau hanya ingin mencoba login, kasir, dan riwayat tanpa printer, `npx expo start` + Expo Go sudah cukup; tombol cetak otomatis nonaktif di luar build Android.

APK siap bagikan: `eas build --profile preview --platform android`.

## Memasang printer

1. Nyalakan printer, lalu **pasangkan (pair)** dari *Pengaturan → Bluetooth* Android (PIN umumnya `0000` atau `1234`).
2. Di aplikasi: tab **Pengaturan → Cari printer terpasang → pilih printer**.
3. Pilih lebar kertas (58 mm = 32 karakter, 80 mm = 48 karakter).
4. Tekan **Cetak halaman tes** untuk memastikan.

Struk dicetak dari layar struk (otomatis terbuka setelah transaksi, atau dari tab Riwayat). Tersedia juga **Bagikan sebagai teks** (WhatsApp, dll).

Struk memakai teks ASCII saja (aksen dibuang) karena printer termal murah tidak punya font lengkap.

## Skrip

| Perintah | Fungsi |
|---|---|
| `npm test` | Tes logika murni (format, keranjang, ESC/POS) |
| `npm run typecheck` | Pemeriksaan tipe TypeScript |
| `npm start` | Server pengembangan Expo |
| `npm run android` | Build + jalankan di Android |

## Catatan teknis

- Sesi login disimpan di AsyncStorage dan diperbarui otomatis (cadangan Android dimatikan lewat `allowBackup: false`).
- Jika koneksi putus saat membayar, hasilnya tidak diketahui: aplikasi meminta kasir mengecek tab Riwayat sebelum mengulang, supaya penjualan tidak tercatat dua kali.
- Daftar produk dibaca per 1000 baris sampai habis (batas PostgREST).
- Pustaka printer: `react-native-bluetooth-classic` (versi rc yang mendukung React Native baru). Hanya Android; iOS tidak mendukung Bluetooth klasik/SPP untuk printer seperti ini.
- Ikon aplikasi masih placeholder bawaan Expo; ganti `assets/icon.png`, `adaptive-icon.png`, `splash-icon.png`.
