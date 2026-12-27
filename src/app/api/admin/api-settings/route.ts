import { NextResponse } from "next/server";
import { ApiMode, ApiProvider, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireAdminApi } from "@/lib/auth";
import { apiSettingUpdateSchema } from "@/lib/validation";
import { decryptJson, encryptJson } from "@/lib/crypto";
import { logAudit } from "@/lib/audit";
import { getClientIp, maskSecret } from "@/lib/utils";

const SECRET_FIELDS = new Set(["apiKey", "privateKey", "webhookSecret", "apiToken"]);

export async function GET() {
  const auth = await requireAdminApi("api.manage");
  if (!auth.ok) return auth.response;

  const settings = await prisma.apiSetting.findMany({ orderBy: { provider: "asc" } });
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

  // NEVER return plaintext secrets to the browser! Only masked previews + configured flags.
  const sanitized = settings.map((s) => {
    const decrypted = s.encryptedConfig ? decryptJson<Record<string, string>>(s.encryptedConfig) : null;
    const maskedFields: Record<string, string> = {};
    const configuredFields: string[] = [];

    if (decrypted) {
      for (const [key, val] of Object.entries(decrypted)) {
        if (val && val.trim().length > 0) {
          configuredFields.push(key);
          maskedFields[key] = SECRET_FIELDS.has(key) ? maskSecret(val) : val;
        } else {
          maskedFields[key] = "";
        }
      }
    }

    return {
      provider: s.provider,
      mode: s.mode,
      isEnabled: s.isEnabled,
      configured: configuredFields.length > 0,
      configuredFields,
      fields: maskedFields,
      lastTestAt: s.lastTestAt,
      lastTestStatus: s.lastTestStatus,
      lastTestMessage: s.lastTestMessage,
      lastBalance: s.lastBalance !== null ? Number(s.lastBalance) : null,
      webhookUrl:
        s.provider === "TRIPAY"
          ? `${baseUrl}/api/webhooks/tripay`
          : s.provider === "DIGIFLAZZ"
          ? `${baseUrl}/api/webhooks/digiflazz`
          : null,
      updatedAt: s.updatedAt,
    };
  });

  return NextResponse.json({ settings: sanitized });
}

export async function PUT(request: Request) {
  const auth = await requireAdminApi("api.manage");
  if (!auth.ok) return auth.response;

  const body = await request.json().catch(() => null);
  const parsed = apiSettingUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Input tidak valid." }, { status: 400 });
  }

  const provider = parsed.data.provider as ApiProvider;
  const existing = await prisma.apiSetting.findUnique({ where: { provider } });
  const prevConfig = existing?.encryptedConfig
    ? decryptJson<Record<string, string>>(existing.encryptedConfig) ?? {}
    : {};

  // Merge: keep previous secret value when admin leaves secret field blank
  const nextConfig: Record<string, string> = { ...prevConfig };
  for (const [key, rawVal] of Object.entries(parsed.data.config)) {
    if (rawVal === undefined) continue;
    const trimmed = rawVal.trim();
    if (SECRET_FIELDS.has(key)) {
      if (trimmed === "__CLEAR__") {
        nextConfig[key] = "";
      } else if (trimmed.length > 0 && !trimmed.includes("•")) {
        nextConfig[key] = trimmed;
      }
    } else {
      nextConfig[key] = trimmed;
    }
  }

  const configuredFields = Object.entries(nextConfig)
    .filter(([, v]) => v && v.trim().length > 0)
    .map(([k]) => k);

  const encryptedConfig = configuredFields.length > 0 ? encryptJson(nextConfig) : null;

  await prisma.apiSetting.upsert({
    where: { provider },
    update: {
      mode: parsed.data.mode as ApiMode,
      isEnabled: parsed.data.isEnabled,
      encryptedConfig,
      configMeta: { configuredFields } as Prisma.InputJsonValue,
      lastTestStatus: configuredFields.length > 0 ? "PENDING_TEST" : "UNCONFIGURED",
      lastTestMessage:
        configuredFields.length > 0
          ? "Konfigurasi disimpan terenkripsi (AES-256-GCM). Klik Uji Koneksi untuk verifikasi."
          : "Belum dikonfigurasi.",
    },
    create: {
      provider,
      mode: parsed.data.mode as ApiMode,
      isEnabled: parsed.data.isEnabled,
      encryptedConfig,
      configMeta: { configuredFields } as Prisma.InputJsonValue,
      lastTestStatus: configuredFields.length > 0 ? "PENDING_TEST" : "UNCONFIGURED",
    },
  });

  await logAudit({
    adminId: auth.admin.id,
    adminEmail: auth.admin.email,
    action: "API_SETTING_UPDATE",
    entityType: "API_SETTING",
    entityId: provider,
    summary: `Memperbarui konfigurasi ${provider} (mode: ${parsed.data.mode}, aktif: ${parsed.data.isEnabled}, field terisi: ${configuredFields.join(", ") || "kosong"}).`,
    ipAddress: getClientIp(request.headers),
  });

  return NextResponse.json({ ok: true, configuredFields });
}
