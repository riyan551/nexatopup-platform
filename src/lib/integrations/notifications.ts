import { ApiProvider, NotificationChannel, NotificationStatus, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { loadWhatsappConfig, logApiCall } from "./config";

export async function sendNotification(params: {
  transactionId?: string | null;
  channel: NotificationChannel;
  recipient: string;
  eventType: "PAYMENT_RECEIVED" | "TOPUP_SUCCESS" | "TOPUP_FAILED" | "INVOICE_EXPIRED" | "SUPPLIER_ALERT";
  title: string;
  message: string;
}) {
  const notification = await prisma.notification.create({
    data: {
      transactionId: params.transactionId ?? null,
      channel: params.channel,
      recipient: params.recipient,
      eventType: params.eventType,
      title: params.title,
      message: params.message,
      status: NotificationStatus.PENDING,
    },
  });

  if (params.channel === NotificationChannel.SYSTEM) {
    return prisma.notification.update({
      where: { id: notification.id },
      data: { status: NotificationStatus.SENT, sentAt: new Date() },
    });
  }

  if (params.channel === NotificationChannel.WHATSAPP) {
    const wa = await loadWhatsappConfig();
    if (!wa.configured || !wa.config || !wa.isEnabled) {
      return prisma.notification.update({
        where: { id: notification.id },
        data: {
          status: NotificationStatus.SKIPPED,
          errorMessage: "Provider WhatsApp API belum dikonfigurasi atau nonaktif.",
        },
      });
    }

    const started = Date.now();
    try {
      const target = params.recipient.replace(/[^0-9]/g, "");
      const body =
        wa.config.payloadFormat === "FONNTE"
          ? { target, message: params.message }
          : { to: target, sender: wa.config.sender || undefined, title: params.title, message: params.message };

      const res = await fetch(wa.config.apiUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: wa.config.apiToken,
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(15_000),
      });
      const text = await res.text();
      let parsed: unknown = null;
      try {
        parsed = JSON.parse(text);
      } catch {
        parsed = { rawText: text.slice(0, 500) };
      }

      await logApiCall({
        provider: ApiProvider.WHATSAPP,
        mode: wa.mode,
        endpoint: wa.config.apiUrl,
        method: "POST",
        statusCode: res.status,
        durationMs: Date.now() - started,
        success: res.ok,
        refCode: params.transactionId ?? null,
        requestBody: body,
        responseBody: parsed,
        errorMessage: res.ok ? null : `HTTP ${res.status}`,
      });

      return prisma.notification.update({
        where: { id: notification.id },
        data: {
          status: res.ok ? NotificationStatus.SENT : NotificationStatus.FAILED,
          providerRes: parsed as Prisma.InputJsonValue,
          errorMessage: res.ok ? null : `HTTP ${res.status}`,
          sentAt: res.ok ? new Date() : null,
        },
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Gagal mengirim WhatsApp.";
      return prisma.notification.update({
        where: { id: notification.id },
        data: { status: NotificationStatus.FAILED, errorMessage: msg },
      });
    }
  }

  return prisma.notification.update({
    where: { id: notification.id },
    data: {
      status: NotificationStatus.SKIPPED,
      errorMessage: "Channel email SMTP belum diaktifkan.",
    },
  });
}
