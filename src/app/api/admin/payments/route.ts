import { NextResponse } from "next/server";
import { FeePaidBy } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdminApi } from "@/lib/auth";
import { syncTripayChannels } from "@/services/automation";
import { logAudit } from "@/lib/audit";
import { getClientIp } from "@/lib/utils";

export async function GET() {
  const auth = await requireAdminApi("payments.view");
  if (!auth.ok) return auth.response;

  const [channels, invoices, callbacks] = await Promise.all([
    prisma.paymentChannel.findMany({ orderBy: [{ sortOrder: "asc" }, { group: "asc" }] }),
    prisma.paymentInvoice.findMany({
      orderBy: { createdAt: "desc" },
      take: 50,
      include: { transaction: { select: { invoiceNumber: true, categoryName: true, productName: true } } },
    }),
    prisma.paymentCallback.findMany({ orderBy: { createdAt: "desc" }, take: 50 }),
  ]);

  return NextResponse.json({
    channels: channels.map((c) => ({
      ...c,
      feeFlat: Number(c.feeFlat),
      feePercent: Number(c.feePercent),
      minAmount: Number(c.minAmount),
      maxAmount: Number(c.maxAmount),
    })),
    invoices: invoices.map((i) => ({
      ...i,
      amount: Number(i.amount),
      feeCustomer: Number(i.feeCustomer),
      feeMerchant: Number(i.feeMerchant),
      totalFee: Number(i.totalFee),
      amountReceived: Number(i.amountReceived),
    })),
    callbacks,
  });
}

const channelPatchSchema = z.object({
  id: z.string().min(1),
  isActive: z.boolean().optional(),
  feeFlat: z.number().min(0).optional(),
  feePercent: z.number().min(0).optional(),
  feePaidBy: z.enum(["CUSTOMER", "MERCHANT"]).optional(),
  sortOrder: z.number().int().min(0).optional(),
});

export async function PATCH(request: Request) {
  const auth = await requireAdminApi("payments.manage");
  if (!auth.ok) return auth.response;

  const body = await request.json().catch(() => null);
  const parsed = channelPatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Data channel tidak valid." }, { status: 400 });
  }

  const d = parsed.data;
  const updated = await prisma.paymentChannel.update({
    where: { id: d.id },
    data: {
      ...(d.isActive !== undefined ? { isActive: d.isActive } : {}),
      ...(d.feeFlat !== undefined ? { feeFlat: d.feeFlat } : {}),
      ...(d.feePercent !== undefined ? { feePercent: d.feePercent } : {}),
      ...(d.feePaidBy !== undefined ? { feePaidBy: d.feePaidBy as FeePaidBy } : {}),
      ...(d.sortOrder !== undefined ? { sortOrder: d.sortOrder } : {}),
    },
  });

  await logAudit({
    adminId: auth.admin.id,
    adminEmail: auth.admin.email,
    action: "PAYMENT_CHANNEL_UPDATE",
    entityType: "PAYMENT_CHANNEL",
    entityId: updated.id,
    summary: `Memperbarui channel pembayaran ${updated.code} (aktif: ${updated.isActive}).`,
    ipAddress: getClientIp(request.headers),
  });

  return NextResponse.json({ ok: true });
}

export async function POST(request: Request) {
  const auth = await requireAdminApi("payments.manage");
  if (!auth.ok) return auth.response;

  const res = await syncTripayChannels();
  await logAudit({
    adminId: auth.admin.id,
    adminEmail: auth.admin.email,
    action: "PAYMENT_CHANNELS_SYNC",
    entityType: "PAYMENT_CHANNEL",
    summary: res.ok ? `Sinkronisasi ${res.count} channel pembayaran Tripay berhasil.` : `Sinkronisasi Tripay gagal: ${res.error}`,
    ipAddress: getClientIp(request.headers),
  });

  if (!res.ok) {
    return NextResponse.json({ ok: false, error: res.error }, { status: 400 });
  }
  return NextResponse.json(res);
}
