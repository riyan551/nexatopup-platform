import { NextResponse } from "next/server";
import { TransactionStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireAdminApi } from "@/lib/auth";

export async function GET() {
  const auth = await requireAdminApi("dashboard.view");
  if (!auth.ok) return auth.response;

  const since = new Date();
  since.setDate(since.getDate() - 13);
  since.setHours(0, 0, 0, 0);

  const [
    totalTransactions,
    successAgg,
    pendingCount,
    failedCount,
    unpaidCount,
    recentTransactions,
    chartRows,
    apiSettings,
    activeProducts,
    activeCategories,
    pendingJobs,
  ] = await Promise.all([
    prisma.transaction.count(),
    prisma.transaction.aggregate({
      where: { status: TransactionStatus.SUCCESS },
      _count: { _all: true },
      _sum: { totalAmount: true, profitAmount: true },
    }),
    prisma.transaction.count({
      where: { status: { in: [TransactionStatus.PAID, TransactionStatus.PROCESSING] } },
    }),
    prisma.transaction.count({ where: { status: TransactionStatus.FAILED } }),
    prisma.transaction.count({ where: { status: TransactionStatus.UNPAID } }),
    prisma.transaction.findMany({
      orderBy: { createdAt: "desc" },
      take: 8,
      select: {
        id: true,
        invoiceNumber: true,
        categoryName: true,
        productName: true,
        customerNo: true,
        totalAmount: true,
        profitAmount: true,
        paymentMethodName: true,
        status: true,
        mode: true,
        createdAt: true,
      },
    }),
    prisma.transaction.findMany({
      where: {
        createdAt: { gte: since },
        status: TransactionStatus.SUCCESS,
      },
      select: {
        createdAt: true,
        totalAmount: true,
        profitAmount: true,
      },
    }),
    prisma.apiSetting.findMany({
      select: {
        provider: true,
        mode: true,
        isEnabled: true,
        lastTestStatus: true,
        lastTestAt: true,
        lastBalance: true,
        configMeta: true,
      },
    }),
    prisma.product.count({ where: { isActive: true } }),
    prisma.category.count({ where: { isActive: true } }),
    prisma.backgroundJob.count({ where: { status: "PENDING" } }),
  ]);

  // Build real 14-day series from DB (zeros when no transactions yet)
  const dayMap = new Map<string, { date: string; revenue: number; profit: number; count: number }>();
  for (let i = 0; i < 14; i++) {
    const d = new Date(since);
    d.setDate(since.getDate() + i);
    const key = d.toISOString().slice(0, 10);
    const label = new Intl.DateTimeFormat("id-ID", { day: "2-digit", month: "short" }).format(d);
    dayMap.set(key, { date: label, revenue: 0, profit: 0, count: 0 });
  }
  for (const row of chartRows) {
    const key = row.createdAt.toISOString().slice(0, 10);
    const bucket = dayMap.get(key);
    if (bucket) {
      bucket.revenue += Number(row.totalAmount);
      bucket.profit += Number(row.profitAmount);
      bucket.count += 1;
    }
  }

  return NextResponse.json({
    stats: {
      totalTransactions,
      totalRevenue: Number(successAgg._sum.totalAmount ?? 0),
      totalProfit: Number(successAgg._sum.profitAmount ?? 0),
      successCount: successAgg._count._all,
      pendingCount,
      failedCount,
      unpaidCount,
      activeProducts,
      activeCategories,
      pendingJobs,
    },
    chartSeries: Array.from(dayMap.values()),
    recentTransactions: recentTransactions.map((t) => ({
      ...t,
      totalAmount: Number(t.totalAmount),
      profitAmount: Number(t.profitAmount),
    })),
    apiSettings: apiSettings.map((a) => ({
      ...a,
      lastBalance: a.lastBalance !== null ? Number(a.lastBalance) : null,
    })),
  });
}
