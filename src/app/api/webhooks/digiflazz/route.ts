import { NextResponse } from "next/server";
import { NotificationChannel, Prisma, TransactionStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { sha256Hex } from "@/lib/crypto";
import { loadDigiflazzConfig } from "@/lib/integrations/config";
import { verifyDigiflazzWebhookSignature } from "@/lib/integrations/digiflazz";
import { enqueueJob } from "@/services/automation";
import { logTransactionEvent } from "@/lib/audit";
import { getClientIp } from "@/lib/utils";
import { JobType } from "@prisma/client";

export async function POST(request: Request) {
  const rawBody = await request.text();
  const signature = request.headers.get("x-hub-signature");
  const event = request.headers.get("x-digiflazz-event") ?? "";
  const userAgent = request.headers.get("user-agent") ?? "";
  const ip = getClientIp(request.headers);

  let payload: Record<string, unknown> = {};
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ ok: false, message: "Invalid JSON" }, { status: 400 });
  }

  // Handle Digiflazz Ping event
  if (typeof payload.hook_id === "string" || typeof payload.sed === "string") {
    return NextResponse.json({ ok: true, message: "pong" });
  }

  const digi = await loadDigiflazzConfig();
  const signatureValid = digi.config?.webhookSecret
    ? verifyDigiflazzWebhookSignature(rawBody, signature, digi.config.webhookSecret)
    : false;

  const data = (payload.data ?? payload) as Record<string, unknown>;
  const refId = typeof data.ref_id === "string" ? data.ref_id : null;
  const statusStr = typeof data.status === "string" ? data.status : null;
  const idempotencyKey = sha256Hex(`digiflazz:${event}:${refId ?? ""}:${statusStr ?? ""}:${rawBody}`);

  const existingCb = await prisma.supplierCallback.findUnique({ where: { idempotencyKey } });
  if (existingCb && existingCb.processed) {
    return NextResponse.json({ ok: true, message: "Duplicate callback ignored" });
  }

  const trx = refId
    ? await prisma.transaction.findUnique({ where: { supplierRefId: refId } })
    : null;

  const cbRecord = existingCb
    ? existingCb
    : await prisma.supplierCallback.create({
        data: {
          transactionId: trx?.id ?? null,
          provider: "DIGIFLAZZ",
          event: event || "update",
          refId,
          signature,
          signatureValid,
          idempotencyKey,
          supplierStatus: statusStr,
          rawHeaders: {
            "x-digiflazz-event": event,
            "x-hub-signature": signature ? "[PRESENT]" : "[MISSING]",
            "user-agent": userAgent,
          },
          rawBody,
          payload: payload as Prisma.InputJsonValue,
          ipAddress: ip,
        },
      });

  if (!signatureValid) {
    await prisma.supplierCallback.update({
      where: { id: cbRecord.id },
      data: { processError: "Invalid X-Hub-Signature or webhook secret not configured" },
    });
    return NextResponse.json({ ok: false, message: "Invalid webhook signature" }, { status: 401 });
  }

  if (!trx) {
    await prisma.supplierCallback.update({
      where: { id: cbRecord.id },
      data: { processError: "Transaction not found for ref_id" },
    });
    return NextResponse.json({ ok: false, message: "Transaction not found" }, { status: 404 });
  }

  let nextStatus: TransactionStatus = trx.status;
  if (statusStr?.toLowerCase() === "sukses") {
    nextStatus = TransactionStatus.SUCCESS;
  } else if (statusStr?.toLowerCase() === "gagal") {
    nextStatus = TransactionStatus.FAILED;
  } else if (statusStr?.toLowerCase() === "pending") {
    nextStatus = TransactionStatus.PROCESSING;
  }

  await prisma.transaction.update({
    where: { id: trx.id },
    data: {
      status: nextStatus,
      supplierTrxId: typeof data.trx_id === "string" ? data.trx_id : trx.supplierTrxId,
      supplierSn: typeof data.sn === "string" ? data.sn : trx.supplierSn,
      supplierStatus: statusStr ?? trx.supplierStatus,
      supplierMessage: typeof data.message === "string" ? data.message : trx.supplierMessage,
      supplierLastRes: payload as Prisma.InputJsonValue,
      ...(nextStatus === TransactionStatus.SUCCESS ? { completedAt: new Date() } : {}),
      ...(nextStatus === TransactionStatus.FAILED ? { failedAt: new Date() } : {}),
    },
  });

  await logTransactionEvent({
    transactionId: trx.id,
    actorType: "DIGIFLAZZ",
    event: `WEBHOOK_${nextStatus}`,
    fromStatus: trx.status,
    toStatus: nextStatus,
    message: `Webhook Digiflazz (${event}): ${statusStr ?? "-"} — ${String(data.message ?? "")}`,
    payload,
  });

  if (nextStatus === TransactionStatus.SUCCESS && trx.status !== TransactionStatus.SUCCESS && trx.contactWhatsapp) {
    await enqueueJob({
      type: JobType.SEND_NOTIFICATION,
      idempotencyKey: `notif-success-wh-${trx.id}`,
      payload: {
        transactionId: trx.id,
        channel: NotificationChannel.WHATSAPP,
        recipient: trx.contactWhatsapp,
        eventType: "TOPUP_SUCCESS",
        title: "Top-Up Berhasil",
        message: `Top-up *${trx.productName}* untuk ID *${trx.customerNo}* berhasil! Invoice: ${trx.invoiceNumber}${data.sn ? `\nSN/Ref: ${data.sn}` : ""}`,
      },
    });
  }

  await prisma.supplierCallback.update({
    where: { id: cbRecord.id },
    data: { processed: true, processError: null },
  });

  return NextResponse.json({ ok: true });
}
