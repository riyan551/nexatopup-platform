import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdminApi } from "@/lib/auth";
import { productUpdateSchema } from "@/lib/validation";
import { logAudit } from "@/lib/audit";
import { getClientIp } from "@/lib/utils";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminApi("products.manage");
  if (!auth.ok) return auth.response;
  const { id } = await context.params;

  const existing = await prisma.product.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "Produk tidak ditemukan." }, { status: 404 });
  }

  const body = await request.json().catch(() => null);
  const parsed = productUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Data tidak valid." }, { status: 400 });
  }

  const d = parsed.data;
  const updated = await prisma.product.update({
    where: { id },
    data: {
      ...(d.name !== undefined ? { name: d.name } : {}),
      ...(d.categoryId !== undefined ? { categoryId: d.categoryId } : {}),
      ...(d.skuCode !== undefined ? { skuCode: d.skuCode } : {}),
      ...(d.supplierSkuCode !== undefined ? { supplierSkuCode: d.supplierSkuCode } : {}),
      ...(d.costPrice !== undefined ? { costPrice: d.costPrice } : {}),
      ...(d.sellPrice !== undefined ? { sellPrice: d.sellPrice } : {}),
      ...(d.promoPrice !== undefined ? { promoPrice: d.promoPrice } : {}),
      ...(d.promoEndsAt !== undefined ? { promoEndsAt: d.promoEndsAt ? new Date(d.promoEndsAt) : null } : {}),
      ...(d.customMarginType !== undefined ? { customMarginType: d.customMarginType } : {}),
      ...(d.customMarginVal !== undefined ? { customMarginVal: d.customMarginVal } : {}),
      ...(d.useCustomPrice !== undefined ? { useCustomPrice: d.useCustomPrice } : {}),
      ...(d.isActive !== undefined ? { isActive: d.isActive } : {}),
      ...(d.isFeatured !== undefined ? { isFeatured: d.isFeatured } : {}),
      ...(d.sortOrder !== undefined ? { sortOrder: d.sortOrder } : {}),
      ...(d.description !== undefined ? { description: d.description } : {}),
    },
  });

  await logAudit({
    adminId: auth.admin.id,
    adminEmail: auth.admin.email,
    action: "PRODUCT_UPDATE",
    entityType: "PRODUCT",
    entityId: id,
    summary: `Memperbarui produk ${updated.name} (${updated.skuCode}).`,
    beforeData: { sellPrice: Number(existing.sellPrice), isActive: existing.isActive, isFeatured: existing.isFeatured },
    afterData: d,
    ipAddress: getClientIp(request.headers),
  });

  return NextResponse.json({ ok: true, id: updated.id });
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminApi("products.manage");
  if (!auth.ok) return auth.response;
  const { id } = await context.params;

  const trxCount = await prisma.transaction.count({ where: { productId: id } });
  if (trxCount > 0) {
    return NextResponse.json(
      { error: "Produk memiliki riwayat transaksi. Nonaktifkan produk daripada menghapusnya." },
      { status: 400 }
    );
  }

  const deleted = await prisma.product.delete({ where: { id } }).catch(() => null);
  if (!deleted) {
    return NextResponse.json({ error: "Produk tidak ditemukan." }, { status: 404 });
  }

  await logAudit({
    adminId: auth.admin.id,
    adminEmail: auth.admin.email,
    action: "PRODUCT_DELETE",
    entityType: "PRODUCT",
    entityId: id,
    summary: `Menghapus produk ${deleted.name} (${deleted.skuCode}).`,
    ipAddress: getClientIp(request.headers),
  });

  return NextResponse.json({ ok: true });
}
