import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

const promoSchema = z.object({
  code: z.string().trim().min(1).max(32),
  subtotal: z.number().min(0),
});

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const parsed = promoSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Kode promo tidak valid." }, { status: 400 });
  }

  const code = parsed.data.code.toUpperCase();
  const promo = await prisma.promotion.findUnique({ where: { code } });
  const now = new Date();

  if (
    !promo ||
    !promo.isActive ||
    (promo.startsAt && promo.startsAt > now) ||
    (promo.endsAt && promo.endsAt < now) ||
    (promo.usageLimit !== null && promo.usedCount >= promo.usageLimit)
  ) {
    return NextResponse.json({ error: "Kode promo tidak ditemukan atau sudah tidak berlaku." }, { status: 404 });
  }

  if (parsed.data.subtotal < Number(promo.minPurchase)) {
    return NextResponse.json(
      { error: `Minimal pembelian untuk kode ${code} adalah Rp ${Number(promo.minPurchase).toLocaleString("id-ID")}.` },
      { status: 400 }
    );
  }

  let discount =
    promo.discountType === "PERCENT"
      ? (parsed.data.subtotal * Number(promo.discountValue)) / 100
      : Number(promo.discountValue);

  if (promo.maxDiscount !== null && discount > Number(promo.maxDiscount)) {
    discount = Number(promo.maxDiscount);
  }
  discount = Math.min(Math.round(discount), Math.round(parsed.data.subtotal));

  return NextResponse.json({
    ok: true,
    promo: {
      code: promo.code,
      name: promo.name,
      discountAmount: discount,
    },
  });
}
