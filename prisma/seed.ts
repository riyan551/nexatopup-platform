import { PrismaClient, ApiProvider, ApiMode, MarginType, RoundingMode, FeePaidBy } from "@prisma/client";

const prisma = new PrismaClient();

const PERMISSIONS = [
  { code: "dashboard.view", name: "Lihat Dashboard", group: "Dashboard" },
  { code: "products.view", name: "Lihat Produk", group: "Produk" },
  { code: "products.manage", name: "Kelola & Sinkronisasi Produk", group: "Produk" },
  { code: "pricing.manage", name: "Kelola Harga & Margin", group: "Harga" },
  { code: "transactions.view", name: "Lihat Transaksi", group: "Transaksi" },
  { code: "transactions.manage", name: "Kelola / Retry Transaksi", group: "Transaksi" },
  { code: "payments.view", name: "Lihat Pembayaran & Callback", group: "Pembayaran" },
  { code: "payments.manage", name: "Kelola Channel Pembayaran", group: "Pembayaran" },
  { code: "users.view", name: "Lihat Pelanggan", group: "Pengguna" },
  { code: "users.manage", name: "Kelola & Blokir Pelanggan", group: "Pengguna" },
  { code: "admins.manage", name: "Kelola Admin & Hak Akses", group: "Pengguna" },
  { code: "promotions.manage", name: "Kelola Promo & Voucher", group: "Promo" },
  { code: "settings.manage", name: "Pengaturan Website", group: "Sistem" },
  { code: "api.manage", name: "Konfigurasi API Digiflazz & Tripay", group: "Sistem" },
  { code: "audit.view", name: "Lihat Audit Log", group: "Sistem" },
  { code: "notifications.view", name: "Lihat Log Notifikasi", group: "Sistem" },
];

const ROLES = [
  {
    code: "SUPER_ADMIN",
    name: "Super Administrator",
    description: "Akses penuh ke seluruh fitur, pengaturan API, dan manajemen administrator.",
    isSystem: true,
    permissionCodes: PERMISSIONS.map((p) => p.code),
  },
  {
    code: "OPERATIONS",
    name: "Operasional",
    description: "Mengelola produk, sinkronisasi supplier, promo, dan memproses ulang transaksi.",
    isSystem: true,
    permissionCodes: [
      "dashboard.view",
      "products.view",
      "products.manage",
      "transactions.view",
      "transactions.manage",
      "promotions.manage",
      "notifications.view",
    ],
  },
  {
    code: "FINANCE",
    name: "Keuangan",
    description: "Mengelola harga, margin, pembayaran masuk, rekonsiliasi, dan laporan.",
    isSystem: true,
    permissionCodes: [
      "dashboard.view",
      "products.view",
      "pricing.manage",
      "transactions.view",
      "payments.view",
      "payments.manage",
      "audit.view",
    ],
  },
  {
    code: "SUPPORT",
    name: "Customer Support",
    description: "Memantau transaksi, status pembayaran, dan membantu pelanggan.",
    isSystem: true,
    permissionCodes: [
      "dashboard.view",
      "transactions.view",
      "payments.view",
      "users.view",
      "notifications.view",
    ],
  },
];

const CATEGORIES = [
  {
    slug: "mobile-legends",
    name: "Mobile Legends: Bang Bang",
    publisher: "Moonton",
    brandMatch: "MOBILE LEGENDS",
    groupType: "GAME",
    imageUrl: "/images/game-ml.jpg",
    bannerUrl: "/images/hero-banner.jpg",
    description: "Top-up Diamond & Weekly Diamond Pass Mobile Legends proses otomatis hitungan detik.",
    guideText: "Buka aplikasi Mobile Legends, ketuk avatar profil di pojok kiri atas. User ID dan Zone ID tertulis dalam format 12345678 (1234).",
    requiresZoneId: true,
    userIdLabel: "User ID",
    zoneIdLabel: "Zone ID",
    userIdPlaceholder: "Contoh: 12345678",
    zoneIdPlaceholder: "Contoh: 2104",
    isFeatured: true,
    sortOrder: 1,
    products: [
      { skuCode: "ML-86", name: "86 Diamonds", costPrice: 19500, sellPrice: 21000, isFeatured: false, sortOrder: 1 },
      { skuCode: "ML-172", name: "172 Diamonds", costPrice: 39000, sellPrice: 41500, isFeatured: true, sortOrder: 2 },
      { skuCode: "ML-257", name: "257 Diamonds", costPrice: 58500, sellPrice: 62000, isFeatured: false, sortOrder: 3 },
      { skuCode: "ML-344", name: "344 Diamonds", costPrice: 78000, sellPrice: 82500, isFeatured: false, sortOrder: 4 },
      { skuCode: "ML-429", name: "429 Diamonds", costPrice: 97000, sellPrice: 102500, isFeatured: false, sortOrder: 5 },
      { skuCode: "ML-WDP", name: "Weekly Diamond Pass", costPrice: 26800, sellPrice: 28500, promoPrice: 27900, isFeatured: true, sortOrder: 6 },
    ],
  },
  {
    slug: "free-fire",
    name: "Free Fire",
    publisher: "Garena",
    brandMatch: "FREE FIRE",
    groupType: "GAME",
    imageUrl: "/images/game-ff.jpg",
    bannerUrl: "/images/hero-banner.jpg",
    description: "Top-up Diamond Free Fire legal, instan, dan harga bersaing 24 jam nonstop.",
    guideText: "Masuk ke dalam game Free Fire, ketuk profil di kiri atas. Salin ID Pemain (angka 8-12 digit) yang tertera di bawah nickname.",
    requiresZoneId: false,
    userIdLabel: "Player ID",
    userIdPlaceholder: "Contoh: 1234567890",
    isFeatured: true,
    sortOrder: 2,
    products: [
      { skuCode: "FF-70", name: "70 Diamonds", costPrice: 9000, sellPrice: 9800, sortOrder: 1 },
      { skuCode: "FF-140", name: "140 Diamonds", costPrice: 18000, sellPrice: 19500, isFeatured: true, sortOrder: 2 },
      { skuCode: "FF-355", name: "355 Diamonds", costPrice: 45500, sellPrice: 48500, sortOrder: 3 },
      { skuCode: "FF-720", name: "720 Diamonds", costPrice: 91000, sellPrice: 96500, isFeatured: true, sortOrder: 4 },
      { skuCode: "FF-MM", name: "Membership Mingguan", costPrice: 27000, sellPrice: 29000, sortOrder: 5 },
    ],
  },
  {
    slug: "pubg-mobile",
    name: "PUBG Mobile",
    publisher: "Tencent Games",
    brandMatch: "PUBG MOBILE",
    groupType: "GAME",
    imageUrl: "/images/game-pubg.jpg",
    bannerUrl: "/images/hero-banner.jpg",
    description: "Top-up Unknown Cash (UC) PUBG Mobile Indonesia & Global langsung masuk ke akun.",
    guideText: "Masuk ke lobby PUBG Mobile, klik foto profil di pojok kiri atas. Salin Character ID Anda di bawah nickname.",
    requiresZoneId: false,
    userIdLabel: "Character ID",
    userIdPlaceholder: "Contoh: 5123456789",
    isFeatured: true,
    sortOrder: 3,
    products: [
      { skuCode: "PUBG-60", name: "60 UC", costPrice: 14000, sellPrice: 15000, sortOrder: 1 },
      { skuCode: "PUBG-325", name: "325 UC", costPrice: 70000, sellPrice: 74500, isFeatured: true, sortOrder: 2 },
      { skuCode: "PUBG-660", name: "660 UC", costPrice: 140000, sellPrice: 148000, isFeatured: true, sortOrder: 3 },
      { skuCode: "PUBG-1800", name: "1800 UC", costPrice: 350000, sellPrice: 369000, sortOrder: 4 },
    ],
  },
  {
    slug: "genshin-impact",
    name: "Genshin Impact",
    publisher: "HoYoverse",
    brandMatch: "GENSHIN IMPACT",
    groupType: "GAME",
    imageUrl: "/images/game-genshin.jpg",
    bannerUrl: "/images/hero-banner.jpg",
    description: "Top-up Genesis Crystals dan Blessing of the Welkin Moon semua server.",
    guideText: "Masukkan UID Genshin Impact Anda dan pilih server yang sesuai (Asia, America, Europe, TW/HK/MO).",
    requiresZoneId: true,
    userIdLabel: "UID",
    zoneIdLabel: "Server",
    userIdPlaceholder: "Contoh: 801234567",
    zoneIdPlaceholder: "Asia / America / Europe",
    isFeatured: true,
    sortOrder: 4,
    products: [
      { skuCode: "GI-WELKIN", name: "Blessing of the Welkin Moon", costPrice: 57500, sellPrice: 61000, promoPrice: 59900, isFeatured: true, sortOrder: 1 },
      { skuCode: "GI-60", name: "60 Genesis Crystals", costPrice: 12000, sellPrice: 13200, sortOrder: 2 },
      { skuCode: "GI-300", name: "300+30 Genesis Crystals", costPrice: 58000, sellPrice: 62000, sortOrder: 3 },
      { skuCode: "GI-980", name: "980+110 Genesis Crystals", costPrice: 175000, sellPrice: 185000, sortOrder: 4 },
    ],
  },
  {
    slug: "honkai-star-rail",
    name: "Honkai: Star Rail",
    publisher: "HoYoverse",
    brandMatch: "HONKAI STAR RAIL",
    groupType: "GAME",
    imageUrl: "/images/game-hsr.svg",
    bannerUrl: "/images/hero-banner.jpg",
    description: "Top-up Oneiric Shard & Express Supply Pass resmi dan cepat.",
    guideText: "Masukkan UID Honkai: Star Rail Anda dan isi Server (Asia, America, Europe, atau TW/HK/MO).",
    requiresZoneId: true,
    userIdLabel: "UID",
    zoneIdLabel: "Server",
    userIdPlaceholder: "Contoh: 809876543",
    zoneIdPlaceholder: "Asia / America / Europe",
    isFeatured: true,
    sortOrder: 5,
    products: [
      { skuCode: "HSR-PASS", name: "Express Supply Pass", costPrice: 57500, sellPrice: 61000, isFeatured: true, sortOrder: 1 },
      { skuCode: "HSR-60", name: "60 Oneiric Shards", costPrice: 12000, sellPrice: 13200, sortOrder: 2 },
      { skuCode: "HSR-300", name: "300+30 Oneiric Shards", costPrice: 58000, sellPrice: 62000, sortOrder: 3 },
      { skuCode: "HSR-980", name: "980+110 Oneiric Shards", costPrice: 175000, sellPrice: 185000, sortOrder: 4 },
    ],
  },
  {
    slug: "valorant",
    name: "Valorant",
    publisher: "Riot Games",
    brandMatch: "VALORANT",
    groupType: "GAME",
    imageUrl: "/images/game-valorant.svg",
    bannerUrl: "/images/hero-banner.jpg",
    description: "Top-up Valorant Points (VP) Region Indonesia proses otomatis tanpa login.",
    guideText: "Masukkan Riot ID lengkap beserta Tagline Anda (contoh: Player#IDN).",
    requiresZoneId: false,
    userIdLabel: "Riot ID#Tagline",
    userIdPlaceholder: "Contoh: Phoenix#1234",
    isFeatured: true,
    sortOrder: 6,
    products: [
      { skuCode: "VAL-475", name: "475 Points", costPrice: 48000, sellPrice: 51500, sortOrder: 1 },
      { skuCode: "VAL-1000", name: "1000 Points", costPrice: 97000, sellPrice: 103000, isFeatured: true, sortOrder: 2 },
      { skuCode: "VAL-2050", name: "2050 Points", costPrice: 194000, sellPrice: 205000, sortOrder: 3 },
      { skuCode: "VAL-3650", name: "3650 Points", costPrice: 338000, sellPrice: 355000, sortOrder: 4 },
    ],
  },
  {
    slug: "roblox",
    name: "Roblox",
    publisher: "Roblox Corporation",
    brandMatch: "ROBLOX",
    groupType: "VOUCHER",
    imageUrl: "/images/game-roblox.svg",
    bannerUrl: "/images/hero-banner.jpg",
    description: "Beli Voucher Gift Card Roblox Digital untuk ditukarkan menjadi Robux.",
    guideText: "Masukkan username Roblox atau nomor WhatsApp Anda untuk menerima kode redeem voucher digital.",
    requiresZoneId: false,
    userIdLabel: "Username Roblox",
    userIdPlaceholder: "Contoh: Builderman",
    isFeatured: true,
    sortOrder: 7,
    products: [
      { skuCode: "RBX-50K", name: "Roblox Gift Card Rp 50.000", costPrice: 48500, sellPrice: 51000, sortOrder: 1 },
      { skuCode: "RBX-100K", name: "Roblox Gift Card Rp 100.000", costPrice: 96500, sellPrice: 101500, isFeatured: true, sortOrder: 2 },
      { skuCode: "RBX-200K", name: "Roblox Gift Card Rp 200.000", costPrice: 192000, sellPrice: 202000, sortOrder: 3 },
    ],
  },
];

const PAYMENT_CHANNELS = [
  { code: "QRIS", name: "QRIS (Semua E-Wallet & Mobile Banking)", group: "QRIS", feeFlat: 750, feePercent: 0.7, minAmount: 1000, maxAmount: 10000000, sortOrder: 1 },
  { code: "BRIVA", name: "BRI Virtual Account", group: "Virtual Account", feeFlat: 4250, feePercent: 0, minAmount: 10000, maxAmount: 10000000, sortOrder: 2 },
  { code: "BNIVA", name: "BNI Virtual Account", group: "Virtual Account", feeFlat: 4250, feePercent: 0, minAmount: 10000, maxAmount: 10000000, sortOrder: 3 },
  { code: "MANDIRIVA", name: "Mandiri Virtual Account", group: "Virtual Account", feeFlat: 4250, feePercent: 0, minAmount: 10000, maxAmount: 10000000, sortOrder: 4 },
  { code: "PERMATAVA", name: "Permata Virtual Account", group: "Virtual Account", feeFlat: 4250, feePercent: 0, minAmount: 10000, maxAmount: 10000000, sortOrder: 5 },
  { code: "OVO", name: "OVO", group: "E-Wallet", feeFlat: 0, feePercent: 3.0, minAmount: 1000, maxAmount: 10000000, sortOrder: 6 },
  { code: "DANA", name: "DANA", group: "E-Wallet", feeFlat: 0, feePercent: 3.0, minAmount: 1000, maxAmount: 10000000, sortOrder: 7 },
  { code: "SHOPEEPAY", name: "ShopeePay", group: "E-Wallet", feeFlat: 0, feePercent: 3.0, minAmount: 1000, maxAmount: 10000000, sortOrder: 8 },
  { code: "ALFAMART", name: "Alfamart", group: "Convenience Store", feeFlat: 3500, feePercent: 0, minAmount: 10000, maxAmount: 5000000, sortOrder: 9 },
  { code: "INDOMARET", name: "Indomaret", group: "Convenience Store", feeFlat: 3500, feePercent: 0, minAmount: 10000, maxAmount: 5000000, sortOrder: 10 },
];

async function main() {
  console.log("Seeding permissions...");
  for (const perm of PERMISSIONS) {
    await prisma.permission.upsert({
      where: { code: perm.code },
      update: { name: perm.name, group: perm.group },
      create: perm,
    });
  }

  console.log("Seeding roles...");
  for (const roleDef of ROLES) {
    const role = await prisma.role.upsert({
      where: { code: roleDef.code },
      update: { name: roleDef.name, description: roleDef.description, isSystem: roleDef.isSystem },
      create: {
        code: roleDef.code,
        name: roleDef.name,
        description: roleDef.description,
        isSystem: roleDef.isSystem,
      },
    });

    const perms = await prisma.permission.findMany({
      where: { code: { in: roleDef.permissionCodes } },
    });

    for (const perm of perms) {
      await prisma.rolePermission.upsert({
        where: { roleId_permissionId: { roleId: role.id, permissionId: perm.id } },
        update: {},
        create: { roleId: role.id, permissionId: perm.id },
      });
    }
  }

  console.log("Seeding empty API settings (Digiflazz, Tripay, WhatsApp left unconfigured)...");
  for (const provider of [ApiProvider.DIGIFLAZZ, ApiProvider.TRIPAY, ApiProvider.WHATSAPP]) {
    await prisma.apiSetting.upsert({
      where: { provider },
      update: {},
      create: {
        provider,
        mode: ApiMode.SANDBOX,
        isEnabled: false,
        encryptedConfig: null,
        lastTestStatus: "UNCONFIGURED",
        lastTestMessage: "Belum dikonfigurasi. Tambahkan kredensial melalui Dashboard Admin -> Pengaturan API.",
        configMeta: { configuredFields: [] },
      },
    });
  }

  console.log("Seeding website settings...");
  await prisma.websiteSetting.upsert({
    where: { id: "default" },
    update: {},
    create: {
      id: "default",
      siteName: "NexaTopup",
      tagline: "Top-Up Game Otomatis, Cepat & Aman 24/7",
      description: "Platform top-up game otomatis dengan integrasi resmi Digiflazz & Tripay. Transaksi terverifikasi dan diproses instan.",
      logoUrl: "/images/logo.svg",
      faviconUrl: "/images/logo.svg",
      primaryColor: "#2563EB",
      accentColor: "#38BDF8",
      contactWhatsapp: "",
      contactEmail: "",
      contactTelegram: "",
      helpContent:
        "### Cara Melakukan Top-Up\n1. Pilih game favorit Anda dari halaman utama.\n2. Masukkan User ID (dan Zone ID/Server jika diperlukan).\n3. Pilih nominal top-up yang diinginkan.\n4. Pilih metode pembayaran (QRIS, Virtual Account, E-Wallet, atau Gerai Retail).\n5. Masukkan nomor WhatsApp atau email untuk menerima notifikasi invoice.\n6. Lakukan pembayaran sesuai instruksi sebelum batas waktu berakhir.\n\n### Keamanan Transaksi\nSetiap pembayaran diverifikasi secara otomatis melalui callback resmi payment gateway sebelum pesanan dikirimkan ke supplier.",
      bannersJson: [
        {
          id: "hero-1",
          title: "Top-Up Game Instan dengan Verifikasi Otomatis",
          subtitle: "Proses cepat 24/7 melalui pembayaran resmi QRIS, Virtual Account, dan E-Wallet. Transparan, aman, dan langsung masuk ke akun game Anda.",
          imageUrl: "/images/hero-banner.jpg",
          ctaLabel: "Mulai Top-Up",
          ctaHref: "#katalog",
          badge: "Otomatis 24/7",
        },
      ],
      globalMarginType: MarginType.PERCENT,
      globalMarginValue: 5,
      globalRoundingMode: RoundingMode.UP_100,
      invoiceExpiryMinutes: 60,
      maxTopupRetries: 3,
      maintenanceMode: false,
    },
  });

  console.log("Seeding categories & manual starter catalog templates...");
  for (const catDef of CATEGORIES) {
    const { products, ...catData } = catDef;
    const category = await prisma.category.upsert({
      where: { slug: catData.slug },
      update: {},
      create: catData,
    });

    for (const prod of products as Array<{
      skuCode: string;
      name: string;
      costPrice: number;
      sellPrice: number;
      promoPrice?: number;
      isFeatured?: boolean;
      sortOrder: number;
    }>) {
      await prisma.product.upsert({
        where: { skuCode: prod.skuCode },
        update: {},
        create: {
          categoryId: category.id,
          skuCode: prod.skuCode,
          supplierSkuCode: null,
          name: prod.name,
          brand: catData.brandMatch,
          productType: "Umum",
          costPrice: prod.costPrice,
          sellPrice: prod.sellPrice,
          promoPrice: prod.promoPrice ?? null,
          isManual: true,
          isFeatured: prod.isFeatured ?? false,
          isActive: true,
          sortOrder: prod.sortOrder,
          description: "Produk template manual. Hubungkan API Digiflazz dan jalankan sinkronisasi untuk SKU & harga live.",
        },
      });
    }
  }

  console.log("Seeding standard payment channel definitions...");
  for (const ch of PAYMENT_CHANNELS) {
    await prisma.paymentChannel.upsert({
      where: { code: ch.code },
      update: {},
      create: {
        ...ch,
        feePaidBy: FeePaidBy.CUSTOMER,
        isActive: true,
      },
    });
  }

  console.log("Seed completed cleanly (0 fake transactions, 0 hardcoded admins, empty API credentials).");
}

main()
  .catch((err) => {
    console.error("Seed error:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
