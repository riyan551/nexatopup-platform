import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { loginSchema } from "@/lib/validation";
import {
  clearAuthCookie,
  setAuthCookie,
  signUserToken,
  USER_COOKIE_NAME,
  verifyCsrfOrigin,
  verifyPassword,
} from "@/lib/auth";
import { checkRateLimit } from "@/lib/rate-limit";
import { getClientIp } from "@/lib/utils";

export async function POST(request: Request) {
  if (!verifyCsrfOrigin(request)) {
    return NextResponse.json({ error: "Origin ditolak." }, { status: 403 });
  }
  const rl = checkRateLimit(`user-login:${getClientIp(request.headers)}`, 12, 15 * 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Terlalu banyak percobaan login." }, { status: 429 });
  }
  const body = await request.json().catch(() => null);
  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Email atau password tidak valid." }, { status: 400 });
  }

  const user = await prisma.user.findUnique({ where: { email: parsed.data.email } });
  if (!user || !user.isActive || user.isBlocked) {
    return NextResponse.json({ error: "Akun tidak ditemukan atau diblokir." }, { status: 401 });
  }
  if (!(await verifyPassword(parsed.data.password, user.passwordHash))) {
    return NextResponse.json({ error: "Email atau password salah." }, { status: 401 });
  }

  await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
  const token = await signUserToken({ sub: user.id, email: user.email, name: user.name });
  const res = NextResponse.json({ ok: true, user: { id: user.id, name: user.name, email: user.email } });
  setAuthCookie(res, USER_COOKIE_NAME, token, 7 * 86400);
  return res;
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  clearAuthCookie(res, USER_COOKIE_NAME);
  return res;
}
