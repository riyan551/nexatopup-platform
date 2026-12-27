import Link from "next/link";
import { ArrowRight, Clock, Lock, ShieldCheck, Zap, Wrench } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { getEffectiveProductPrice } from "@/lib/pricing";
import { Navbar } from "@/components/customer/navbar";
import { Footer } from "@/components/customer/footer";
import { StorefrontClient } from "@/components/customer/storefront-client";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [settings, categories, featuredRaw] = await Promise.all([
    prisma.websiteSetting.findUnique({ where: { id: "default" } }),
    prisma.category.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      include: { _count: { select: { products: { where: { isActive: true } } } } },
    }),
    prisma.product.findMany({
      where: { isActive: true, OR: [{ isFeatured: true }, { promoPrice: { not: null } }] },
      include: { category: { select: { slug: true, name: true, imageUrl: true } } },
      orderBy: [{ isFeatured: "desc" }, { updatedAt: "desc" }],
      take: 8,
    }),
  ]);

  const banners = Array.isArray(settings?.bannersJson)
    ? (settings?.bannersJson as Array<{ title?: string; subtitle?: string; imageUrl?: string; ctaLabel?: string; ctaHref?: string }>)
    : [];
  const hero = banners[0] ?? {
    title: "Top-Up Game Instan dengan Verifikasi Otomatis",
    subtitle:
      "Proses cepat 24/7 melalui pembayaran resmi QRIS, Virtual Account, dan E-Wallet. Transparan, aman, dan langsung masuk ke akun game Anda.",
    imageUrl: "/images/hero-banner.jpg",
    ctaLabel: "Mulai Top-Up",
    ctaHref: "#katalog",
  };

  const featuredProducts = featuredRaw.map((p) => {
    const pricing = getEffectiveProductPrice(p);
    return {
      id: p.id,
      name: p.name,
      skuCode: p.skuCode,
      categorySlug: p.category.slug,
      categoryName: p.category.name,
      categoryImage: p.category.imageUrl,
      sellPrice: pricing.originalPrice,
      effectivePrice: pricing.effectivePrice,
      isPromo: pricing.isPromo,
    };
  });

  if (settings?.maintenanceMode) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-navy px-4 text-center text-white">
        <Wrench className="h-12 w-12 text-sky-400" />
        <h1 className="mt-5 text-3xl font-bold tracking-tight">Sedang Dalam Pemeliharaan</h1>
        <p className="mt-3 max-w-md text-sm text-slate-300">
          {settings.maintenanceMessage || "Sistem sedang ditingkatkan untuk layanan yang lebih baik. Silakan kembali beberapa saat lagi."}
        </p>
        <Link href="/admin" className="mt-8">
          <Button variant="outline" className="border-white/20 bg-white/10 text-white hover:bg-white/20">
            Masuk Panel Admin
          </Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar siteName={settings?.siteName} logoUrl={settings?.logoUrl} />

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 pt-6 sm:px-6 lg:px-8">
        {/* Hero Promotional Banner */}
        <section className="relative overflow-hidden rounded-3xl border border-white/10 bg-[#050B18] shadow-2xl">
          <img
            src={hero.imageUrl || "/images/hero-banner.jpg"}
            alt={hero.title || "Hero Banner"}
            className="absolute inset-0 h-full w-full object-cover object-right opacity-90"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#040916] via-[#040916]/88 to-[#040916]/25" />
          <div className="relative z-10 max-w-2xl px-6 py-14 sm:px-12 sm:py-20">
            <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-5xl sm:leading-[1.12]">
              {hero.title}
            </h1>
            <p className="mt-4 text-sm leading-relaxed text-slate-300 sm:text-base">
              {hero.subtitle}
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <a href={hero.ctaHref || "#katalog"}>
                <Button size="lg" className="gap-2 rounded-xl bg-blue-600 text-white hover:bg-blue-500">
                  {hero.ctaLabel || "Mulai Top-Up"}
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </a>
              <Link href="/transactions">
                <Button
                  size="lg"
                  variant="outline"
                  className="rounded-xl border-white/20 bg-white/5 text-white hover:bg-white/10"
                >
                  Cek Status Invoice
                </Button>
              </Link>
            </div>
          </div>
        </section>

        {/* Trust / Capabilities Strip */}
        <section className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
          {[
            { icon: Zap, title: "Proses Otomatis", desc: "Pengiriman real-time setelah lunas" },
            { icon: ShieldCheck, title: "Callback Terverifikasi", desc: "Validasi signature HMAC resmi" },
            { icon: Clock, title: "Layanan 24/7", desc: "Sistem antrean nonstop setiap hari" },
            { icon: Lock, title: "Aman & Terenkripsi", desc: "Kredensial API tersimpan AES-256" },
          ].map((f) => (
            <div
              key={f.title}
              className="flex items-start gap-3 rounded-2xl border border-border bg-card p-4"
            >
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <f.icon className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-semibold text-foreground">{f.title}</div>
                <div className="mt-0.5 text-xs text-muted-foreground">{f.desc}</div>
              </div>
            </div>
          ))}
        </section>

        {/* Dynamic Catalog & Promo Section */}
        <div className="mt-14">
          <StorefrontClient
            categories={categories.map((c) => ({
              id: c.id,
              slug: c.slug,
              name: c.name,
              publisher: c.publisher,
              groupType: c.groupType,
              imageUrl: c.imageUrl,
              isFeatured: c.isFeatured,
              productCount: c._count.products,
            }))}
            featuredProducts={featuredProducts}
          />
        </div>

        {/* How It Works */}
        <section className="mt-20 rounded-3xl border border-border bg-card p-6 sm:p-10">
          <div className="text-center">
            <h2 className="text-2xl font-bold tracking-tight text-foreground">Cara Top-Up Mudah</h2>
            <p className="mt-1.5 text-sm text-muted-foreground">
              Empat langkah sederhana dengan status transaksi transparan.
            </p>
          </div>
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { step: "01", title: "Pilih Game & ID", desc: "Masukkan User ID dan Zone ID/Server akun game Anda." },
              { step: "02", title: "Pilih Nominal", desc: "Tentukan paket diamond, UC, crystals, atau voucher." },
              { step: "03", title: "Bayar via Tripay", desc: "Scan QRIS atau transfer Virtual Account sesuai tagihan." },
              { step: "04", title: "Produk Terkirim", desc: "Callback terverifikasi otomatis memproses top-up." },
            ].map((s) => (
              <div key={s.step} className="rounded-2xl border border-border bg-background p-5">
                <div className="font-mono text-xs font-bold text-primary">{s.step}</div>
                <h3 className="mt-2 text-base font-semibold text-foreground">{s.title}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">{s.desc}</p>
              </div>
            ))}
          </div>
        </section>
      </main>

      <Footer
        siteName={settings?.siteName}
        description={settings?.description}
        contactWhatsapp={settings?.contactWhatsapp}
        contactEmail={settings?.contactEmail}
        contactTelegram={settings?.contactTelegram}
      />
    </div>
  );
}
