import { ApiProvider } from "@prisma/client";
import { hmacSha256Hex, timingSafeEqualStr } from "@/lib/crypto";
import { loadTripayConfig, logApiCall, TripayConfig } from "./config";

function getTripayBaseUrl(mode: "SANDBOX" | "PRODUCTION"): string {
  return mode === "PRODUCTION" ? "https://tripay.co.id/api" : "https://tripay.co.id/api-sandbox";
}

export interface TripayChannel {
  group: string;
  code: string;
  name: string;
  type: string;
  fee_merchant: { flat: number; percent: number };
  fee_customer: { flat: number; percent: number };
  total_fee: { flat: number; percent: string };
  minimum_fee: number;
  maximum_fee: number;
  minimum_amount: number;
  maximum_amount: number;
  icon_url: string;
  active: boolean;
}

export interface TripayTransactionResponse {
  reference: string;
  merchant_ref: string;
  payment_selection_type: string;
  payment_method: string;
  payment_name: string;
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  callback_url: string;
  return_url: string;
  amount: number;
  fee_merchant: number;
  fee_customer: number;
  total_fee: number;
  amount_received: number;
  pay_code: string | null;
  pay_url: string | null;
  checkout_url: string;
  status: string;
  expired_time: number;
  qr_string?: string;
  qr_url?: string;
  instructions?: Array<{ title: string; steps: string[] }>;
}

export interface TripayResult<T> {
  ok: boolean;
  configured: boolean;
  statusCode: number;
  data?: T;
  error?: string;
  raw?: unknown;
}

async function callTripay<T>(
  mode: "SANDBOX" | "PRODUCTION",
  apiKey: string,
  method: "GET" | "POST",
  endpoint: string,
  body?: Record<string, unknown>,
  refCode?: string
): Promise<TripayResult<T>> {
  const url = `${getTripayBaseUrl(mode)}${endpoint}`;
  const started = Date.now();

  try {
    const res = await fetch(url, {
      method,
      headers: {
        Authorization: `Bearer ${apiKey}`,
        Accept: "application/json",
        ...(method === "POST" ? { "Content-Type": "application/json" } : {}),
      },
      body: method === "POST" ? JSON.stringify(body ?? {}) : undefined,
      signal: AbortSignal.timeout(25_000),
    });

    const durationMs = Date.now() - started;
    const rawText = await res.text();
    let parsed: { success?: boolean; message?: string; data?: T } | null = null;
    try {
      parsed = JSON.parse(rawText);
    } catch {
      parsed = null;
    }

    const ok = res.ok && parsed?.success === true;
    const errorMsg = !ok ? parsed?.message || `HTTP ${res.status}` : null;

    await logApiCall({
      provider: ApiProvider.TRIPAY,
      mode,
      endpoint,
      method,
      statusCode: res.status,
      durationMs,
      success: ok,
      refCode: refCode ?? null,
      requestBody: body ?? null,
      responseBody: parsed ?? { rawText: rawText.slice(0, 1000) },
      errorMessage: errorMsg,
    });

    if (!ok) {
      return { ok: false, configured: true, statusCode: res.status, error: errorMsg ?? "Gagal memanggil Tripay.", raw: parsed };
    }

    return { ok: true, configured: true, statusCode: res.status, data: parsed?.data, raw: parsed };
  } catch (err) {
    const durationMs = Date.now() - started;
    const errorMsg = err instanceof Error ? err.message : "Koneksi ke Tripay gagal.";
    await logApiCall({
      provider: ApiProvider.TRIPAY,
      mode,
      endpoint,
      method,
      statusCode: 0,
      durationMs,
      success: false,
      refCode: refCode ?? null,
      requestBody: body ?? null,
      errorMessage: errorMsg,
    });
    return { ok: false, configured: true, statusCode: 0, error: errorMsg };
  }
}

export async function tripayGetPaymentChannels(explicit?: {
  config: TripayConfig;
  mode: "SANDBOX" | "PRODUCTION";
}): Promise<TripayResult<TripayChannel[]>> {
  const loaded = explicit
    ? { configured: true, isEnabled: true, mode: explicit.mode, config: explicit.config }
    : await loadTripayConfig();

  if (!loaded.configured || !loaded.config) {
    return { ok: false, configured: false, statusCode: 0, error: "API Tripay belum dikonfigurasi." };
  }

  return callTripay<TripayChannel[]>(loaded.mode, loaded.config.apiKey, "GET", "/merchant/payment-channel");
}

export async function tripayCreateTransaction(params: {
  method: string;
  merchantRef: string;
  amount: number;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  orderItems: Array<{ sku: string; name: string; price: number; quantity: number }>;
  callbackUrl: string;
  returnUrl: string;
  expiredMinutes: number;
}): Promise<TripayResult<TripayTransactionResponse>> {
  const loaded = await loadTripayConfig();
  if (!loaded.configured || !loaded.config) {
    return { ok: false, configured: false, statusCode: 0, error: "API Tripay belum dikonfigurasi." };
  }
  if (!loaded.isEnabled) {
    return { ok: false, configured: true, statusCode: 0, error: "Integrasi Tripay sedang dinonaktifkan." };
  }

  const roundedAmount = Math.round(params.amount);
  const signature = hmacSha256Hex(
    `${loaded.config.merchantCode}${params.merchantRef}${roundedAmount}`,
    loaded.config.privateKey
  );

  const expiredTime = Math.floor(Date.now() / 1000) + Math.max(60, params.expiredMinutes * 60);

  const payload = {
    method: params.method,
    merchant_ref: params.merchantRef,
    amount: roundedAmount,
    customer_name: params.customerName,
    customer_email: params.customerEmail,
    customer_phone: params.customerPhone,
    order_items: params.orderItems,
    callback_url: loaded.config.callbackUrl || params.callbackUrl,
    return_url: loaded.config.returnUrl || params.returnUrl,
    expired_time: expiredTime,
    signature,
  };

  return callTripay<TripayTransactionResponse>(
    loaded.mode,
    loaded.config.apiKey,
    "POST",
    "/transaction/create",
    payload,
    params.merchantRef
  );
}

export async function tripayGetTransactionDetail(reference: string): Promise<TripayResult<TripayTransactionResponse>> {
  const loaded = await loadTripayConfig();
  if (!loaded.configured || !loaded.config) {
    return { ok: false, configured: false, statusCode: 0, error: "API Tripay belum dikonfigurasi." };
  }
  return callTripay<TripayTransactionResponse>(
    loaded.mode,
    loaded.config.apiKey,
    "GET",
    `/transaction/detail?reference=${encodeURIComponent(reference)}`,
    undefined,
    reference
  );
}

export function verifyTripayCallbackSignature(
  rawBody: string,
  signatureHeader: string | null,
  privateKey: string | undefined
): boolean {
  if (!privateKey || !signatureHeader) return false;
  const expected = hmacSha256Hex(rawBody, privateKey);
  return timingSafeEqualStr(signatureHeader.trim().toLowerCase(), expected.toLowerCase());
}
