import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdminApi } from "@/lib/auth";
import { productCreateSchema } from "@/lib/validation";
import { logAudit } from "@/lib/audit";
import { getClientIp } from "@/lib/utils";

export async function GET(request: Request) {
  const auth = await requireAdminApi("products.view");
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q")?.trim() ?? "";
  const categoryId = searchParams.get("categoryId")?.trim() ?? "";
  const active = searchParams.get("active")?.trim() ?? "";
  const page = Math.max(1, Number(searchParams.get("page") ?? 1));
  const pageSize = Math.min(100, Math.max(10, Number(searchParams.get("pageSize") ?? 25)));

  const where = {
    ...(categoryId ? { categoryId } : {}),
    ...(active === "true" ? { isActive: true } : active === "false" ? { isActive: false } : {}),
    ...(q
      ? {
          OR: [
            { name: { contains: q, mode: "insensitive" as const } },
            { skuCode: { contains: q, mode: "insensitive" as const } },
            { brand: { contains: q, mode: "insensitive" as const } },
          ],
        }
      : {}),
  };

  const [items, total, categories] = await Promise.all([
    prisma.product.findMany({
      where,
      include: { category: { select: { id: true, name: true, slug: true } } },
      orderBy: [{ category: { sortOrder: "asc" } }, { sortOrder: "asc" }, { name: "asc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.product.count({ where }),
    prisma.category.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }] }),
  ]);

  return NextResponse.json({
    items: items.map((p) => ({
      id: p.id,
      categoryId: p.categoryId,
      categoryName: p.category.name,
      skuCode: p.skuCode,
      supplierSkuCode: p.supplierSkuCode,
      name: p.name,
      brand: p.brand,
      productType: p.productType,
      description: p.description,
      costPrice: Number(p.costPrice),
      sellPrice: Number(p.sellPrice),
      promoPrice: p.promoPrice !== null ? Number(p.promoPrice) : null,
      promoEndsAt: p.promoEndsAt,
      customMarginType: p.customMarginType,
      customMarginVal: p.customMarginVal !== null ? Number(p.customMarginVal) : null,
      useCustomPrice: p.useCustomPrice,
      supplierAvailable: p.supplierAvailable,
      buyerProductStatus: p.buyerProductStatus,
      sellerProductStatus: p.sellerProductStatus,
      isManual: p.isManual,
      isFeatured: p.isFeatured,
      isActive: p.isActive,
      sortOrder: p.sortOrder,
      lastSyncedAt: p.lastSyncedAt,
    })),
    total,
    page,
    pageSize,
    categories: categories.map((c) => ({
      id: c.id,
      slug: c.slug,
      name: c.name,
      groupType: c.groupType,
      isActive: c.isActive,
      isFeatured: c.isFeatured,
      requiresZoneId: c.requiresZoneId,
      sortOrder: c.sortOrder,
    })),
  });
}

export async function POST(request: Request) {
  const auth = await requireAdminApi("products.manage");
  if (!auth.ok) return auth.response;

  const body = await request.json().catch(() => null);
  const parsed = productCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Data produk tidak valid." }, { status: 400 });
  }

  const d = parsed.data;
  const created = await prisma.product.create({
    data: {
      categoryId: d.categoryId,
      skuCode: d.skuCode.toUpperCase(),
      supplierSkuCode: d.supplierSkuCode || null,
      name: d.name,
      productType: d.productType,
      costPrice: d.costPrice,
      sellPrice: d.sellPrice,
      promoPrice: d.promoPrice ?? null,
      useCustomPrice: true,
      isManual: true,
      isFeatured: d.isFeatured,
      isActive: d.isActive,
      sortOrder: d.sortOrder,
      description: d.description ?? null,
    },
  });

  await logAudit({
    adminId: auth.admin.id,
    adminEmail: auth.admin.email,
    action: "PRODUCT_CREATE",
    entityType: "PRODUCT",
    entityId: created.id,
    summary: `Menambah produk manual ${created.name} (${created.skuCode}).`,
    afterData: d,
    ipAddress: getClientIp(request.headers),
  });

  return NextResponse.json({ ok: true, id: created.id });
}
