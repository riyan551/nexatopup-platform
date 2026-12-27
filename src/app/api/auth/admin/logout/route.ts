import { NextResponse } from "next/server";
import { ADMIN_COOKIE_NAME, clearAuthCookie } from "@/lib/auth";

export async function POST() {
  const res = NextResponse.json({ ok: true });
  clearAuthCookie(res, ADMIN_COOKIE_NAME);
  return res;
}
