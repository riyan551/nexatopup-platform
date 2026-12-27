import { ApiMode, ApiProvider, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { decryptJson } from "@/lib/crypto";

export interface DigiflazzConfig {
  username: string;
  apiKey: string;
  webhookSecret?: string;
}

export interface TripayConfig {
  merchantCode: string;
  apiKey: string;
  privateKey: string;
  callbackUrl?: string;
  returnUrl?: string;
}

export interface WhatsappConfig {
  apiUrl: string;
  apiToken: string;
  sender?: string;
  payloadFormat?: string; // GENERIC | FONNTE
}

export interface LoadedApiConfig<T> {
  provider: ApiProvider;
  mode: ApiMode;
  isEnabled: boolean;
  configured: boolean;
  config: T | null;
}

const SECRET_KEYS = new Set(["apiKey", "api_key", "privateKey", "private_key", "webhookSecret", "apiToken", "sign", "signature"]);

export function redactSecrets(obj: unknown): unknown {
  if (!obj || typeof obj !== "object") return obj;
  if (Array.isArray(obj)) return obj.map(redactSecrets);
  const out: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(obj as Record<string, unknown>)) {
    if (SECRET_KEYS.has(key)) {
      out[key] = val ? "[REDACTED]" : "";
    } else if (val && typeof val === "object") {
      out[key] = redactSecrets(val);
    } else {
      out[key] = val;
    }
  }
  return out;
}

export async function logApiCall(params: {
  provider: ApiProvider;
  mode: ApiMode;
  endpoint: string;
  method: string;
  statusCode?: number | null;
  durationMs?: number | null;
  success: boolean;
  refCode?: string | null;
  requestBody?: unknown;
  responseBody?: unknown;
  errorMessage?: string | null;
}) {
  try {
    await prisma.apiLog.create({
      data: {
        provider: params.provider,
        mode: params.mode,
        endpoint: params.endpoint,
        method: params.method,
        statusCode: params.statusCode ?? null,
        durationMs: params.durationMs ?? null,
        success: params.success,
        refCode: params.refCode ?? null,
        requestBody: params.requestBody ? (redactSecrets(params.requestBody) as Prisma.InputJsonValue) : Prisma.JsonNull,
        responseBody: params.responseBody ? (redactSecrets(params.responseBody) as Prisma.InputJsonValue) : Prisma.JsonNull,
        errorMessage: params.errorMessage ?? null,
      },
    });
  } catch (err) {
    console.error("[ApiLog] gagal menyimpan log API:", err);
  }
}

export async function loadDigiflazzConfig(): Promise<LoadedApiConfig<DigiflazzConfig>> {
  const row = await prisma.apiSetting.findUnique({ where: { provider: ApiProvider.DIGIFLAZZ } });
  const decrypted = row?.encryptedConfig ? decryptJson<Record<string, string>>(row.encryptedConfig) : null;

  const username = decrypted?.username?.trim() || process.env.DIGIFLAZZ_USERNAME?.trim() || "";
  const apiKey = decrypted?.apiKey?.trim() || process.env.DIGIFLAZZ_API_KEY?.trim() || "";
  const webhookSecret = decrypted?.webhookSecret?.trim() || process.env.DIGIFLAZZ_WEBHOOK_SECRET?.trim() || "";

  const configured = Boolean(username && apiKey);
  return {
    provider: ApiProvider.DIGIFLAZZ,
    mode: row?.mode ?? ApiMode.SANDBOX,
    isEnabled: row?.isEnabled ?? false,
    configured,
    config: configured ? { username, apiKey, webhookSecret } : null,
  };
}

export async function loadTripayConfig(): Promise<LoadedApiConfig<TripayConfig>> {
  const row = await prisma.apiSetting.findUnique({ where: { provider: ApiProvider.TRIPAY } });
  const decrypted = row?.encryptedConfig ? decryptJson<Record<string, string>>(row.encryptedConfig) : null;

  const merchantCode = decrypted?.merchantCode?.trim() || process.env.TRIPAY_MERCHANT_CODE?.trim() || "";
  const apiKey = decrypted?.apiKey?.trim() || process.env.TRIPAY_API_KEY?.trim() || "";
  const privateKey = decrypted?.privateKey?.trim() || process.env.TRIPAY_PRIVATE_KEY?.trim() || "";
  const callbackUrl = decrypted?.callbackUrl?.trim() || "";
  const returnUrl = decrypted?.returnUrl?.trim() || "";

  const configured = Boolean(merchantCode && apiKey && privateKey);
  return {
    provider: ApiProvider.TRIPAY,
    mode: row?.mode ?? ApiMode.SANDBOX,
    isEnabled: row?.isEnabled ?? false,
    configured,
    config: configured ? { merchantCode, apiKey, privateKey, callbackUrl, returnUrl } : null,
  };
}

export async function loadWhatsappConfig(): Promise<LoadedApiConfig<WhatsappConfig>> {
  const row = await prisma.apiSetting.findUnique({ where: { provider: ApiProvider.WHATSAPP } });
  const decrypted = row?.encryptedConfig ? decryptJson<Record<string, string>>(row.encryptedConfig) : null;

  const apiUrl = decrypted?.apiUrl?.trim() || process.env.WHATSAPP_API_URL?.trim() || "";
  const apiToken = decrypted?.apiToken?.trim() || process.env.WHATSAPP_API_TOKEN?.trim() || "";
  const sender = decrypted?.sender?.trim() || "";
  const payloadFormat = decrypted?.payloadFormat?.trim() || "FONNTE";

  const configured = Boolean(apiUrl && apiToken);
  return {
    provider: ApiProvider.WHATSAPP,
    mode: row?.mode ?? ApiMode.PRODUCTION,
    isEnabled: row?.isEnabled ?? false,
    configured,
    config: configured ? { apiUrl, apiToken, sender, payloadFormat } : null,
  };
}
