import { NextResponse } from "next/server";
import { Prisma, TransactionStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { checkoutSchema } from "@/lib/validation";
import { getSessionUser, verifyCsrfOrigin } from "@/lib/auth";
import { checkRateLimit } from "@/lib/rate-limit";
import { calculatePaymentFee, getEffectiveProductPrice } from "@/lib/pricing";
import { generateInvoiceNumber, generateRefId, getClientIp } from "@/lib/utils";
import { loadTripayConfig } from "@/lib/integrations/config";
import { tripayCreateTransaction } from "@/lib/integrations/tripay";
import { logTransactionEvent } from "@/lib/audit";

export async function POST(request: Request) {
  if (!verifyCsrfOrigin(request)) {
    return NextResponse.json({ error: "Permintaan lintas origin ditolak." }, { status: 403 });
  }

  const ip = getClientIp(request.headers);
  const rl = checkRateLimit(`checkout:${ip}`, 15, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Terlalu banyak permintaan checkout. Silakan tunggu sebentar." }, { status: 429 });
  }

  try {
    const settings = await prisma.websiteSetting.findUnique({ where: { id: "default" } });
    if (settings?.maintenanceMode) {
      return NextResponse.json(
        { error: settings.maintenanceMessage || "Website sedang dalam pemeliharaan. Transaksi sementara ditutup." },
        { status: 503 }
      );
    }

    const body = await request.json();
    const parsed = checkoutSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Data checkout tidak valid." }, { status: 400 });
    }

    const data = parsed.data;

    // Idempotency check if frontend sends a key
    if (data.idempotencyKey) {
      const existingTrx = await prisma.transaction.findUnique({
        where: { idempotencyKey: data.idempotencyKey },
      });
      if (existingTrx) {
        return NextResponse.json({ ok: true, invoiceNumber: existingTrx.invoiceNumber, deduplicated: true });
      }
    }

    const [product, channel, user, tripayCfg] = await Promise.all([
      prisma.product.findUnique({ where: { id: data.productId }, include: { category: true } }),
      prisma.paymentChannel.findUnique({ where: { code: data.paymentChannelCode } }),
      getSessionUser(),
      loadTripayConfig(),
    ]);

    if (!product || !product.isActive || !product.category.isActive) {
      return NextResponse.json({ error: "Produk tidak ditemukan atau sedang nonaktif." }, { status: 404 });
    }
    if (!product.isManual && !product.supplierAvailable) {
      return NextResponse.json({ error: "Produk sedang gangguan pada supplier." }, { status: 400 });
    }
    if (product.category.requiresZoneId && (!data.targetZoneId || data.targetZoneId.trim().length === 0)) {
      return NextResponse.json(
        { error: `${product.category.zoneIdLabel || "Zone ID"} wajib diisi untuk ${product.category.name}.` },
        { status: 400 }
      );
    }
    if (!channel || !channel.isActive) {
      return NextResponse.json({ error: "Metode pembayaran tidak tersedia." }, { status: 400 });
    }

    // Never fake payment success! Require real Tripay credentials (Sandbox or Production)
    if (!tripayCfg.configured || !tripayCfg.isEnabled) {
      return NextResponse.json(
        {
          error:
            "Payment gateway Tripay belum dikonfigurasi atau sedang nonaktif. Silakan hubungi administrator untuk mengaktifkan API Tripay (Sandbox/Production) di Dashboard Admin -> Pengaturan API.",
          code: "PAYMENT_GATEWAY_UNCONFIGURED",
        },
        { status: 503 }
      );
    }

    const pricing = getEffectiveProductPrice(product);
    let discountAmount = 0;
    let appliedPromoId: string | null = null;

    if (data.promoCode && data.promoCode.trim().length > 0) {
      const code = data.promoCode.trim().toUpperCase();
      const promo = await prisma.promotion.findUnique({ where: { code } });
      const now = new Date();
      if (
        promo &&
        promo.isActive &&
        (!promo.startsAt || promo.startsAt <= now) &&
        (!promo.endsAt || promo.endsAt >= now) &&
        (promo.usageLimit === null || promo.usedCount < promo.usageLimit) &&
        pricing.effectivePrice >= Number(promo.minPurchase)
      ) {
        discountAmount =
          promo.discountType === "PERCENT"
            ? (pricing.effectivePrice * Number(promo.discountValue)) / 100
            : Number(promo.discountValue);
        if (promo.maxDiscount !== null && discountAmount > Number(promo.maxDiscount)) {
          discountAmount = Number(promo.maxDiscount);
        }
        discountAmount = Math.min(Math.round(discountAmount), Math.round(pricing.effectivePrice));
        appliedPromoId = promo.id;
      }
    }

    const subtotal = Math.max(0, Math.round(pricing.effectivePrice - discountAmount));
    const fees = calculatePaymentFee(subtotal, channel);
    const totalAmount = subtotal + fees.feeCustomer;

    if (totalAmount < Number(channel.minAmount) || totalAmount > Number(channel.maxAmount)) {
      return NextResponse.json(
        {
          error: `Nominal transaksi untuk ${channel.name} harus antara Rp ${Number(channel.minAmount).toLocaleString("id-ID")} dan Rp ${Number(channel.maxAmount).toLocaleString("id-ID")}.`,
        },
        { status: 400 }
      );
    }

    const invoiceNumber = generateInvoiceNumber("INV");
    const supplierRefId = generateRefId(invoiceNumber);
    const customerNo = data.targetZoneId?.trim()
      ? `${data.targetUserId.trim()}${data.targetZoneId.trim()}`
      : data.targetUserId.trim();

    const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
    const expiryMinutes = settings?.invoiceExpiryMinutes ?? 60;

    // Request closed payment invoice from Tripay
    const tripayRes = await tripayCreateTransaction({
      method: channel.code,
      merchantRef: invoiceNumber,
      amount: subtotal,
      customerName: user?.name || `Pelanggan ${data.targetUserId}`,
      customerEmail: data.contactEmail || user?.email || "no-reply@nexatopup.local",
      customerPhone: data.contactWhatsapp || user?.phone || "08000000000",
      orderItems: [
        {
          sku: product.skuCode,
          name: `${product.category.name} - ${product.name}`,
          price: subtotal,
          quantity: 1,
        },
      ],
      callbackUrl: `${baseUrl}/api/webhooks/tripay`,
      returnUrl: `${baseUrl}/order/${invoiceNumber}`,
      expiredMinutes: expiryMinutes,
    });

    if (!tripayRes.ok || !tripayRes.data) {
      return NextResponse.json(
        { error: tripayRes.error || "Gagal membuat invoice pembayaran di Tripay." },
        { status: 502 }
      );
    }

    const invData = tripayRes.data;
    const costPrice = Number(product.costPrice);
    const profitAmount = subtotal - costPrice - fees.feeMerchant;

    const trx = await prisma.$transaction(async (tx) => {
      if (appliedPromoId) {
        await tx.promotion.update({
          where: { id: appliedPromoId },
          data: { usedCount: { increment: 1 } },
        });
      }

      const created = await tx.transaction.create({
        data: {
          invoiceNumber,
          idempotencyKey: data.idempotencyKey ?? null,
          userId: user?.id ?? null,
          productId: product.id,
          promoId: appliedPromoId,
          categoryName: product.category.name,
          productName: product.name,
          skuCode: product.skuCode,
          mode: tripayCfg.mode,
          targetUserId: data.targetUserId.trim(),
          targetZoneId: data.targetZoneId?.trim() || null,
          customerNo,
          contactWhatsapp: data.contactWhatsapp?.trim() || null,
          contactEmail: data.contactEmail?.trim() || null,
          costPrice,
          sellPrice: pricing.effectivePrice,
          discountAmount,
          paymentFee: fees.feeCustomer,
          totalAmount: Number(invData.amount ?? totalAmount),
          profitAmount,
          paymentMethodCode: channel.code,
          paymentMethodName: channel.name,
          status: TransactionStatus.UNPAID,
          supplierRefId,
          clientIp: ip,
          userAgent: request.headers.get("user-agent"),
        },
      });

      await tx.paymentInvoice.create({
        data: {
          transactionId: created.id,
          channelId: channel.id,
          provider: "TRIPAY",
          mode: tripayCfg.mode,
          reference: invData.reference,
          merchantRef: invoiceNumber,
          paymentMethod: invData.payment_method,
          paymentName: invData.payment_name,
          amount: invData.amount,
          feeMerchant: invData.fee_merchant ?? fees.feeMerchant,
          feeCustomer: invData.fee_customer ?? fees.feeCustomer,
          totalFee: invData.total_fee ?? fees.totalFee,
          amountReceived: invData.amount_received ?? subtotal - fees.feeMerchant,
          payCode: invData.pay_code,
          payUrl: invData.pay_url,
          checkoutUrl: invData.checkout_url,
          qrString: invData.qr_string ?? null,
          qrUrl: invData.qr_url ?? null,
          instructions: (invData.instructions ?? Prisma.JsonNull) as Prisma.InputJsonValue,
          status: "UNPAID",
          expiredAt: invData.expired_time ? new Date(invData.expired_time * 1000) : new Date(Date.now() + expiryMinutes * 60_000),
          responsePayload: tripayRes.raw as Prisma.InputJsonValue,
        },
      });

      return created;
    });

    await logTransactionEvent({
      transactionId: trx.id,
      actorType: "CUSTOMER",
      actorId: user?.id ?? null,
      event: "INVOICE_CREATED",
      toStatus: TransactionStatus.UNPAID,
      message: `Invoice ${invoiceNumber} dibuat via Tripay (${channel.name}, Ref: ${invData.reference}).`,
    });

    return NextResponse.json({
      ok: true,
      invoiceNumber: trx.invoiceNumber,
      reference: invData.reference,
    });
  } catch (err) {
    console.error("[Checkout] error:", err);
    return NextResponse.json({ error: "Terjadi kesalahan saat memproses checkout." }, { status: 500 });
  }
}
