import { NextResponse } from "next/server";
import { TransactionStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireAdminApi } from "@/lib/auth";
import { logAudit, logTransactionEvent } from "@/lib/audit";
import { processTopupTransaction, markPaymentVerifiedAndQueueTopup } from "@/services/automation";
import { tripayGetTransactionDetail } from "@/lib/integrations/tripay";
import { getClientIp } from "@/lib/utils";
import { z } from "zod";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminApi("transactions.view");
  if (!auth.ok) return auth.response;
  const { id } = await context.params;

  const trx = await prisma.transaction.findUnique({
    where: { id },
    include: {
      invoice: true,
      logs: { orderBy: { createdAt: "desc" } },
      paymentCallbacks: { orderBy: { createdAt: "desc" } },
      supplierCallbacks: { orderBy: { createdAt: "desc" } },
    },
  });

  if (!trx) {
    return NextResponse.json({ error: "Transaksi tidak ditemukan." }, { status: 404 });
  }

  return NextResponse.json({
    transaction: {
      ...trx,
      costPrice: Number(trx.costPrice),
      sellPrice: Number(trx.sellPrice),
      discountAmount: Number(trx.discountAmount),
      paymentFee: Number(trx.paymentFee),
      totalAmount: Number(trx.totalAmount),
      profitAmount: Number(trx.profitAmount),
      invoice: trx.invoice
        ? {
            ...trx.invoice,
            amount: Number(trx.invoice.amount),
            feeMerchant: Number(trx.invoice.feeMerchant),
            feeCustomer: Number(trx.invoice.feeCustomer),
            totalFee: Number(trx.invoice.totalFee),
            amountReceived: Number(trx.invoice.amountReceived),
          }
        : null,
    },
  });
}

const actionSchema = z.object({
  action: z.enum(["CHECK_PAYMENT", "RETRY_TOPUP", "MARK_REFUNDED"]),
  reason: z.string().max(300).optional(),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminApi("transactions.manage");
  if (!auth.ok) return auth.response;
  const { id } = await context.params;

  const body = await request.json().catch(() => null);
  const parsed = actionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Aksi tidak valid." }, { status: 400 });
  }

  const trx = await prisma.transaction.findUnique({
    where: { id },
    include: { invoice: true },
  });
  if (!trx) {
    return NextResponse.json({ error: "Transaksi tidak ditemukan." }, { status: 404 });
  }

  const ip = getClientIp(request.headers);

  if (parsed.data.action === "CHECK_PAYMENT") {
    if (!trx.invoice?.reference) {
      return NextResponse.json({ error: "Invoice belum memiliki nomor referensi Tripay." }, { status: 400 });
    }
    const detail = await tripayGetTransactionDetail(trx.invoice.reference);
    if (!detail.ok || !detail.data) {
      return NextResponse.json({ error: detail.error || "Gagal mengecek status Tripay." }, { status: 400 });
    }
    if (detail.data.status.toUpperCase() === "PAID") {
      await markPaymentVerifiedAndQueueTopup({
        transactionId: trx.id,
        source: "ADMIN",
        actorId: auth.admin.id,
        reference: trx.invoice.reference,
        payload: detail.raw,
      });
    }
    await logAudit({
      adminId: auth.admin.id,
      adminEmail: auth.admin.email,
      action: "TRANSACTION_CHECK_PAYMENT",
      entityType: "TRANSACTION",
      entityId: trx.id,
      summary: `Cek status Tripay untuk ${trx.invoiceNumber}: ${detail.data.status}.`,
      ipAddress: ip,
    });
    return NextResponse.json({ ok: true, paymentStatus: detail.data.status });
  }

  if (parsed.data.action === "RETRY_TOPUP") {
    if (!trx.paymentVerifiedAt) {
      return NextResponse.json(
        { error: "Tidak dapat mengirim ke Digiflazz sebelum pembayaran terverifikasi." },
        { status: 400 }
      );
    }
    const res = await processTopupTransaction(trx.id, {
      actorType: "ADMIN",
      actorId: auth.admin.id,
      isRetry: true,
    });
    await logAudit({
      adminId: auth.admin.id,
      adminEmail: auth.admin.email,
      action: "TRANSACTION_RETRY_TOPUP",
      entityType: "TRANSACTION",
      entityId: trx.id,
      summary: `Memproses ulang transaksi ${trx.invoiceNumber} (ref_id konsisten: ${trx.supplierRefId}).`,
      ipAddress: ip,
    });
    return NextResponse.json({ ok: res.ok, error: res.error, status: res.transaction?.status });
  }

  if (parsed.data.action === "MARK_REFUNDED") {
    await prisma.transaction.update({
      where: { id: trx.id },
      data: { status: TransactionStatus.REFUNDED, refundedAt: new Date(), notes: parsed.data.reason || trx.notes },
    });
    await logTransactionEvent({
      transactionId: trx.id,
      actorType: "ADMIN",
      actorId: auth.admin.id,
      event: "MARK_REFUNDED",
      fromStatus: trx.status,
      toStatus: TransactionStatus.REFUNDED,
      message: `Admin menandai transaksi REFUNDED. ${parsed.data.reason ?? ""}`.trim(),
    });
    await logAudit({
      adminId: auth.admin.id,
      adminEmail: auth.admin.email,
      action: "TRANSACTION_MARK_REFUNDED",
      entityType: "TRANSACTION",
      entityId: trx.id,
      summary: `Menandai invoice ${trx.invoiceNumber} sebagai REFUNDED.`,
      ipAddress: ip,
    });
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Aksi tidak dikenali." }, { status: 400 });
}
