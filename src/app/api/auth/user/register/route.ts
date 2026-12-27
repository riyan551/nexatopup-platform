import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { registerUserSchema } from "@/lib/validation";
import { hashPassword, setAuthCookie, signUserToken, USER_COOKIE_NAME, verifyCsrfOrigin } from "@/lib/auth";
import { checkRateLimit } from "@/lib/rate-limit";
import { getClientIp } from "@/lib/utils";

export async function POST(request: Request) {
  if (!verifyCsrfOrigin(request)) {
    return NextResponse.json({ error: "Origin ditolak." }, { status: 403 });
  }
  const rl = checkRateLimit(`user-reg:${getClientIp(request.headers)}`, 8, 15 * 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Terlalu banyak percobaan pendaftaran." }, { status: 429 });
  }
  const body = await request.json().catch(() => null);
  const parsed = registerUserSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Data tidak valid." }, { status: 400 });
  }

  const existing = await prisma.user.findUnique({ where: { email: parsed.data.email } });
  if (existing) {
    return NextResponse.json({ error: "Email sudah terdaftar." }, { status: 409 });
  }

  const user = await prisma.user.create({
    data: {
      name: parsed.data.name,
      email: parsed.data.email,
      phone: parsed.data.phone || null,
      passwordHash: await hashPassword(parsed.data.password),
      lastLoginAt: new Date(),
    },
  });

  const token = await signUserToken({ sub: user.id, email: user.email, name: user.name });
  const res = NextResponse.json({ ok: true, user: { id: user.id, name: user.name, email: user.email } });
  setAuthCookie(res, USER_COOKIE_NAME, token, 7 * 86400);
  return res;
}
