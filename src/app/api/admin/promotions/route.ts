import { NextResponse } from "next/server";
import { DiscountType } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdminApi } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { getClientIp } from "@/lib/utils";

export async function GET() {
  const auth = await requireAdminApi("promotions.manage");
  if (!auth.ok) return auth.response;

  const items = await prisma.promotion.findMany({ orderBy: { createdAt: "desc" } });
  return NextResponse.json({
    items: items.map((p) => ({
      ...p,
      discountValue: Number(p.discountValue),
      maxDiscount: p.maxDiscount !== null ? Number(p.maxDiscount) : null,
      minPurchase: Number(p.minPurchase),
    })),
  });
}

const promoCreateSchema = z.object({
  code: z.string().trim().min(3).max(32),
  name: z.string().trim().min(2).max(120),
  description: z.string().max(400).optional(),
  discountType: z.enum(["PERCENT", "FIXED"]),
  discountValue: z.number().positive(),
  maxDiscount: z.number().positive().nullable().optional(),
  minPurchase: z.number().min(0).default(0),
  usageLimit: z.number().int().positive().nullable().optional(),
  endsAt: z.string().nullable().optional(),
  isActive: z.boolean().default(true),
});

export async function POST(request: Request) {
  const auth = await requireAdminApi("promotions.manage");
  if (!auth.ok) return auth.response;

  const body = await request.json().catch(() => null);
  const parsed = promoCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Data promo tidak valid." }, { status: 400 });
  }

  const d = parsed.data;
  const created = await prisma.promotion.create({
    data: {
      code: d.code.toUpperCase(),
      name: d.name,
      description: d.description ?? null,
      discountType: d.discountType as DiscountType,
      discountValue: d.discountValue,
      maxDiscount: d.maxDiscount ?? null,
      minPurchase: d.minPurchase,
      usageLimit: d.usageLimit ?? null,
      endsAt: d.endsAt ? new Date(d.endsAt) : null,
      isActive: d.isActive,
    },
  });

  await logAudit({
    adminId: auth.admin.id,
    adminEmail: auth.admin.email,
    action: "PROMO_CREATE",
    entityType: "PROMOTION",
    entityId: created.id,
    summary: `Membuat promo kode ${created.code} (${created.name}).`,
    ipAddress: getClientIp(request.headers),
  });

  return NextResponse.json({ ok: true, id: created.id });
}

export async function PATCH(request: Request) {
  const auth = await requireAdminApi("promotions.manage");
  if (!auth.ok) return auth.response;

  const body = await request.json().catch(() => null);
  const id = typeof body?.id === "string" ? body.id : "";
  const isActive = typeof body?.isActive === "boolean" ? body.isActive : undefined;
  if (!id || isActive === undefined) {
    return NextResponse.json({ error: "Data tidak valid." }, { status: 400 });
  }

  await prisma.promotion.update({ where: { id }, data: { isActive } });
  return NextResponse.json({ ok: true });
}
