import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdminApi } from "@/lib/auth";

export async function GET(request: Request) {
  const auth = await requireAdminApi("audit.view");
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const tab = searchParams.get("tab") ?? "audit";

  if (tab === "api") {
    const apiLogs = await prisma.apiLog.findMany({ orderBy: { createdAt: "desc" }, take: 80 });
    return NextResponse.json({ items: apiLogs });
  }
  if (tab === "sync") {
    const syncLogs = await prisma.productSyncLog.findMany({ orderBy: { startedAt: "desc" }, take: 50 });
    return NextResponse.json({ items: syncLogs });
  }
  if (tab === "notifications") {
    const notifs = await prisma.notification.findMany({ orderBy: { createdAt: "desc" }, take: 80 });
    return NextResponse.json({ items: notifs });
  }
  if (tab === "jobs") {
    const jobs = await prisma.backgroundJob.findMany({ orderBy: { createdAt: "desc" }, take: 80 });
    return NextResponse.json({ items: jobs });
  }
  if (tab === "supplier_callbacks") {
    const callbacks = await prisma.supplierCallback.findMany({ orderBy: { createdAt: "desc" }, take: 60 });
    return NextResponse.json({ items: callbacks });
  }

  const auditLogs = await prisma.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 80 });
  return NextResponse.json({ items: auditLogs });
}
