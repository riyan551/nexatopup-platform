import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getEffectiveProductPrice } from "@/lib/pricing";
import { loadTripayConfig } from "@/lib/integrations/config";

export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const [category, channels, tripay] = await Promise.all([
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

  if (!category) {
    return NextResponse.json({ error: "Game atau kategori tidak ditemukan." }, { status: 404 });
  }

  return NextResponse.json({
    category: {
      id: category.id,
      slug: category.slug,
      name: category.name,
      publisher: category.publisher,
      groupType: category.groupType,
      imageUrl: category.imageUrl,
      bannerUrl: category.bannerUrl,
      description: category.description,
      guideText: category.guideText,
      requiresZoneId: category.requiresZoneId,
      userIdLabel: category.userIdLabel,
      zoneIdLabel: category.zoneIdLabel,
      userIdPlaceholder: category.userIdPlaceholder,
      zoneIdPlaceholder: category.zoneIdPlaceholder,
    },
    // NEVER expose costPrice or supplierPayload to the frontend
    products: category.products.map((p) => {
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
        promoEndsAt: p.promoEndsAt,
        isFeatured: p.isFeatured,
        available: p.isManual ? p.isActive : p.supplierAvailable && p.isActive,
      };
    }),
    paymentChannels: channels.map((ch) => ({
      id: ch.id,
      code: ch.code,
      name: ch.name,
      group: ch.group,
      iconUrl: ch.iconUrl,
      feeFlat: Number(ch.feeFlat),
      feePercent: Number(ch.feePercent),
      feePaidBy: ch.feePaidBy,
      minAmount: Number(ch.minAmount),
      maxAmount: Number(ch.maxAmount),
    })),
    tripayReady: tripay.configured && tripay.isEnabled,
    tripayMode: tripay.mode,
  });
}
