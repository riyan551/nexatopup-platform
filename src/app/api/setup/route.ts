import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { setupAdminSchema } from "@/lib/validation";
import { hashPassword, setAuthCookie, signAdminToken, ADMIN_COOKIE_NAME } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { getClientIp } from "@/lib/utils";
import { timingSafeEqualStr } from "@/lib/crypto";

export async function GET() {
  const adminCount = await prisma.admin.count();
  const requiresToken = Boolean(process.env.SETUP_TOKEN && process.env.SETUP_TOKEN.trim().length > 0);
  return NextResponse.json({
    needsSetup: adminCount === 0,
    requiresToken,
  });
}

export async function POST(request: Request) {
  try {
    const adminCount = await prisma.admin.count();
    if (adminCount > 0) {
      return NextResponse.json(
        { error: "Setup awal sudah selesai. Akun administrator pertama sudah dibuat." },
        { status: 403 }
      );
    }

    const body = await request.json();
    const parsed = setupAdminSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Data tidak valid." },
        { status: 400 }
      );
    }

    const expectedToken = process.env.SETUP_TOKEN?.trim();
    if (expectedToken) {
      const provided = parsed.data.setupToken?.trim() ?? "";
      if (!provided || !timingSafeEqualStr(provided, expectedToken)) {
        return NextResponse.json({ error: "Setup token tidak valid." }, { status: 403 });
      }
    }

    const superRole = await prisma.role.findUnique({ where: { code: "SUPER_ADMIN" } });
    if (!superRole) {
      return NextResponse.json(
        { error: "Role SUPER_ADMIN belum tersedia. Jalankan db:seed terlebih dahulu." },
        { status: 500 }
      );
    }

    const passwordHash = await hashPassword(parsed.data.password);
    const admin = await prisma.admin.create({
      data: {
        name: parsed.data.name,
        email: parsed.data.email,
        passwordHash,
        roleId: superRole.id,
        isActive: true,
        isSetupOwner: true,
        lastLoginAt: new Date(),
        lastLoginIp: getClientIp(request.headers),
      },
    });

    await logAudit({
      adminId: admin.id,
      adminEmail: admin.email,
      action: "ADMIN_INITIAL_SETUP",
      entityType: "ADMIN",
      entityId: admin.id,
      summary: `Akun Super Administrator pertama dibuat melalui setup wizard (${admin.email}).`,
      ipAddress: getClientIp(request.headers),
      userAgent: request.headers.get("user-agent"),
    });

    const token = await signAdminToken({
      sub: admin.id,
      email: admin.email,
      name: admin.name,
      roleCode: superRole.code,
    });

    const res = NextResponse.json({
      ok: true,
      admin: { id: admin.id, name: admin.name, email: admin.email, roleCode: superRole.code },
    });
    setAuthCookie(res, ADMIN_COOKIE_NAME, token, 12 * 3600);
    return res;
  } catch (err) {
    console.error("[Setup] error:", err);
    return NextResponse.json({ error: "Gagal membuat akun administrator pertama." }, { status: 500 });
  }
}
