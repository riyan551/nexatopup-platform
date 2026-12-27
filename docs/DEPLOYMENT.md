# Panduan Deployment Production (VPS Ubuntu + Nginx + PM2)

## 1. Persiapan Server
- Ubuntu 22.04 / 24.04 LTS
- Minimal 2 vCPU, 2 GB RAM, 20 GB SSD
- Domain dengan SSL/HTTPS (wajib untuk webhook Tripay & Digiflazz)
- Node.js 22 LTS, PostgreSQL 16, Nginx, PM2

## 2. Setup Environment Variables
Buat file `.env` di root project (berdasarkan `.env.example`):

\`\`\`env
DATABASE_URL="postgresql://topup_user:STRONG_DB_PASSWORD@127.0.0.1:5432/topup_db?schema=public"
NEXT_PUBLIC_APP_URL="https://domainanda.com"
NODE_ENV="production"

JWT_SECRET="<openssl rand -hex 32>"
CONFIG_ENCRYPTION_KEY="<openssl rand -hex 32>"
CRON_SECRET="<openssl rand -hex 24>"
SETUP_TOKEN="<token-sekali-pakai-untuk-buka-/setup>"
\`\`\`

> **Penting:** Simpan cadangan `CONFIG_ENCRYPTION_KEY` secara aman. Jika kunci ini hilang atau diganti, API key terenkripsi di database perlu dimasukkan ulang melalui panel admin.

## 3. Build & Migrasi Database
\`\`\`bash
npm ci
npm run db:generate
npm run db:deploy
npm run db:seed
npm run build
\`\`\`

## 4. Jalankan dengan PM2 (Web App + Automation Worker)
\`\`\`bash
pm2 start npm --name "nexatopup-web" -- start
pm2 start npm --name "nexatopup-worker" -- run worker
pm2 save
pm2 startup
\`\`\`

Sebagai alternatif worker, Anda juga bisa memanggil cron endpoint setiap menit:
\`\`\`bash
* * * * * curl -fsS -X POST https://domainanda.com/api/cron/run -H "x-cron-secret: YOUR_CRON_SECRET" > /dev/null
\`\`\`

## 5. Reverse Proxy Nginx + Certbot SSL
\`\`\`nginx
server {
    server_name domainanda.com;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }
}
\`\`\`

Aktifkan HTTPS:
\`\`\`bash
sudo certbot --nginx -d domainanda.com
\`\`\`

## 6. Checklist Go-Live
1. Buka `https://domainanda.com/setup` menggunakan `SETUP_TOKEN`, buat akun Super Admin pertama.
2. Hapus/kosongkan `SETUP_TOKEN` di `.env` setelah setup selesai.
3. Login ke `/admin/settings/api`, masukkan kredensial **Sandbox**, uji transaksi penuh.
4. Setelah lolos uji Sandbox, ganti ke **Production**, whitelist IP VPS di Digiflazz, dan daftarkan Webhook URL di Tripay & Digiflazz.
5. Aktifkan backup otomatis PostgreSQL harian (`pg_dump`).
