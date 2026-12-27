import bcrypt from "bcryptjs";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { prisma } from "./prisma";

export const ADMIN_COOKIE_NAME = "nt_admin_session";
export const USER_COOKIE_NAME = "nt_user_session";

function getJwtSecret(): Uint8Array {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 16) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("JWT_SECRET wajib dikonfigurasi (minimal 32 karakter) pada mode production.");
    }
    return new TextEncoder().encode("dev-only-jwt-secret-please-override-in-env");
  }
  return new TextEncoder().encode(secret);
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export interface AdminTokenPayload {
  sub: string;
  email: string;
  name: string;
  roleCode: string;
  type: "admin";
}

export interface UserTokenPayload {
  sub: string;
  email: string;
  name: string;
  type: "user";
}

export async function signAdminToken(payload: Omit<AdminTokenPayload, "type">): Promise<string> {
  return new SignJWT({ ...payload, type: "admin" })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("12h")
    .sign(getJwtSecret());
}

export async function signUserToken(payload: Omit<UserTokenPayload, "type">): Promise<string> {
  return new SignJWT({ ...payload, type: "user" })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(getJwtSecret());
}

export async function verifyAdminToken(token: string): Promise<AdminTokenPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getJwtSecret());
    if (payload.type !== "admin" || typeof payload.sub !== "string") return null;
    return payload as unknown as AdminTokenPayload;
  } catch {
    return null;
  }
}

export async function verifyUserToken(token: string): Promise<UserTokenPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getJwtSecret());
    if (payload.type !== "user" || typeof payload.sub !== "string") return null;
    return payload as unknown as UserTokenPayload;
  } catch {
    return null;
  }
}

export function setAuthCookie(res: NextResponse, name: string, token: string, maxAgeSeconds: number): void {
  res.cookies.set(name, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: maxAgeSeconds,
  });
}

export function clearAuthCookie(res: NextResponse, name: string): void {
  res.cookies.set(name, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}

/**
 * CSRF protection helper: verifies Origin/Referer host matches request Host on state-changing requests.
 */
export function verifyCsrfOrigin(request: Request): boolean {
  const method = request.method.toUpperCase();
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") return true;

  const origin = request.headers.get("origin");
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (!origin) return true; // Non-browser clients / same-origin fetch without Origin header
  if (!host) return false;

  try {
    const originHost = new URL(origin).host;
    return originHost === host;
  } catch {
    return false;
  }
}

export interface SessionAdmin {
  id: string;
  name: string;
  email: string;
  roleCode: string;
  roleName: string;
  permissions: string[];
  isSetupOwner: boolean;
}

export async function getSessionAdmin(): Promise<SessionAdmin | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(ADMIN_COOKIE_NAME)?.value;
  if (!token) return null;

  const payload = await verifyAdminToken(token);
  if (!payload) return null;

  const admin = await prisma.admin.findUnique({
    where: { id: payload.sub },
    include: {
      role: {
        include: {
          permissions: {
            include: { permission: true },
          },
        },
      },
    },
  });

  if (!admin || !admin.isActive) return null;

  return {
    id: admin.id,
    name: admin.name,
    email: admin.email,
    roleCode: admin.role.code,
    roleName: admin.role.name,
    permissions: admin.role.permissions.map((rp) => rp.permission.code),
    isSetupOwner: admin.isSetupOwner,
  };
}

export function hasPermission(admin: SessionAdmin, permission: string): boolean {
  if (admin.roleCode === "SUPER_ADMIN") return true;
  return admin.permissions.includes(permission);
}

export async function requireAdminApi(permission?: string): Promise<
  { ok: true; admin: SessionAdmin } | { ok: false; response: NextResponse }
> {
  const admin = await getSessionAdmin();
  if (!admin) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Sesi administrator tidak valid atau telah berakhir." }, { status: 401 }),
    };
  }
  if (permission && !hasPermission(admin, permission)) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Anda tidak memiliki izin untuk aksi ini." }, { status: 403 }),
    };
  }
  return { ok: true, admin };
}

export async function getSessionUser() {
  const cookieStore = await cookies();
  const token = cookieStore.get(USER_COOKIE_NAME)?.value;
  if (!token) return null;
  const payload = await verifyUserToken(token);
  if (!payload) return null;
  const user = await prisma.user.findUnique({
    where: { id: payload.sub },
    select: { id: true, name: true, email: true, phone: true, isActive: true, isBlocked: true },
  });
  if (!user || !user.isActive || user.isBlocked) return null;
  return user;
}
