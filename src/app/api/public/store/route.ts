import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getEffectiveProductPrice } from "@/lib/pricing";
import { loadDigiflazzConfig, loadTripayConfig } from "@/lib/integrations/config";

export async function GET() {
  const [settings, categories, promoProducts, channelCount, digi, tripay] = await Promise.all([
    prisma.websiteSetting.findUnique({ where: { id: "default" } }),
    prisma.category.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      include: {
        _count: { select: { products: { where: { isActive: true } } } },
      },
    }),
    prisma.product.findMany({
      where: {
        isActive: true,
        OR: [{ isFeatured: true }, { promoPrice: { not: null } }],
      },
      include: { category: { select: { slug: true, name: true, imageUrl: true } } },
      orderBy: [{ isFeatured: "desc" }, { updatedAt: "desc" }],
      take: 8,
    }),
    prisma.paymentChannel.count({ where: { isActive: true } }),
    loadDigiflazzConfig(),
    loadTripayConfig(),
  ]);

  const safeProducts = promoProducts.map((p) => {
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
      isFeatured: p.isFeatured,
    };
  });

  return NextResponse.json({
    settings: settings
      ? {
          siteName: settings.siteName,
          tagline: settings.tagline,
          description: settings.description,
          logoUrl: settings.logoUrl,
          faviconUrl: settings.faviconUrl,
          primaryColor: settings.primaryColor,
          accentColor: settings.accentColor,
          contactWhatsapp: settings.contactWhatsapp,
          contactEmail: settings.contactEmail,
          contactTelegram: settings.contactTelegram,
          helpContent: settings.helpContent,
          bannersJson: settings.bannersJson,
          maintenanceMode: settings.maintenanceMode,
          maintenanceMessage: settings.maintenanceMessage,
        }
      : null,
    categories: categories.map((c) => ({
      id: c.id,
      slug: c.slug,
      name: c.name,
      publisher: c.publisher,
      groupType: c.groupType,
      imageUrl: c.imageUrl,
      isFeatured: c.isFeatured,
      productCount: c._count.products,
    })),
    featuredProducts: safeProducts,
    paymentChannelCount: channelCount,
    integrationsReady: {
      digiflazz: digi.configured && digi.isEnabled,
      tripay: tripay.configured && tripay.isEnabled,
      tripayMode: tripay.mode,
    },
  });
}
