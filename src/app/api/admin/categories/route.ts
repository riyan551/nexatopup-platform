import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdminApi } from "@/lib/auth";
import { slugify } from "@/lib/utils";
import { logAudit } from "@/lib/audit";

export async function GET() {
  const auth = await requireAdminApi("products.view");
  if (!auth.ok) return auth.response;

  const categories = await prisma.category.findMany({
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    include: { _count: { select: { products: true } } },
  });
  return NextResponse.json({ categories });
}

const catSchema = z.object({
  id: z.string().optional(),
  name: z.string().min(2).max(100).optional(),
  publisher: z.string().max(100).nullable().optional(),
  groupType: z.string().max(32).optional(),
  imageUrl: z.string().max(300).nullable().optional(),
  requiresZoneId: z.boolean().optional(),
  userIdLabel: z.string().max(60).optional(),
  zoneIdLabel: z.string().max(60).nullable().optional(),
  isFeatured: z.boolean().optional(),
  isActive: z.boolean().optional(),
  sortOrder: z.number().int().min(0).optional(),
});

export async function PATCH(request: Request) {
  const auth = await requireAdminApi("products.manage");
  if (!auth.ok) return auth.response;

  const body = await request.json().catch(() => null);
  const parsed = catSchema.safeParse(body);
  if (!parsed.success || !parsed.data.id) {
    return NextResponse.json({ error: "Data kategori tidak valid." }, { status: 400 });
  }
  const { id, ...data } = parsed.data;
  const updated = await prisma.category.update({ where: { id }, data });
  await logAudit({
    adminId: auth.admin.id,
    adminEmail: auth.admin.email,
    action: "CATEGORY_UPDATE",
    entityType: "CATEGORY",
    entityId: id,
    summary: `Memperbarui kategori ${updated.name}.`,
  });
  return NextResponse.json({ ok: true, category: updated });
}

export async function POST(request: Request) {
  const auth = await requireAdminApi("products.manage");
  if (!auth.ok) return auth.response;

  const body = await request.json().catch(() => null);
  const name = typeof body?.name === "string" ? body.name.trim() : "";
  if (name.length < 2) {
    return NextResponse.json({ error: "Nama kategori wajib diisi." }, { status: 400 });
  }
  const slug = slugify(name);
  const created = await prisma.category.create({
    data: {
      slug,
      name,
      publisher: typeof body?.publisher === "string" ? body.publisher : null,
      groupType: typeof body?.groupType === "string" ? body.groupType : "GAME",
      requiresZoneId: Boolean(body?.requiresZoneId),
      isActive: true,
    },
  });
  return NextResponse.json({ ok: true, category: created });
}
