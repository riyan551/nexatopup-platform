# NexaTopup — Automated Game Top-Up Platform

Platform top-up game otomatis modern, responsif, dan aman yang siap digunakan secara production dengan arsitektur **Next.js (App Router) + TypeScript + Tailwind CSS + PostgreSQL + Prisma**, terintegrasi dengan **Digiflazz API** (supplier produk digital) dan **Tripay API** (payment gateway).

## Fitur Utama

### 1. Website Pelanggan (Customer Storefront)
- Desain premium **Dark Navy / Hitam / Putih / Electric Blue** dengan **Dark Mode & Light Mode**.
- Banner promosi, filter kategori dinamis, pencarian game, dan bagian promo unggulan.
- Alur pembelian 4 langkah lengkap (`User ID` + `Zone ID` jika dibutuhkan, pilihan nominal, metode pembayaran QRIS/VA/E-Wallet/Retail dengan kalkulasi biaya otomatis, kontak WA/Email & kode promo).
- Halaman invoice live dengan **QR Code pembayaran**, **nomor Virtual Account + tombol salin**, countdown timer, progress status transaksi, dan auto-refresh.
- Halaman **Riwayat & Lacak Transaksi** berdasarkan invoice, nomor WhatsApp, atau email.
- **Maintenance mode** dinamis dari panel admin.

### 2. Dashboard Administrator (`/admin`)
- **Setup Awal Aman (`/setup`)**: tidak ada password admin default yang tertanam di source code.
- **Overview**: KPI real-time dari database (total transaksi, pendapatan, keuntungan, sukses, pending, gagal), grafik penjualan & keuntungan 14 hari, status koneksi API, dan transaksi terbaru.
- **Manajemen Produk**: sinkronisasi otomatis dari Digiflazz, tambah produk manual, ubah status aktif/nonaktif, produk unggulan, serta filter/pencarian.
- **Manajemen Transaksi**: pencarian invoice, filter status/tanggal/game, inspeksi JSON respons Tripay & Digiflazz, cek pembayaran Tripay, **retry aman dengan `ref_id` konsisten**, dan refund.
- **Manajemen Pembayaran**: sinkronisasi channel pembayaran Tripay, toggle channel, riwayat invoice & callback.
- **Pengaturan Harga**: margin persentase, nominal tetap, pembulatan (`UP_100`, `UP_500`, `UP_1000`), override per kategori, dan kalkulasi ulang massal.
- **Promo & Voucher**, **Pengguna & RBAC Administrator**, **Pengaturan Website**, **Audit & Logs** (audit admin, log API, sync log, callback Digiflazz, notifikasi, dan antrean background job).
- **Pengaturan API (`/admin/settings/api`)**: Digiflazz, Tripay, dan WhatsApp **sengaja dikosongkan** secara default. Anda dapat memasukkannya manual kapan saja dengan penyimpanan terenkripsi **AES-256-GCM**, toggle **Sandbox / Production**, tombol **Uji Koneksi**, dan URL Webhook siap salin.

### 3. Keamanan & Automation Engine
- Password hashing menggunakan **bcrypt (cost 12)**.
- Autentikasi JWT dengan **HttpOnly cookie**, validasi **Origin/CSRF**, **rate limiting**, dan **RBAC**.
- Validasi **Tripay HMAC-SHA256** (`X-Callback-Signature`) & **Digiflazz HMAC-SHA1** (`X-Hub-Signature`).
- **Idempotency** pada webhook, transaksi, dan retry (`supplier_ref_id` konsisten) untuk mencegah double top-up.
- **Hard Guard**: transaksi tidak pernah dikirim ke Digiflazz sebelum `payment_verified_at` terisi dari callback/cek status terverifikasi.
- Background job queue berbasis PostgreSQL (`src/workers/automation-worker.ts` + endpoint `/api/cron/run`).

## Instalasi Lokal (Development)

### 1. Prasyarat
- Node.js 20+ (direkomendasikan 22 LTS)
- PostgreSQL 15/16 (atau Docker)

### 2. Clone & Install Dependensi
\`\`\`bash
npm install
cp .env.example .env
\`\`\`

Generate secret acak untuk `.env`:
\`\`\`bash
openssl rand -hex 32   # isi ke JWT_SECRET
openssl rand -hex 32   # isi ke CONFIG_ENCRYPTION_KEY (wajib 64 hex karakter!)
openssl rand -hex 24   # isi ke CRON_SECRET
\`\`\`

### 3. Jalankan PostgreSQL
\`\`\`bash
docker compose up -d
\`\`\`

### 4. Migrasi & Seed Database
\`\`\`bash
npm run db:generate
npm run db:migrate
npm run db:seed
\`\`\`

> Catatan: `db:seed` **tidak** membuat transaksi palsu, **tidak** membuat password admin default, dan membiarkan API Digiflazz/Tripay/WhatsApp **kosong** agar aman.

### 5. Jalankan Aplikasi & Worker
\`\`\`bash
npm run dev
# Terminal terpisah (opsional saat development untuk automation queue):
npm run worker
\`\`\`

Buka browser ke:
- **Customer Website**: `http://localhost:3000`
- **Setup Admin Pertama**: `http://localhost:3000/setup`
- **Admin Dashboard**: `http://localhost:3000/admin`

## Pengujian Otomatis
\`\`\`bash
npm run test:e2e
\`\`\`

## Dokumentasi Lanjutan
- [Panduan Konfigurasi API Digiflazz & Tripay](docs/API_CONFIG.md)
- [Panduan Deployment VPS / Cloud](docs/DEPLOYMENT.md)
