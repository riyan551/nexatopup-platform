import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { getEffectiveProductPrice } from "@/lib/pricing";
import { loadTripayConfig } from "@/lib/integrations/config";
import { Navbar } from "@/components/customer/navbar";
import { Footer } from "@/components/customer/footer";
import { CheckoutClient } from "@/components/customer/checkout-client";

export const dynamic = "force-dynamic";

export default async function GameCheckoutPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  const [settings, category, channels, tripay] = await Promise.all([
    prisma.websiteSetting.findUnique({ where: { id: "default" } }),
    prisma.category.findFirst({
      where: { slug, isActive: true },
      include: {
        products: {
          where: { isActive: true },
          orderBy: [{ sortOrder: "asc" }, { sellPrice: "asc" }],
        },
      },
    }),
    prisma.paymentChannel.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: "asc" }, { group: "asc" }],
    }),
    loadTripayConfig(),
  ]);

  if (!category) notFound();

  const safeProducts = category.products.map((p) => {
    const pricing = getEffectiveProductPrice(p);
    return {
      id: p.id,
      skuCode: p.skuCode,
      name: p.name,
      productType: p.productType,
      description: p.description,
      sellPrice: pricing.originalPrice,
      effectivePrice: pricing.effectivePrice,
      isPromo: pricing.isPromo,
      available: p.isManual ? p.isActive : p.supplierAvailable && p.isActive,
    };
  });

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar siteName={settings?.siteName} logoUrl={settings?.logoUrl} />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
        <Link
          href="/#katalog"
          className="mb-6 inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          Kembali ke Katalog Game
        </Link>

        <div className="mb-8 flex flex-col gap-4 rounded-3xl border border-border bg-navy p-6 text-white sm:flex-row sm:items-center">
          <img
            src={category.imageUrl || "/images/game-ml.jpg"}
            alt={category.name}
            className="h-24 w-20 rounded-2xl border border-white/15 object-cover shadow-lg"
          />
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-sky-300">
              {category.publisher || "Digital Game"}
            </div>
            <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">{category.name}</h1>
            <p className="mt-1.5 max-w-2xl text-sm text-slate-300">
              {category.description || "Top-up otomatis cepat dan aman 24 jam nonstop."}
            </p>
          </div>
        </div>

        <CheckoutClient
          category={{
            id: category.id,
            slug: category.slug,
            name: category.name,
            publisher: category.publisher,
            imageUrl: category.imageUrl,
            description: category.description,
            guideText: category.guideText,
            requiresZoneId: category.requiresZoneId,
            userIdLabel: category.userIdLabel,
            zoneIdLabel: category.zoneIdLabel,
            userIdPlaceholder: category.userIdPlaceholder,
            zoneIdPlaceholder: category.zoneIdPlaceholder,
          }}
          products={safeProducts}
          channels={channels.map((c) => ({
            id: c.id,
            code: c.code,
            name: c.name,
            group: c.group,
            iconUrl: c.iconUrl,
            feeFlat: Number(c.feeFlat),
            feePercent: Number(c.feePercent),
            feePaidBy: c.feePaidBy,
            minAmount: Number(c.minAmount),
            maxAmount: Number(c.maxAmount),
          }))}
          tripayReady={tripay.configured && tripay.isEnabled}
          tripayMode={tripay.mode}
        />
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
