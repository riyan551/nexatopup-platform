import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdminApi } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { getClientIp } from "@/lib/utils";
import { Prisma } from "@prisma/client";

export async function GET() {
  const auth = await requireAdminApi("settings.manage");
  if (!auth.ok) return auth.response;

  const settings = await prisma.websiteSetting.findUnique({ where: { id: "default" } });
  return NextResponse.json({ settings });
}

const settingsSchema = z.object({
  siteName: z.string().min(2).max(60).optional(),
  tagline: z.string().max(160).optional(),
  description: z.string().max(400).optional(),
  logoUrl: z.string().max(300).nullable().optional(),
  faviconUrl: z.string().max(300).nullable().optional(),
  primaryColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  accentColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  contactWhatsapp: z.string().max(40).nullable().optional(),
  contactEmail: z.string().max(120).nullable().optional(),
  contactTelegram: z.string().max(120).nullable().optional(),
  helpContent: z.string().max(5000).nullable().optional(),
  bannersJson: z.unknown().optional(),
  maintenanceMode: z.boolean().optional(),
  maintenanceMessage: z.string().max(400).nullable().optional(),
  invoiceExpiryMinutes: z.number().int().min(10).max(1440).optional(),
  maxTopupRetries: z.number().int().min(1).max(10).optional(),
});

export async function PATCH(request: Request) {
  const auth = await requireAdminApi("settings.manage");
  if (!auth.ok) return auth.response;

  const body = await request.json().catch(() => null);
  const parsed = settingsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Pengaturan tidak valid." }, { status: 400 });
  }

  const d = parsed.data;
  const updated = await prisma.websiteSetting.update({
    where: { id: "default" },
    data: {
      ...(d.siteName !== undefined ? { siteName: d.siteName } : {}),
      ...(d.tagline !== undefined ? { tagline: d.tagline } : {}),
      ...(d.description !== undefined ? { description: d.description } : {}),
      ...(d.logoUrl !== undefined ? { logoUrl: d.logoUrl } : {}),
      ...(d.faviconUrl !== undefined ? { faviconUrl: d.faviconUrl } : {}),
      ...(d.primaryColor !== undefined ? { primaryColor: d.primaryColor } : {}),
      ...(d.accentColor !== undefined ? { accentColor: d.accentColor } : {}),
      ...(d.contactWhatsapp !== undefined ? { contactWhatsapp: d.contactWhatsapp } : {}),
      ...(d.contactEmail !== undefined ? { contactEmail: d.contactEmail } : {}),
      ...(d.contactTelegram !== undefined ? { contactTelegram: d.contactTelegram } : {}),
      ...(d.helpContent !== undefined ? { helpContent: d.helpContent } : {}),
      ...(d.bannersJson !== undefined ? { bannersJson: d.bannersJson as Prisma.InputJsonValue } : {}),
      ...(d.maintenanceMode !== undefined ? { maintenanceMode: d.maintenanceMode } : {}),
      ...(d.maintenanceMessage !== undefined ? { maintenanceMessage: d.maintenanceMessage } : {}),
      ...(d.invoiceExpiryMinutes !== undefined ? { invoiceExpiryMinutes: d.invoiceExpiryMinutes } : {}),
      ...(d.maxTopupRetries !== undefined ? { maxTopupRetries: d.maxTopupRetries } : {}),
    },
  });

  await logAudit({
    adminId: auth.admin.id,
    adminEmail: auth.admin.email,
    action: "WEBSITE_SETTINGS_UPDATE",
    entityType: "WEBSITE_SETTING",
    entityId: "default",
    summary: `Memperbarui pengaturan website (${updated.siteName}, maintenance: ${updated.maintenanceMode}).`,
    ipAddress: getClientIp(request.headers),
  });

  return NextResponse.json({ ok: true, settings: updated });
}
