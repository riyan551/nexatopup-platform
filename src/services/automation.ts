import {
  JobStatus,
  JobType,
  NotificationChannel,
  Prisma,
  TransactionStatus,
} from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { logTransactionEvent } from "@/lib/audit";
import { calculateSellPrice } from "@/lib/pricing";
import { slugify } from "@/lib/utils";
import {
  digiflazzFetchPriceList,
  digiflazzTransaction,
} from "@/lib/integrations/digiflazz";
import { loadDigiflazzConfig, loadTripayConfig } from "@/lib/integrations/config";
import { tripayGetPaymentChannels, tripayGetTransactionDetail } from "@/lib/integrations/tripay";
import { sendNotification } from "@/lib/integrations/notifications";

export async function enqueueJob(params: {
  type: JobType;
  payload: Record<string, unknown>;
  idempotencyKey?: string;
  runAt?: Date;
  maxAttempts?: number;
}) {
  if (params.idempotencyKey) {
    const existing = await prisma.backgroundJob.findUnique({
      where: { idempotencyKey: params.idempotencyKey },
    });
    if (existing) return existing;
  }

  return prisma.backgroundJob.create({
    data: {
      type: params.type,
      payload: params.payload as Prisma.InputJsonValue,
      idempotencyKey: params.idempotencyKey ?? null,
      runAt: params.runAt ?? new Date(),
      maxAttempts: params.maxAttempts ?? 3,
      status: JobStatus.PENDING,
    },
  });
}

// ============================================================
// 1. PRODUCT SYNC (DIGIFLAZZ)
// ============================================================

export async function syncDigiflazzProducts(triggeredBy = "SYSTEM") {
  const loaded = await loadDigiflazzConfig();
  const syncLog = await prisma.productSyncLog.create({
    data: {
      provider: "DIGIFLAZZ",
      mode: loaded.mode,
      status: "RUNNING",
      triggeredBy,
    },
  });

  if (!loaded.configured) {
    await prisma.productSyncLog.update({
      where: { id: syncLog.id },
      data: {
        status: "FAILED",
        errorMessage: "API Digiflazz belum dikonfigurasi. Isi kredensial di Dashboard Admin -> Pengaturan API.",
        finishedAt: new Date(),
      },
    });
    return { ok: false, error: "API Digiflazz belum dikonfigurasi." };
  }

  const res = await digiflazzFetchPriceList();
  if (!res.ok || !Array.isArray(res.data)) {
    await prisma.productSyncLog.update({
      where: { id: syncLog.id },
      data: {
        status: "FAILED",
        errorMessage: res.error ?? "Gagal mengambil daftar harga Digiflazz.",
        responseMeta: (res.raw ?? Prisma.JsonNull) as Prisma.InputJsonValue,
        finishedAt: new Date(),
      },
    });
    return { ok: false, error: res.error ?? "Gagal mengambil daftar harga Digiflazz." };
  }

  const settings = await prisma.websiteSetting.findUnique({ where: { id: "default" } });
  const globalMarginType = settings?.globalMarginType ?? "PERCENT";
  const globalMarginValue = Number(settings?.globalMarginValue ?? 5);
  const globalRoundingMode = settings?.globalRoundingMode ?? "UP_100";

  let createdCount = 0;
  let updatedCount = 0;
  let disabledCount = 0;

  const categories = await prisma.category.findMany();
  const catByBrand = new Map<string, (typeof categories)[number]>();
  for (const cat of categories) {
    if (cat.brandMatch) catByBrand.set(cat.brandMatch.toUpperCase(), cat);
    catByBrand.set(cat.name.toUpperCase(), cat);
  }

  for (const item of res.data) {
    const brandKey = (item.brand || item.category || "LAINNYA").trim().toUpperCase();
    let category = catByBrand.get(brandKey);

    if (!category) {
      const slug = slugify(brandKey) || "lainnya";
      category = await prisma.category.upsert({
        where: { slug },
        update: {},
        create: {
          slug,
          name: item.brand || item.category || "Produk Digital",
          brandMatch: brandKey,
          groupType: item.category?.toUpperCase().includes("GAME") ? "GAME" : "OTHER",
          requiresZoneId: brandKey.includes("MOBILE LEGENDS"),
          isActive: true,
          isFeatured: false,
          sortOrder: 99,
        },
      });
      catByBrand.set(brandKey, category);
    }

    const existing = await prisma.product.findFirst({
      where: {
        OR: [{ supplierSkuCode: item.buyer_sku_code }, { skuCode: item.buyer_sku_code }],
      },
    });

    const isAvailable = Boolean(item.buyer_product_status && item.seller_product_status);
    const computedSellPrice = calculateSellPrice({
      costPrice: Number(item.price),
      globalMarginType,
      globalMarginValue,
      globalRoundingMode,
      categoryMarginType: category.marginType,
      categoryMarginValue: category.marginValue !== null ? Number(category.marginValue) : null,
      categoryRoundingMode: category.roundingMode,
      productMarginType: existing?.customMarginType,
      productMarginValue: existing?.customMarginVal !== null && existing?.customMarginVal !== undefined ? Number(existing.customMarginVal) : null,
    });

    if (!existing) {
      await prisma.product.create({
        data: {
          categoryId: category.id,
          skuCode: item.buyer_sku_code,
          supplierSkuCode: item.buyer_sku_code,
          name: item.product_name,
          brand: item.brand,
          productType: item.type || "Umum",
          description: item.desc || null,
          costPrice: item.price,
          sellPrice: computedSellPrice,
          buyerProductStatus: item.buyer_product_status,
          sellerProductStatus: item.seller_product_status,
          supplierAvailable: isAvailable,
          isManual: false,
          isActive: isAvailable,
          unlimitedStock: item.unlimited_stock,
          stock: item.unlimited_stock ? null : item.stock,
          cutOffStart: item.start_cut_off || null,
          cutOffEnd: item.end_cut_off || null,
          supplierPayload: item as unknown as Prisma.InputJsonValue,
          lastSyncedAt: new Date(),
        },
      });
      createdCount += 1;
    } else {
      const nextSellPrice = existing.useCustomPrice ? Number(existing.sellPrice) : computedSellPrice;
      await prisma.product.update({
        where: { id: existing.id },
        data: {
          costPrice: item.price,
          sellPrice: nextSellPrice,
          buyerProductStatus: item.buyer_product_status,
          sellerProductStatus: item.seller_product_status,
          supplierAvailable: isAvailable,
          isActive: existing.isManual ? existing.isActive : isAvailable && existing.isActive,
          unlimitedStock: item.unlimited_stock,
          stock: item.unlimited_stock ? null : item.stock,
          cutOffStart: item.start_cut_off || null,
          cutOffEnd: item.end_cut_off || null,
          supplierPayload: item as unknown as Prisma.InputJsonValue,
          lastSyncedAt: new Date(),
        },
      });
      updatedCount += 1;
      if (!isAvailable) disabledCount += 1;
    }
  }

  await prisma.productSyncLog.update({
    where: { id: syncLog.id },
    data: {
      status: "SUCCESS",
      totalFetched: res.data.length,
      createdCount,
      updatedCount,
      disabledCount,
      finishedAt: new Date(),
    },
  });

  return {
    ok: true,
    totalFetched: res.data.length,
    createdCount,
    updatedCount,
    disabledCount,
  };
}

// ============================================================
// 2. PAYMENT CHANNELS SYNC (TRIPAY)
// ============================================================

export async function syncTripayChannels() {
  const res = await tripayGetPaymentChannels();
  if (!res.ok || !Array.isArray(res.data)) {
    return { ok: false, error: res.error ?? "Gagal sinkronisasi channel Tripay." };
  }

  let count = 0;
  for (let idx = 0; idx < res.data.length; idx++) {
    const ch = res.data[idx];
    const feeFlat = Number(ch.total_fee?.flat ?? ch.fee_customer?.flat ?? 0);
    const feePercent = Number(ch.total_fee?.percent ?? ch.fee_customer?.percent ?? 0);

    await prisma.paymentChannel.upsert({
      where: { code: ch.code },
      update: {
        name: ch.name,
        group: ch.group,
        iconUrl: ch.icon_url,
        feeFlat,
        feePercent,
        minAmount: Number(ch.minimum_amount ?? 1000),
        maxAmount: Number(ch.maximum_amount ?? 10000000),
        isActive: Boolean(ch.active),
        sortOrder: idx + 1,
        rawMeta: ch as unknown as Prisma.InputJsonValue,
        lastSyncedAt: new Date(),
      },
      create: {
        code: ch.code,
        name: ch.name,
        group: ch.group,
        iconUrl: ch.icon_url,
        feeFlat,
        feePercent,
        minAmount: Number(ch.minimum_amount ?? 1000),
        maxAmount: Number(ch.maximum_amount ?? 10000000),
        isActive: Boolean(ch.active),
        sortOrder: idx + 1,
        rawMeta: ch as unknown as Prisma.InputJsonValue,
        lastSyncedAt: new Date(),
      },
    });
    count += 1;
  }

  return { ok: true, count };
}

// ============================================================
// 3. MARK PAYMENT VERIFIED & TRIGGER TOP-UP (STRICT GUARD)
// ============================================================

export async function markPaymentVerifiedAndQueueTopup(params: {
  transactionId: string;
  source: "TRIPAY" | "ADMIN" | "WORKER";
  actorId?: string;
  reference?: string;
  payload?: unknown;
}) {
  // Atomic state transition prevents duplicate processing on concurrent callbacks
  const updated = await prisma.transaction.updateMany({
    where: {
      id: params.transactionId,
      status: { in: [TransactionStatus.UNPAID, TransactionStatus.EXPIRED] },
    },
    data: {
      status: TransactionStatus.PAID,
      paidAt: new Date(),
      paymentVerifiedAt: new Date(),
    },
  });

  if (updated.count === 0) {
    return { ok: true, alreadyProcessed: true };
  }

  await prisma.paymentInvoice.updateMany({
    where: { transactionId: params.transactionId },
    data: { status: "PAID", paidAt: new Date() },
  });

  const trx = await prisma.transaction.findUnique({ where: { id: params.transactionId } });
  if (!trx) return { ok: false, error: "Transaksi tidak ditemukan." };

  await logTransactionEvent({
    transactionId: trx.id,
    actorType: params.source,
    actorId: params.actorId,
    event: "PAYMENT_VERIFIED",
    fromStatus: TransactionStatus.UNPAID,
    toStatus: TransactionStatus.PAID,
    message: `Pembayaran terverifikasi (${params.source}${params.reference ? ` • Ref: ${params.reference}` : ""}). Menjadwalkan top-up otomatis.`,
    payload: params.payload,
  });

  if (trx.contactWhatsapp) {
    await enqueueJob({
      type: JobType.SEND_NOTIFICATION,
      idempotencyKey: `notif-paid-${trx.id}`,
      payload: {
        transactionId: trx.id,
        channel: NotificationChannel.WHATSAPP,
        recipient: trx.contactWhatsapp,
        eventType: "PAYMENT_RECEIVED",
        title: "Pembayaran Diterima",
        message: `Pembayaran untuk invoice *${trx.invoiceNumber}* (${trx.productName}) telah diverifikasi. Pesanan sedang diproses otomatis.`,
      },
    });
  }

  await enqueueJob({
    type: JobType.PROCESS_TOPUP,
    idempotencyKey: `topup-${trx.id}-attempt-0`,
    payload: { transactionId: trx.id },
  });

  return { ok: true, alreadyProcessed: false, transaction: trx };
}

// ============================================================
// 4. PROCESS TOP-UP TO DIGIFLAZZ (IDEMPOTENT, CONSISTENT REF_ID)
// ============================================================

export async function processTopupTransaction(
  transactionId: string,
  options?: { actorType?: "WORKER" | "ADMIN" | "SYSTEM"; actorId?: string; isRetry?: boolean }
) {
  const actorType = options?.actorType ?? "WORKER";

  const existing = await prisma.transaction.findUnique({
    where: { id: transactionId },
    include: { product: true },
  });

  if (!existing) {
    return { ok: false, error: "Transaksi tidak ditemukan." };
  }

  // HARD SECURITY RULE: Never send to Digiflazz before payment is verified!
  if (!existing.paymentVerifiedAt) {
    return { ok: false, error: "Pembayaran belum terverifikasi. Pengiriman ke supplier diblokir." };
  }

  if (existing.status === TransactionStatus.SUCCESS) {
    return { ok: true, alreadySucceeded: true, transaction: existing };
  }

  const allowedFrom = options?.isRetry
    ? [TransactionStatus.FAILED, TransactionStatus.PAID, TransactionStatus.PROCESSING]
    : [TransactionStatus.PAID];

  // Atomic lock prevents race conditions / double top-up
  const locked = await prisma.transaction.updateMany({
    where: {
      id: transactionId,
      status: { in: allowedFrom },
    },
    data: {
      status: TransactionStatus.PROCESSING,
      processingAt: new Date(),
      topupAttemptCount: { increment: 1 },
    },
  });

  if (locked.count === 0) {
    return { ok: false, error: `Transaksi sedang diproses atau berstatus ${existing.status}.` };
  }

  const sku = existing.product.supplierSkuCode || existing.skuCode;
  const loaded = await loadDigiflazzConfig();
  if (!loaded.configured || !loaded.isEnabled) {
    await prisma.transaction.update({
      where: { id: transactionId },
      data: {
        status: TransactionStatus.FAILED,
        failedAt: new Date(),
        supplierStatus: "UNCONFIGURED",
        supplierMessage: "API Digiflazz belum dikonfigurasi atau dinonaktifkan.",
      },
    });
    await logTransactionEvent({
      transactionId,
      actorType,
      actorId: options?.actorId,
      event: "TOPUP_SKIPPED_UNCONFIGURED",
      fromStatus: TransactionStatus.PROCESSING,
      toStatus: TransactionStatus.FAILED,
      message: "API Digiflazz belum dikonfigurasi atau dinonaktifkan. Silakan konfigurasi di Pengaturan API lalu proses ulang.",
    });
    return { ok: false, error: "API Digiflazz belum dikonfigurasi atau dinonaktifkan." };
  }

  // ALWAYS reuse existing.supplierRefId for safe idempotency against Digiflazz!
  const digiRes = await digiflazzTransaction({
    buyerSkuCode: sku,
    customerNo: existing.customerNo,
    refId: existing.supplierRefId,
  });

  const data = digiRes.data;
  const statusStr = data?.status ?? (digiRes.ok ? "Pending" : "Gagal");

  let nextStatus: TransactionStatus = TransactionStatus.PROCESSING;
  if (statusStr.toLowerCase() === "sukses") {
    nextStatus = TransactionStatus.SUCCESS;
  } else if (statusStr.toLowerCase() === "gagal" || !digiRes.ok) {
    nextStatus = TransactionStatus.FAILED;
  }

  const updated = await prisma.transaction.update({
    where: { id: transactionId },
    data: {
      status: nextStatus,
      supplierTrxId: data?.trx_id ?? existing.supplierTrxId,
      supplierSn: data?.sn ?? existing.supplierSn,
      supplierStatus: statusStr,
      supplierMessage: data?.message ?? digiRes.error ?? null,
      supplierLastReq: { buyer_sku_code: sku, customer_no: existing.customerNo, ref_id: existing.supplierRefId },
      supplierLastRes: (digiRes.raw ?? Prisma.JsonNull) as Prisma.InputJsonValue,
      ...(nextStatus === TransactionStatus.SUCCESS ? { completedAt: new Date() } : {}),
      ...(nextStatus === TransactionStatus.FAILED ? { failedAt: new Date() } : {}),
    },
  });

  await logTransactionEvent({
    transactionId,
    actorType,
    actorId: options?.actorId,
    event: `DIGIFLAZZ_${nextStatus}`,
    fromStatus: TransactionStatus.PROCESSING,
    toStatus: nextStatus,
    message: `Respons Digiflazz: ${statusStr} — ${data?.message ?? digiRes.error ?? "Menunggu pembaruan"}`,
    payload: digiRes.raw,
  });

  if (nextStatus === TransactionStatus.SUCCESS && existing.contactWhatsapp) {
    await enqueueJob({
      type: JobType.SEND_NOTIFICATION,
      idempotencyKey: `notif-success-${existing.id}`,
      payload: {
        transactionId: existing.id,
        channel: NotificationChannel.WHATSAPP,
        recipient: existing.contactWhatsapp,
        eventType: "TOPUP_SUCCESS",
        title: "Top-Up Berhasil",
        message: `Top-up *${existing.productName}* untuk ID *${existing.customerNo}* berhasil! Invoice: ${existing.invoiceNumber}${data?.sn ? `\nSN/Ref: ${data.sn}` : ""}`,
      },
    });
  } else if (nextStatus === TransactionStatus.FAILED) {
    await sendNotification({
      transactionId: existing.id,
      channel: NotificationChannel.SYSTEM,
      recipient: "admin",
      eventType: "SUPPLIER_ALERT",
      title: `Top-Up Gagal: ${existing.invoiceNumber}`,
      message: `Produk ${existing.productName} gagal diproses oleh Digiflazz: ${data?.message ?? digiRes.error ?? "Unknown error"}`,
    });
    if (existing.contactWhatsapp) {
      await enqueueJob({
        type: JobType.SEND_NOTIFICATION,
        idempotencyKey: `notif-failed-${existing.id}`,
        payload: {
          transactionId: existing.id,
          channel: NotificationChannel.WHATSAPP,
          recipient: existing.contactWhatsapp,
          eventType: "TOPUP_FAILED",
          title: "Top-Up Gagal",
          message: `Mohon maaf, pesanan *${existing.invoiceNumber}* (${existing.productName}) mengalami kendala supplier. Tim kami sedang melakukan pengecekan.`,
        },
      });
    }
  } else if (nextStatus === TransactionStatus.PROCESSING) {
    // Schedule status poll after 30 seconds
    await enqueueJob({
      type: JobType.CHECK_TOPUP_STATUS,
      idempotencyKey: `poll-${existing.id}-${existing.topupAttemptCount + 1}`,
      runAt: new Date(Date.now() + 30_000),
      payload: { transactionId: existing.id },
    });
  }

  return { ok: nextStatus !== TransactionStatus.FAILED, transaction: updated };
}

// ============================================================
// 5. EXPIRE OVERDUE INVOICES & RECONCILE TRIPAY
// ============================================================

export async function expireOverdueInvoices() {
  const now = new Date();
  const overdueInvoices = await prisma.paymentInvoice.findMany({
    where: {
      status: "UNPAID",
      expiredAt: { lt: now },
    },
    include: { transaction: true },
    take: 100,
  });

  let expiredCount = 0;
  for (const inv of overdueInvoices) {
    if (inv.transaction.status !== TransactionStatus.UNPAID) continue;

    await prisma.$transaction([
      prisma.paymentInvoice.update({
        where: { id: inv.id },
        data: { status: "EXPIRED" },
      }),
      prisma.transaction.update({
        where: { id: inv.transactionId },
        data: { status: TransactionStatus.EXPIRED, expiredAt: now },
      }),
    ]);

    await logTransactionEvent({
      transactionId: inv.transactionId,
      actorType: "WORKER",
      event: "INVOICE_EXPIRED",
      fromStatus: TransactionStatus.UNPAID,
      toStatus: TransactionStatus.EXPIRED,
      message: "Invoice pembayaran telah melewati batas waktu dan dibatalkan otomatis.",
    });

    if (inv.transaction.contactWhatsapp) {
      await sendNotification({
        transactionId: inv.transactionId,
        channel: NotificationChannel.WHATSAPP,
        recipient: inv.transaction.contactWhatsapp,
        eventType: "INVOICE_EXPIRED",
        title: "Invoice Kedaluwarsa",
        message: `Invoice *${inv.transaction.invoiceNumber}* telah kedaluwarsa. Silakan buat pesanan baru jika masih ingin melakukan top-up.`,
      });
    }
    expiredCount += 1;
  }

  return { expiredCount };
}

export async function reconcileTripayPayments() {
  const loaded = await loadTripayConfig();
  if (!loaded.configured) {
    return { ok: false, checked: 0, paid: 0, message: "API Tripay belum dikonfigurasi." };
  }

  const pendingInvoices = await prisma.paymentInvoice.findMany({
    where: { status: "UNPAID", reference: { not: null } },
    take: 50,
    orderBy: { createdAt: "asc" },
  });

  let paidCount = 0;
  for (const inv of pendingInvoices) {
    if (!inv.reference) continue;
    const detail = await tripayGetTransactionDetail(inv.reference);
    if (!detail.ok || !detail.data) continue;

    const status = detail.data.status.toUpperCase();
    if (status === "PAID") {
      const res = await markPaymentVerifiedAndQueueTopup({
        transactionId: inv.transactionId,
        source: "WORKER",
        reference: inv.reference,
        payload: detail.raw,
      });
      if (res.ok && !res.alreadyProcessed) paidCount += 1;
    } else if (status === "EXPIRED" || status === "FAILED") {
      await prisma.paymentInvoice.update({ where: { id: inv.id }, data: { status } });
      await prisma.transaction.updateMany({
        where: { id: inv.transactionId, status: TransactionStatus.UNPAID },
        data: { status: TransactionStatus.EXPIRED, expiredAt: new Date() },
      });
    }
  }

  return { ok: true, checked: pendingInvoices.length, paid: paidCount };
}

// ============================================================
// 6. BACKGROUND JOB QUEUE RUNNER
// ============================================================

export async function processPendingJobs(limit = 15, workerId = "api-runner") {
  const now = new Date();
  const jobs = await prisma.backgroundJob.findMany({
    where: {
      status: JobStatus.PENDING,
      runAt: { lte: now },
    },
    orderBy: { runAt: "asc" },
    take: limit,
  });

  let processed = 0;
  let failed = 0;

  for (const job of jobs) {
    const claimed = await prisma.backgroundJob.updateMany({
      where: { id: job.id, status: JobStatus.PENDING },
      data: {
        status: JobStatus.RUNNING,
        lockedAt: new Date(),
        lockedBy: workerId,
        attempts: { increment: 1 },
      },
    });
    if (claimed.count === 0) continue;

    try {
      const payload = (job.payload ?? {}) as Record<string, unknown>;
      let result: unknown = null;

      switch (job.type) {
        case JobType.SYNC_PRODUCTS:
          result = await syncDigiflazzProducts(String(payload.triggeredBy ?? "WORKER"));
          break;
        case JobType.PROCESS_TOPUP:
          result = await processTopupTransaction(String(payload.transactionId), { actorType: "WORKER" });
          break;
        case JobType.CHECK_TOPUP_STATUS:
          result = await processTopupTransaction(String(payload.transactionId), { actorType: "WORKER", isRetry: true });
          break;
        case JobType.EXPIRE_INVOICES:
          result = await expireOverdueInvoices();
          break;
        case JobType.RECONCILE_PAYMENTS:
          result = await reconcileTripayPayments();
          break;
        case JobType.SEND_NOTIFICATION:
          result = await sendNotification({
            transactionId: payload.transactionId ? String(payload.transactionId) : null,
            channel: (payload.channel as NotificationChannel) ?? NotificationChannel.SYSTEM,
            recipient: String(payload.recipient ?? ""),
            eventType: (payload.eventType as "PAYMENT_RECEIVED") ?? "SUPPLIER_ALERT",
            title: String(payload.title ?? "Notifikasi"),
            message: String(payload.message ?? ""),
          });
          break;
        default:
          result = { skipped: true };
      }

      await prisma.backgroundJob.update({
        where: { id: job.id },
        data: {
          status: JobStatus.COMPLETED,
          completedAt: new Date(),
          result: (result ?? Prisma.JsonNull) as Prisma.InputJsonValue,
        },
      });
      processed += 1;
    } catch (err) {
      const message = err instanceof Error ? err.message : "Job execution error";
      const attempts = job.attempts + 1;
      const shouldRetry = attempts < job.maxAttempts;
      await prisma.backgroundJob.update({
        where: { id: job.id },
        data: {
          status: shouldRetry ? JobStatus.PENDING : JobStatus.FAILED,
          runAt: shouldRetry ? new Date(Date.now() + attempts * 30_000) : job.runAt,
          lastError: message,
        },
      });
      failed += 1;
    }
  }

  return { picked: jobs.length, processed, failed };
}
