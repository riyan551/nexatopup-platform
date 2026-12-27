import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { loginSchema } from "@/lib/validation";
import {
  ADMIN_COOKIE_NAME,
  setAuthCookie,
  signAdminToken,
  verifyCsrfOrigin,
  verifyPassword,
} from "@/lib/auth";
import { checkRateLimit } from "@/lib/rate-limit";
import { getClientIp } from "@/lib/utils";
import { logAudit } from "@/lib/audit";

export async function POST(request: Request) {
  if (!verifyCsrfOrigin(request)) {
    return NextResponse.json({ error: "Permintaan lintas origin ditolak." }, { status: 403 });
  }

  const ip = getClientIp(request.headers);
  const rl = checkRateLimit(`admin-login:${ip}`, 10, 15 * 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Terlalu banyak percobaan login. Coba lagi dalam 15 menit." },
      { status: 429 }
    );
  }

  try {
    const body = await request.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Input tidak valid." }, { status: 400 });
    }

    const admin = await prisma.admin.findUnique({
      where: { email: parsed.data.email },
      include: { role: true },
    });

    if (!admin || !admin.isActive) {
      return NextResponse.json({ error: "Email atau password salah." }, { status: 401 });
    }

    const valid = await verifyPassword(parsed.data.password, admin.passwordHash);
    if (!valid) {
      return NextResponse.json({ error: "Email atau password salah." }, { status: 401 });
    }

    await prisma.admin.update({
      where: { id: admin.id },
      data: { lastLoginAt: new Date(), lastLoginIp: ip },
    });

    await logAudit({
      adminId: admin.id,
      adminEmail: admin.email,
      action: "ADMIN_LOGIN",
      entityType: "ADMIN",
      entityId: admin.id,
      summary: `Administrator ${admin.email} berhasil login.`,
      ipAddress: ip,
      userAgent: request.headers.get("user-agent"),
    });

    const token = await signAdminToken({
      sub: admin.id,
      email: admin.email,
      name: admin.name,
      roleCode: admin.role.code,
    });

    const res = NextResponse.json({
      ok: true,
      admin: { id: admin.id, name: admin.name, email: admin.email, roleCode: admin.role.code, roleName: admin.role.name },
    });
    setAuthCookie(res, ADMIN_COOKIE_NAME, token, 12 * 3600);
    return res;
  } catch (err) {
    console.error("[AdminLogin] error:", err);
    return NextResponse.json({ error: "Terjadi kesalahan saat login." }, { status: 500 });
  }
}
