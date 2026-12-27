import { NextResponse } from "next/server";
import { ApiProvider } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdminApi } from "@/lib/auth";
import { digiflazzCheckBalance } from "@/lib/integrations/digiflazz";
import { tripayGetPaymentChannels } from "@/lib/integrations/tripay";
import { loadWhatsappConfig } from "@/lib/integrations/config";
import { logAudit } from "@/lib/audit";
import { getClientIp } from "@/lib/utils";

const testSchema = z.object({
  provider: z.enum(["DIGIFLAZZ", "TRIPAY", "WHATSAPP"]),
});

export async function POST(request: Request) {
  const auth = await requireAdminApi("api.manage");
  if (!auth.ok) return auth.response;

  const body = await request.json().catch(() => null);
  const parsed = testSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Provider tidak valid." }, { status: 400 });
  }

  const provider = parsed.data.provider as ApiProvider;
  let ok = false;
  let message = "";
  let balance: number | null = null;

  if (provider === ApiProvider.DIGIFLAZZ) {
    const res = await digiflazzCheckBalance();
    ok = res.ok;
    if (res.ok && res.data) {
      balance = Number(res.data.deposit ?? 0);
      message = `Terhubung ke Digiflazz! Sisa saldo deposit: Rp ${balance.toLocaleString("id-ID")}.`;
    } else {
      message = res.error || "Gagal terhubung ke Digiflazz.";
    }
  } else if (provider === ApiProvider.TRIPAY) {
    const res = await tripayGetPaymentChannels();
    ok = res.ok;
    if (res.ok && Array.isArray(res.data)) {
      const activeCount = res.data.filter((c) => c.active).length;
      message = `Terhubung ke Tripay! Ditemukan ${res.data.length} channel (${activeCount} aktif).`;
    } else {
      message = res.error || "Gagal terhubung ke Tripay.";
    }
  } else {
    const wa = await loadWhatsappConfig();
    ok = wa.configured;
    message = wa.configured
      ? `Konfigurasi WhatsApp API siap (${wa.config?.apiUrl}). Kirim notifikasi uji melalui transaksi.`
      : "URL atau Token WhatsApp API belum diisi.";
  }

  await prisma.apiSetting.update({
    where: { provider },
    data: {
      lastTestAt: new Date(),
      lastTestStatus: ok ? "CONNECTED" : message.includes("belum") ? "UNCONFIGURED" : "FAILED",
      lastTestMessage: message,
      ...(balance !== null ? { lastBalance: balance } : {}),
    },
  });

  await logAudit({
    adminId: auth.admin.id,
    adminEmail: auth.admin.email,
    action: "API_CONNECTION_TEST",
    entityType: "API_SETTING",
    entityId: provider,
    summary: `Uji koneksi ${provider}: ${ok ? "BERHASIL" : "GAGAL"} — ${message}`,
    ipAddress: getClientIp(request.headers),
  });

  return NextResponse.json({ ok, message, balance });
}
