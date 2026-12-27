import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const query = searchParams.get("q")?.trim() ?? "";
  const user = await getSessionUser();

  if (!query && !user) {
    return NextResponse.json({ orders: [] });
  }

  const orders = await prisma.transaction.findMany({
    where: query
      ? {
          OR: [
            { invoiceNumber: { equals: query.toUpperCase(), mode: "insensitive" } },
            { contactWhatsapp: { equals: query } },
            { contactEmail: { equals: query, mode: "insensitive" } },
          ],
        }
      : { userId: user!.id },
    orderBy: { createdAt: "desc" },
    take: 25,
    select: {
      invoiceNumber: true,
      categoryName: true,
      productName: true,
      targetUserId: true,
      targetZoneId: true,
      totalAmount: true,
      paymentMethodName: true,
      status: true,
      createdAt: true,
      mode: true,
    },
  });

  return NextResponse.json({
    orders: orders.map((o) => ({
      ...o,
      totalAmount: Number(o.totalAmount),
    })),
  });
}
