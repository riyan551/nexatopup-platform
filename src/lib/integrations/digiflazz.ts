import { ApiProvider } from "@prisma/client";
import { hmacSha1Hex, md5Hex, timingSafeEqualStr } from "@/lib/crypto";
import { DigiflazzConfig, loadDigiflazzConfig, logApiCall } from "./config";

const DIGIFLAZZ_BASE_URL = "https://api.digiflazz.com/v1";

export interface DigiflazzPriceListItem {
  product_name: string;
  category: string;
  brand: string;
  type: string;
  seller_name: string;
  price: number;
  buyer_sku_code: string;
  buyer_product_status: boolean;
  seller_product_status: boolean;
  unlimited_stock: boolean;
  stock: number;
  multi: boolean;
  start_cut_off: string;
  end_cut_off: string;
  desc: string;
}

export interface DigiflazzTransactionData {
  ref_id: string;
  customer_no: string;
  buyer_sku_code: string;
  message: string;
  status: "Sukses" | "Pending" | "Gagal" | string;
  rc: string;
  buyer_last_saldo?: number;
  sn?: string;
  price?: number;
  tele?: string;
  wa?: string;
  trx_id?: string;
}

export interface DigiflazzResult<T> {
  ok: boolean;
  configured: boolean;
  statusCode: number;
  data?: T;
  error?: string;
  raw?: unknown;
}

async function callDigiflazz<T>(
  endpoint: string,
  body: Record<string, unknown>,
  override?: { mode: "SANDBOX" | "PRODUCTION"; refCode?: string }
): Promise<DigiflazzResult<T>> {
  const mode = override?.mode ?? "SANDBOX";
  const url = `${DIGIFLAZZ_BASE_URL}${endpoint}`;
  const started = Date.now();

  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(25_000),
    });

    const durationMs = Date.now() - started;
    const rawText = await res.text();
    let parsed: { data?: T & { rc?: string; message?: string }; message?: string } | null = null;
    try {
      parsed = JSON.parse(rawText);
    } catch {
      parsed = null;
    }

    const dataObj = parsed?.data as (Record<string, unknown> | undefined);
    const isErrorObject =
      dataObj &&
      !Array.isArray(dataObj) &&
      typeof dataObj.rc === "string" &&
      !["00", "03", "39"].includes(dataObj.rc) &&
      endpoint !== "/transaction";

    const ok = res.ok && parsed !== null && !isErrorObject;
    const errorMsg = !ok
      ? (typeof dataObj?.message === "string" ? dataObj.message : parsed?.message) || `HTTP ${res.status}`
      : null;

    await logApiCall({
      provider: ApiProvider.DIGIFLAZZ,
      mode,
      endpoint,
      method: "POST",
      statusCode: res.status,
      durationMs,
      success: ok,
      refCode: override?.refCode ?? null,
      requestBody: body,
      responseBody: parsed ?? { rawText: rawText.slice(0, 1000) },
      errorMessage: errorMsg,
    });

    if (!ok) {
      return {
        ok: false,
        configured: true,
        statusCode: res.status,
        data: parsed?.data,
        error: errorMsg ?? "Gagal memanggil API Digiflazz.",
        raw: parsed,
      };
    }

    return {
      ok: true,
      configured: true,
      statusCode: res.status,
      data: parsed?.data,
      raw: parsed,
    };
  } catch (err) {
    const durationMs = Date.now() - started;
    const errorMsg = err instanceof Error ? err.message : "Koneksi ke Digiflazz gagal.";
    await logApiCall({
      provider: ApiProvider.DIGIFLAZZ,
      mode,
      endpoint,
      method: "POST",
      statusCode: 0,
      durationMs,
      success: false,
      refCode: override?.refCode ?? null,
      requestBody: body,
      errorMessage: errorMsg,
    });
    return {
      ok: false,
      configured: true,
      statusCode: 0,
      error: errorMsg,
    };
  }
}

export async function digiflazzCheckBalance(explicit?: {
  config: DigiflazzConfig;
  mode: "SANDBOX" | "PRODUCTION";
}): Promise<DigiflazzResult<{ deposit: number }>> {
  const loaded = explicit
    ? { configured: true, isEnabled: true, mode: explicit.mode, config: explicit.config }
    : await loadDigiflazzConfig();

  if (!loaded.configured || !loaded.config) {
    return { ok: false, configured: false, statusCode: 0, error: "API Digiflazz belum dikonfigurasi." };
  }

  const sign = md5Hex(`${loaded.config.username}${loaded.config.apiKey}depo`);
  return callDigiflazz<{ deposit: number }>(
    "/cek-saldo",
    {
      cmd: "deposit",
      username: loaded.config.username,
      sign,
    },
    { mode: loaded.mode }
  );
}

export async function digiflazzFetchPriceList(params?: {
  category?: string;
  brand?: string;
  code?: string;
}): Promise<DigiflazzResult<DigiflazzPriceListItem[]>> {
  const loaded = await loadDigiflazzConfig();
  if (!loaded.configured || !loaded.config) {
    return { ok: false, configured: false, statusCode: 0, error: "API Digiflazz belum dikonfigurasi." };
  }

  const sign = md5Hex(`${loaded.config.username}${loaded.config.apiKey}pricelist`);
  const body: Record<string, unknown> = {
    cmd: "prepaid",
    username: loaded.config.username,
    sign,
  };
  if (params?.category) body.category = params.category;
  if (params?.brand) body.brand = params.brand;
  if (params?.code) body.code = params.code;

  return callDigiflazz<DigiflazzPriceListItem[]>("/price-list", body, { mode: loaded.mode });
}

export async function digiflazzTransaction(params: {
  buyerSkuCode: string;
  customerNo: string;
  refId: string;
  allowTesting?: boolean;
}): Promise<DigiflazzResult<DigiflazzTransactionData>> {
  const loaded = await loadDigiflazzConfig();
  if (!loaded.configured || !loaded.config) {
    return { ok: false, configured: false, statusCode: 0, error: "API Digiflazz belum dikonfigurasi." };
  }
  if (!loaded.isEnabled) {
    return { ok: false, configured: true, statusCode: 0, error: "Integrasi Digiflazz sedang dinonaktifkan." };
  }

  const sign = md5Hex(`${loaded.config.username}${loaded.config.apiKey}${params.refId}`);
  const body: Record<string, unknown> = {
    username: loaded.config.username,
    buyer_sku_code: params.buyerSkuCode,
    customer_no: params.customerNo,
    ref_id: params.refId,
    sign,
  };

  if (loaded.mode === "SANDBOX" || params.allowTesting) {
    body.testing = true;
  }

  return callDigiflazz<DigiflazzTransactionData>("/transaction", body, {
    mode: loaded.mode,
    refCode: params.refId,
  });
}

export function verifyDigiflazzWebhookSignature(
  rawBody: string,
  signatureHeader: string | null,
  webhookSecret: string | undefined
): boolean {
  if (!webhookSecret) return false;
  if (!signatureHeader) return false;
  const expected = `sha1=${hmacSha1Hex(rawBody, webhookSecret)}`;
  return timingSafeEqualStr(signatureHeader.trim(), expected);
}
