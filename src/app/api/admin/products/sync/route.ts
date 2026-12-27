import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth";
import { syncDigiflazzProducts } from "@/services/automation";
import { logAudit } from "@/lib/audit";
import { getClientIp } from "@/lib/utils";

export async function POST(request: Request) {
  const auth = await requireAdminApi("products.manage");
  if (!auth.ok) return auth.response;

  const result = await syncDigiflazzProducts(auth.admin.email);
  await logAudit({
    adminId: auth.admin.id,
    adminEmail: auth.admin.email,
    action: "PRODUCT_SYNC_DIGIFLAZZ",
    entityType: "PRODUCT_SYNC",
    summary: result.ok
      ? `Sinkronisasi Digiflazz berhasil: ${result.totalFetched} produk (${result.createdCount} baru, ${result.updatedCount} diperbarui).`
      : `Sinkronisasi Digiflazz gagal: ${result.error}`,
    afterData: result,
    ipAddress: getClientIp(request.headers),
  });

  if (!result.ok) {
    return NextResponse.json({ ok: false, error: result.error }, { status: 400 });
  }
  return NextResponse.json(result);
}
