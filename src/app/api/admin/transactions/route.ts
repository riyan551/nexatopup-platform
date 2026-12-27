import { NextResponse } from "next/server";
import { TransactionStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireAdminApi } from "@/lib/auth";

export async function GET(request: Request) {
  const auth = await requireAdminApi("transactions.view");
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q")?.trim() ?? "";
  const status = searchParams.get("status")?.trim() ?? "";
  const game = searchParams.get("game")?.trim() ?? "";
  const dateFrom = searchParams.get("dateFrom")?.trim() ?? "";
  const dateTo = searchParams.get("dateTo")?.trim() ?? "";
  const page = Math.max(1, Number(searchParams.get("page") ?? 1));
  const pageSize = Math.min(100, Math.max(10, Number(searchParams.get("pageSize") ?? 20)));

  const where = {
    ...(status && Object.values(TransactionStatus).includes(status as TransactionStatus)
      ? { status: status as TransactionStatus }
      : {}),
    ...(game ? { categoryName: { contains: game, mode: "insensitive" as const } } : {}),
    ...(dateFrom || dateTo
      ? {
          createdAt: {
            ...(dateFrom ? { gte: new Date(`${dateFrom}T00:00:00.000Z`) } : {}),
            ...(dateTo ? { lte: new Date(`${dateTo}T23:59:59.999Z`) } : {}),
          },
        }
      : {}),
    ...(q
      ? {
          OR: [
            { invoiceNumber: { contains: q, mode: "insensitive" as const } },
            { customerNo: { contains: q, mode: "insensitive" as const } },
            { contactWhatsapp: { contains: q, mode: "insensitive" as const } },
            { contactEmail: { contains: q, mode: "insensitive" as const } },
            { productName: { contains: q, mode: "insensitive" as const } },
          ],
        }
      : {}),
  };

  const [items, total] = await Promise.all([
    prisma.transaction.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: {
        invoice: { select: { reference: true, status: true, payCode: true, expiredAt: true } },
      },
    }),
    prisma.transaction.count({ where }),
  ]);

  return NextResponse.json({
    items: items.map((t) => ({
      ...t,
      costPrice: Number(t.costPrice),
      sellPrice: Number(t.sellPrice),
      discountAmount: Number(t.discountAmount),
      paymentFee: Number(t.paymentFee),
      totalAmount: Number(t.totalAmount),
      profitAmount: Number(t.profitAmount),
    })),
    total,
    page,
    pageSize,
  });
}
