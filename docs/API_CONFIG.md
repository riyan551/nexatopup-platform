# Panduan Konfigurasi API (Digiflazz, Tripay & WhatsApp)

Secara default seluruh kredensial API dikosongkan. Semua key yang Anda simpan di **Dashboard Admin → Pengaturan API** dienkripsi menggunakan **AES-256-GCM** dengan `CONFIG_ENCRYPTION_KEY` dan tidak pernah dikirim ulang dalam bentuk plaintext ke browser.

---

## 1. Integrasi Digiflazz (Supplier Produk Digital)

1. Login ke dashboard buyer [Digiflazz](https://member.digiflazz.com/).
2. Buka menu **Atur Koneksi → API**.
3. Catat:
   - **Username**
   - **Development Key** (untuk mode `SANDBOX`) atau **Production Key** (untuk mode `PRODUCTION`)
4. Daftarkan **IP VPS** Anda pada Whitelist IP Digiflazz (wajib untuk transaksi production).
5. Atur **Webhook URL**:
   - URL: `https://domainanda.com/api/webhooks/digiflazz`
   - Buat **Webhook Secret** acak dan masukkan nilai yang sama di panel admin.
6. Di **Dashboard Admin → Pengaturan API → Digiflazz**:
   - Pilih mode (`SANDBOX` untuk testing atau `PRODUCTION` untuk live).
   - Aktifkan switch **Aktif**.
   - Masukkan `Username`, `API Key`, dan `Webhook Secret`.
   - Klik **Simpan Terenkripsi** lalu klik **Uji Koneksi** (mengecek saldo deposit via `POST /v1/cek-saldo`).
7. Buka **Produk & Game → Sinkronisasi Digiflazz** untuk menarik seluruh katalog & harga terbaru.

### Referensi Signature Resmi Digiflazz
- Price List: `md5(username + apiKey + "pricelist")`
- Cek Saldo: `md5(username + apiKey + "depo")`
- Transaksi / Cek Status: `md5(username + apiKey + ref_id)`
- Webhook Verifikasi: header `X-Hub-Signature: sha1=<hmac_sha1(rawBody, webhookSecret)>`

---

## 2. Integrasi Tripay (Payment Gateway)

1. Login ke dashboard [Tripay](https://tripay.co.id/).
2. Untuk pengujian (`SANDBOX`), buka **API & Integrasi → Simulator → Merchant → Detail**.
   Untuk transaksi nyata (`PRODUCTION`), buka **Merchant → Opsi → Edit**.
3. Catat:
   - **Merchant Code**
   - **API Key**
   - **Private Key**
4. Aktifkan channel pembayaran (QRIS, Virtual Account, E-Wallet, Convenience Store) di dashboard Tripay.
5. Daftarkan **Callback URL**:
   - URL: `https://domainanda.com/api/webhooks/tripay`
6. Di **Dashboard Admin → Pengaturan API → Tripay**:
   - Pilih mode `SANDBOX` atau `PRODUCTION`.
   - Aktifkan switch **Aktif**.
   - Masukkan `Merchant Code`, `API Key`, dan `Private Key`.
   - Klik **Simpan Terenkripsi** lalu **Uji Koneksi**.
7. Buka **Pembayaran → Sinkronisasi Channel Tripay** untuk memuat daftar channel & fee live sesuai akun Tripay Anda.

### Referensi Signature Resmi Tripay
- Buat Transaksi: `hmac_sha256(merchantCode + merchantRef + amount, privateKey)`
- Verifikasi Callback: header `X-Callback-Event: payment_status` dan `X-Callback-Signature: hmac_sha256(rawBody, privateKey)`

---

## 3. Integrasi WhatsApp API (Opsional)

1. Gunakan provider WhatsApp resmi atau gateway API pihak ketiga yang sah (misalnya Fonnte atau endpoint HTTP JSON Anda).
2. Di **Dashboard Admin → Pengaturan API → WhatsApp**:
   - Masukkan `Endpoint URL` dan `API Token`.
   - Pilih format payload (`FONNTE` atau `GENERIC`).
   - Aktifkan switch dan simpan.
3. Jika dinonaktifkan atau belum diisi, sistem otomatis mencatat notifikasi dengan status `SKIPPED` tanpa menggagalkan transaksi.
