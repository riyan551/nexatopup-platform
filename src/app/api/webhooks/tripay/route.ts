import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { sha256Hex } from "@/lib/crypto";
import { loadTripayConfig } from "@/lib/integrations/config";
import { verifyTripayCallbackSignature } from "@/lib/integrations/tripay";
import { markPaymentVerifiedAndQueueTopup } from "@/services/automation";
import { getClientIp } from "@/lib/utils";
import { Prisma, TransactionStatus } from "@prisma/client";
import { logTransactionEvent } from "@/lib/audit";

export async function POST(request: Request) {
  const rawBody = await request.text();
  const signature = request.headers.get("x-callback-signature");
  const event = request.headers.get("x-callback-event") ?? "";
  const ip = getClientIp(request.headers);

  let payload: Record<string, unknown> = {};
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ success: false, message: "Invalid JSON body" }, { status: 400 });
  }

  const tripay = await loadTripayConfig();
  const signatureValid = verifyTripayCallbackSignature(rawBody, signature, tripay.config?.privateKey);

  const reference = typeof payload.reference === "string" ? payload.reference : null;
  const merchantRef = typeof payload.merchant_ref === "string" ? payload.merchant_ref : null;
  const statusStr = typeof payload.status === "string" ? payload.status.toUpperCase() : null;
  const idempotencyKey = sha256Hex(`tripay:${reference ?? ""}:${merchantRef ?? ""}:${statusStr ?? ""}:${rawBody}`);

  const existingCb = await prisma.paymentCallback.findUnique({ where: { idempotencyKey } });
  if (existingCb && existingCb.processed) {
    return NextResponse.json({ success: true, message: "Duplicate callback ignored" });
  }

  const invoice = merchantRef
    ? await prisma.paymentInvoice.findUnique({
        where: { merchantRef },
        include: { transaction: true },
      })
    : reference
    ? await prisma.paymentInvoice.findUnique({
        where: { reference },
        include: { transaction: true },
      })
    : null;

  const cbRecord = existingCb
    ? existingCb
    : await prisma.paymentCallback.create({
        data: {
          transactionId: invoice?.transactionId ?? null,
          provider: "TRIPAY",
          event: event || "unknown",
          reference,
          merchantRef,
          signature,
          signatureValid,
          idempotencyKey,
          status: statusStr,
          rawHeaders: {
            "x-callback-event": event,
            "x-callback-signature": signature ? "[PRESENT]" : "[MISSING]",
            "user-agent": request.headers.get("user-agent"),
          },
          rawBody,
          payload: payload as Prisma.InputJsonValue,
          ipAddress: ip,
        },
      });

  if (!signatureValid) {
    await prisma.paymentCallback.update({
      where: { id: cbRecord.id },
      data: { processError: "Invalid callback signature" },
    });
    return NextResponse.json({ success: false, message: "Invalid signature" }, { status: 401 });
  }

  if (event && event !== "payment_status") {
    return NextResponse.json({ success: true, message: `Ignored event ${event}` });
  }

  if (!invoice) {
    await prisma.paymentCallback.update({
      where: { id: cbRecord.id },
      data: { processError: "Invoice not found" },
    });
    return NextResponse.json({ success: false, message: "Invoice not found" }, { status: 404 });
  }

  const paidAmount = Number(payload.total_amount ?? payload.amount ?? invoice.amount);
  if (statusStr === "PAID" && Math.abs(paidAmount - Number(invoice.amount)) > 1) {
    await prisma.paymentCallback.update({
      where: { id: cbRecord.id },
      data: { processError: `Amount mismatch: expected ${invoice.amount}, got ${paidAmount}` },
    });
    return NextResponse.json({ success: false, message: "Amount mismatch" }, { status: 400 });
  }

  try {
    if (statusStr === "PAID") {
      await markPaymentVerifiedAndQueueTopup({
        transactionId: invoice.transactionId,
        source: "TRIPAY",
        reference: reference ?? invoice.reference ?? undefined,
        payload,
      });
    } else if (statusStr === "EXPIRED" || statusStr === "FAILED") {
      await prisma.paymentInvoice.update({
        where: { id: invoice.id },
        data: { status: statusStr },
      });
      await prisma.transaction.updateMany({
        where: { id: invoice.transactionId, status: TransactionStatus.UNPAID },
        data: { status: TransactionStatus.EXPIRED, expiredAt: new Date() },
      });
      await logTransactionEvent({
        transactionId: invoice.transactionId,
        actorType: "TRIPAY",
        event: `PAYMENT_${statusStr}`,
        fromStatus: TransactionStatus.UNPAID,
        toStatus: TransactionStatus.EXPIRED,
        message: `Callback Tripay menyatakan pembayaran ${statusStr}.`,
        payload,
      });
    } else if (statusStr === "REFUND") {
      await prisma.paymentInvoice.update({
        where: { id: invoice.id },
        data: { status: "REFUND" },
      });
      await prisma.transaction.update({
        where: { id: invoice.transactionId },
        data: { status: TransactionStatus.REFUNDED, refundedAt: new Date() },
      });
    }

    await prisma.paymentCallback.update({
      where: { id: cbRecord.id },
      data: { processed: true, processError: null },
    });

    return NextResponse.json({ success: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Callback processing error";
    await prisma.paymentCallback.update({
      where: { id: cbRecord.id },
      data: { processError: message },
    });
    return NextResponse.json({ success: false, message }, { status: 500 });
  }
}
