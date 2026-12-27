import { z } from "zod";

export const setupAdminSchema = z.object({
  name: z.string().trim().min(2, "Nama minimal 2 karakter").max(80),
  email: z.string().trim().email("Format email tidak valid").toLowerCase(),
  password: z
    .string()
    .min(10, "Password minimal 10 karakter")
    .regex(/[A-Z]/, "Password harus mengandung huruf besar")
    .regex(/[0-9]/, "Password harus mengandung angka"),
  setupToken: z.string().optional(),
});

export const loginSchema = z.object({
  email: z.string().trim().email("Email tidak valid").toLowerCase(),
  password: z.string().min(1, "Password wajib diisi"),
});

export const registerUserSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email().toLowerCase(),
  phone: z.string().trim().min(8).max(20).optional(),
  password: z.string().min(8, "Password minimal 8 karakter"),
});

export const checkoutSchema = z.object({
  productId: z.string().min(1, "Pilih nominal top-up terlebih dahulu"),
  paymentChannelCode: z.string().min(1, "Pilih metode pembayaran"),
  targetUserId: z.string().trim().min(1, "User ID wajib diisi").max(64),
  targetZoneId: z.string().trim().max(32).optional().nullable(),
  contactWhatsapp: z.string().trim().max(24).optional().nullable(),
  contactEmail: z.string().trim().email("Format email tidak valid").optional().or(z.literal("")).nullable(),
  promoCode: z.string().trim().max(32).optional().nullable(),
  idempotencyKey: z.string().trim().max(80).optional().nullable(),
}).refine(
  (data) => Boolean((data.contactWhatsapp && data.contactWhatsapp.length >= 9) || (data.contactEmail && data.contactEmail.length >= 5)),
  { message: "Masukkan nomor WhatsApp atau email yang valid untuk notifikasi.", path: ["contactWhatsapp"] }
);

export const apiSettingUpdateSchema = z.object({
  provider: z.enum(["DIGIFLAZZ", "TRIPAY", "WHATSAPP"]),
  mode: z.enum(["SANDBOX", "PRODUCTION"]),
  isEnabled: z.boolean(),
  config: z.record(z.string(), z.string().optional()),
});

export const productUpdateSchema = z.object({
  name: z.string().trim().min(2).max(160).optional(),
  categoryId: z.string().min(1).optional(),
  skuCode: z.string().trim().min(2).max(64).optional(),
  supplierSkuCode: z.string().trim().max(64).nullable().optional(),
  costPrice: z.number().min(0).optional(),
  sellPrice: z.number().min(0).optional(),
  promoPrice: z.number().min(0).nullable().optional(),
  promoEndsAt: z.string().nullable().optional(),
  customMarginType: z.enum(["PERCENT", "FIXED"]).nullable().optional(),
  customMarginVal: z.number().min(0).nullable().optional(),
  useCustomPrice: z.boolean().optional(),
  isActive: z.boolean().optional(),
  isFeatured: z.boolean().optional(),
  sortOrder: z.number().int().min(0).optional(),
  description: z.string().max(1000).nullable().optional(),
});

export const productCreateSchema = z.object({
  categoryId: z.string().min(1),
  skuCode: z.string().trim().min(2).max(64),
  supplierSkuCode: z.string().trim().max(64).optional().nullable(),
  name: z.string().trim().min(2).max(160),
  productType: z.string().trim().max(64).default("Umum"),
  costPrice: z.number().min(0),
  sellPrice: z.number().min(0),
  promoPrice: z.number().min(0).optional().nullable(),
  isFeatured: z.boolean().default(false),
  isActive: z.boolean().default(true),
  sortOrder: z.number().int().min(0).default(0),
  description: z.string().max(1000).optional().nullable(),
});
