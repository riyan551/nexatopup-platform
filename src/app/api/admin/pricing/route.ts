import { NextResponse } from "next/server";
import { MarginType, RoundingMode } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdminApi } from "@/lib/auth";
import { calculateSellPrice } from "@/lib/pricing";
import { logAudit } from "@/lib/audit";
import { getClientIp } from "@/lib/utils";

export async function GET() {
  const auth = await requireAdminApi("pricing.manage");
  if (!auth.ok) return auth.response;

  const [settings, categories] = await Promise.all([
    prisma.websiteSetting.findUnique({ where: { id: "default" } }),
    prisma.category.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }] }),
  ]);

  return NextResponse.json({
    global: {
      globalMarginType: settings?.globalMarginType ?? "PERCENT",
      globalMarginValue: Number(settings?.globalMarginValue ?? 5),
      globalRoundingMode: settings?.globalRoundingMode ?? "UP_100",
    },
    categories: categories.map((c) => ({
      id: c.id,
      name: c.name,
      slug: c.slug,
      marginType: c.marginType,
      marginValue: c.marginValue !== null ? Number(c.marginValue) : null,
      roundingMode: c.roundingMode,
    })),
  });
}

const pricingSchema = z.object({
  globalMarginType: z.enum(["PERCENT", "FIXED"]).optional(),
  globalMarginValue: z.number().min(0).optional(),
  globalRoundingMode: z.enum(["NONE", "UP_100", "UP_500", "UP_1000"]).optional(),
  categoryUpdate: z
    .object({
      id: z.string(),
      marginType: z.enum(["PERCENT", "FIXED"]).nullable(),
      marginValue: z.number().min(0).nullable(),
      roundingMode: z.enum(["NONE", "UP_100", "UP_500", "UP_1000"]),
    })
    .optional(),
  recalculateAll: z.boolean().optional(),
});

export async function PATCH(request: Request) {
  const auth = await requireAdminApi("pricing.manage");
  if (!auth.ok) return auth.response;

  const body = await request.json().catch(() => null);
  const parsed = pricingSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Data aturan harga tidak valid." }, { status: 400 });
  }

  const d = parsed.data;
  if (d.globalMarginType || d.globalMarginValue !== undefined || d.globalRoundingMode) {
    await prisma.websiteSetting.update({
      where: { id: "default" },
      data: {
        ...(d.globalMarginType ? { globalMarginType: d.globalMarginType as MarginType } : {}),
        ...(d.globalMarginValue !== undefined ? { globalMarginValue: d.globalMarginValue } : {}),
        ...(d.globalRoundingMode ? { globalRoundingMode: d.globalRoundingMode as RoundingMode } : {}),
      },
    });
  }

  if (d.categoryUpdate) {
    await prisma.category.update({
      where: { id: d.categoryUpdate.id },
      data: {
        marginType: d.categoryUpdate.marginType as MarginType | null,
        marginValue: d.categoryUpdate.marginValue,
        roundingMode: d.categoryUpdate.roundingMode as RoundingMode,
      },
    });
  }

  let updatedCount = 0;
  if (d.recalculateAll) {
    const settings = await prisma.websiteSetting.findUnique({ where: { id: "default" } });
    const products = await prisma.product.findMany({
      where: { useCustomPrice: false },
      include: { category: true },
    });

    for (const prod of products) {
      const nextSell = calculateSellPrice({
        costPrice: Number(prod.costPrice),
        globalMarginType: settings?.globalMarginType ?? "PERCENT",
        globalMarginValue: Number(settings?.globalMarginValue ?? 5),
        globalRoundingMode: settings?.globalRoundingMode ?? "UP_100",
        categoryMarginType: prod.category.marginType,
        categoryMarginValue: prod.category.marginValue !== null ? Number(prod.category.marginValue) : null,
        categoryRoundingMode: prod.category.roundingMode,
        productMarginType: prod.customMarginType,
        productMarginValue: prod.customMarginVal !== null ? Number(prod.customMarginVal) : null,
      });
      await prisma.product.update({
        where: { id: prod.id },
        data: { sellPrice: nextSell },
      });
      updatedCount += 1;
    }
  }

  await logAudit({
    adminId: auth.admin.id,
    adminEmail: auth.admin.email,
    action: "PRICING_RULES_UPDATE",
    entityType: "PRICING",
    summary: `Memperbarui aturan harga${d.recalculateAll ? ` & menghitung ulang ${updatedCount} produk` : ""}.`,
    ipAddress: getClientIp(request.headers),
  });

  return NextResponse.json({ ok: true, recalculatedCount: updatedCount });
}
