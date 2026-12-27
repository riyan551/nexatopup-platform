import { NextResponse } from "next/server";
import QRCode from "qrcode";
import { prisma } from "@/lib/prisma";

function maskContact(val: string | null): string | null {
  if (!val) return null;
  if (val.includes("@")) {
    const [u, d] = val.split("@");
    return `${u.slice(0, 2)}***@${d}`;
  }
  if (val.length <= 6) return "****";
  return `${val.slice(0, 4)}****${val.slice(-3)}`;
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ invoiceNumber: string }> }
) {
  const { invoiceNumber } = await context.params;
  const trx = await prisma.transaction.findUnique({
    where: { invoiceNumber: invoiceNumber.trim().toUpperCase() },
    include: {
      invoice: true,
      product: { select: { name: true, category: { select: { name: true, slug: true, imageUrl: true } } } },
    },
  });

  if (!trx) {
    return NextResponse.json({ error: "Transaksi tidak ditemukan." }, { status: 404 });
  }

  let qrDataUrl: string | null = null;
  if (trx.invoice?.qrString) {
    try {
      qrDataUrl = await QRCode.toDataURL(trx.invoice.qrString, { width: 280, margin: 1 });
    } catch {
      qrDataUrl = null;
    }
  }

  return NextResponse.json({
    order: {
      invoiceNumber: trx.invoiceNumber,
      categoryName: trx.categoryName,
      categorySlug: trx.product.category.slug,
      categoryImage: trx.product.category.imageUrl,
      productName: trx.productName,
      targetUserId: trx.targetUserId,
      targetZoneId: trx.targetZoneId,
      contactWhatsapp: maskContact(trx.contactWhatsapp),
      contactEmail: maskContact(trx.contactEmail),
      sellPrice: Number(trx.sellPrice),
      discountAmount: Number(trx.discountAmount),
      paymentFee: Number(trx.paymentFee),
      totalAmount: Number(trx.totalAmount),
      paymentMethodCode: trx.paymentMethodCode,
      paymentMethodName: trx.paymentMethodName,
      status: trx.status,
      mode: trx.mode,
      supplierSn: trx.supplierSn,
      supplierMessage: trx.supplierMessage,
      createdAt: trx.createdAt,
      paidAt: trx.paidAt,
      completedAt: trx.completedAt,
      expiredAt: trx.invoice?.expiredAt ?? trx.expiredAt,
      invoice: trx.invoice
        ? {
            reference: trx.invoice.reference,
            status: trx.invoice.status,
            payCode: trx.invoice.payCode,
            payUrl: trx.invoice.payUrl,
            checkoutUrl: trx.invoice.checkoutUrl,
            qrUrl: trx.invoice.qrUrl,
            qrDataUrl,
            instructions: trx.invoice.instructions,
            expiredAt: trx.invoice.expiredAt,
          }
        : null,
    },
  });
}
