import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { hashPassword, requireAdminApi } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { getClientIp } from "@/lib/utils";

export async function GET() {
  const auth = await requireAdminApi("users.view");
  if (!auth.ok) return auth.response;

  const [users, admins, roles] = await Promise.all([
    prisma.user.findMany({
      orderBy: { createdAt: "desc" },
      take: 100,
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        isActive: true,
        isBlocked: true,
        blockReason: true,
        lastLoginAt: true,
        createdAt: true,
        _count: { select: { transactions: true } },
      },
    }),
    prisma.admin.findMany({
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        name: true,
        email: true,
        isActive: true,
        isSetupOwner: true,
        lastLoginAt: true,
        lastLoginIp: true,
        role: { select: { id: true, code: true, name: true } },
      },
    }),
    prisma.role.findMany({
      orderBy: { code: "asc" },
      include: { _count: { select: { permissions: true } } },
    }),
  ]);

  return NextResponse.json({ users, admins, roles });
}

const patchUserSchema = z.object({
  type: z.enum(["TOGGLE_BLOCK_USER", "CREATE_ADMIN", "TOGGLE_ADMIN_ACTIVE"]),
  id: z.string().optional(),
  isBlocked: z.boolean().optional(),
  blockReason: z.string().max(250).optional(),
  isActive: z.boolean().optional(),
  name: z.string().min(2).max(80).optional(),
  email: z.string().email().optional(),
  password: z.string().min(10).optional(),
  roleId: z.string().optional(),
});

export async function PATCH(request: Request) {
  const body = await request.json().catch(() => null);
  const parsed = patchUserSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Input tidak valid." }, { status: 400 });
  }

  const d = parsed.data;
  const ip = getClientIp(request.headers);

  if (d.type === "TOGGLE_BLOCK_USER" && d.id) {
    const auth = await requireAdminApi("users.manage");
    if (!auth.ok) return auth.response;

    await prisma.user.update({
      where: { id: d.id },
      data: {
        isBlocked: Boolean(d.isBlocked),
        blockedAt: d.isBlocked ? new Date() : null,
        blockReason: d.isBlocked ? d.blockReason || "Diblokir oleh administrator" : null,
      },
    });
    await logAudit({
      adminId: auth.admin.id,
      adminEmail: auth.admin.email,
      action: d.isBlocked ? "USER_BLOCK" : "USER_UNBLOCK",
      entityType: "USER",
      entityId: d.id,
      summary: `${d.isBlocked ? "Memblokir" : "Membuka blokir"} akun pelanggan ${d.id}.`,
      ipAddress: ip,
    });
    return NextResponse.json({ ok: true });
  }

  if (d.type === "CREATE_ADMIN" && d.name && d.email && d.password && d.roleId) {
    const auth = await requireAdminApi("admins.manage");
    if (!auth.ok) return auth.response;

    const existing = await prisma.admin.findUnique({ where: { email: d.email.toLowerCase() } });
    if (existing) {
      return NextResponse.json({ error: "Email admin sudah digunakan." }, { status: 409 });
    }
    const created = await prisma.admin.create({
      data: {
        name: d.name,
        email: d.email.toLowerCase(),
        passwordHash: await hashPassword(d.password),
        roleId: d.roleId,
        isActive: true,
      },
    });
    await logAudit({
      adminId: auth.admin.id,
      adminEmail: auth.admin.email,
      action: "ADMIN_CREATE",
      entityType: "ADMIN",
      entityId: created.id,
      summary: `Menambah administrator baru ${created.email}.`,
      ipAddress: ip,
    });
    return NextResponse.json({ ok: true, id: created.id });
  }

  if (d.type === "TOGGLE_ADMIN_ACTIVE" && d.id) {
    const auth = await requireAdminApi("admins.manage");
    if (!auth.ok) return auth.response;
    if (d.id === auth.admin.id) {
      return NextResponse.json({ error: "Tidak dapat menonaktifkan akun Anda sendiri." }, { status: 400 });
    }
    await prisma.admin.update({
      where: { id: d.id },
      data: { isActive: Boolean(d.isActive) },
    });
    await logAudit({
      adminId: auth.admin.id,
      adminEmail: auth.admin.email,
      action: "ADMIN_STATUS_UPDATE",
      entityType: "ADMIN",
      entityId: d.id,
      summary: `Mengubah status aktif admin ${d.id} menjadi ${Boolean(d.isActive)}.`,
      ipAddress: ip,
    });
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Aksi tidak valid." }, { status: 400 });
}
