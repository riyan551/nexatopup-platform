"use client";

import { useEffect, useState } from "react";
import {
  Copy,
  KeyRound,
  Loader2,
  PlugZap,
  Save,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { StatusBadge } from "@/components/status-badge";
import { formatDateID, formatIDR } from "@/lib/utils";

interface ApiSettingItem {
  provider: "DIGIFLAZZ" | "TRIPAY" | "WHATSAPP";
  mode: "SANDBOX" | "PRODUCTION";
  isEnabled: boolean;
  configured: boolean;
  configuredFields: string[];
  fields: Record<string, string>;
  lastTestAt: string | null;
  lastTestStatus: string | null;
  lastTestMessage: string | null;
  lastBalance: number | null;
  webhookUrl: string | null;
}

const FIELD_DEFS: Record<
  "DIGIFLAZZ" | "TRIPAY" | "WHATSAPP",
  Array<{ key: string; label: string; secret?: boolean; placeholder: string; hint?: string }>
> = {
  DIGIFLAZZ: [
    { key: "username", label: "Username Digiflazz", placeholder: "Masukkan username dari dashboard Digiflazz" },
    { key: "apiKey", label: "API Key (Development / Production)", secret: true, placeholder: "Kosongkan jika tidak ingin mengubah" },
    { key: "webhookSecret", label: "Webhook Secret (Opsional, direkomendasikan)", secret: true, placeholder: "Secret untuk validasi X-Hub-Signature (HMAC-SHA1)" },
  ],
  TRIPAY: [
    { key: "merchantCode", label: "Merchant Code", placeholder: "Contoh: T12345" },
    { key: "apiKey", label: "API Key Tripay", secret: true, placeholder: "Masukkan API Key (Sandbox atau Production)" },
    { key: "privateKey", label: "Private Key Tripay", secret: true, placeholder: "Digunakan untuk signature HMAC-SHA256" },
    { key: "callbackUrl", label: "Override Callback URL (Opsional)", placeholder: "Biarkan kosong untuk otomatis menggunakan URL di bawah" },
    { key: "returnUrl", label: "Override Return URL (Opsional)", placeholder: "Biarkan kosong untuk otomatis /order/[invoice]" },
  ],
  WHATSAPP: [
    { key: "apiUrl", label: "Endpoint URL WhatsApp Gateway", placeholder: "Contoh: https://api.fonnte.com/send" },
    { key: "apiToken", label: "API Token", secret: true, placeholder: "Token autentikasi provider WhatsApp resmi" },
    { key: "sender", label: "Nomor Pengirim (Opsional)", placeholder: "62812xxxxxxx" },
    { key: "payloadFormat", label: "Format Payload (FONNTE / GENERIC)", placeholder: "FONNTE" },
  ],
};

const PROVIDER_META = {
  DIGIFLAZZ: {
    title: "Digiflazz API (Supplier Produk Digital)",
    desc: "Digunakan untuk sinkronisasi harga, daftar game, cek saldo deposit, dan pengiriman top-up otomatis.",
  },
  TRIPAY: {
    title: "Tripay API (Payment Gateway)",
    desc: "Digunakan untuk channel pembayaran (QRIS, VA, E-Wallet, Retail), pembuatan invoice, dan verifikasi callback otomatis.",
  },
  WHATSAPP: {
    title: "WhatsApp API (Notifikasi Pelanggan)",
    desc: "Opsional. Digunakan untuk mengirim notifikasi pembayaran diterima, sukses, gagal, dan invoice kedaluwarsa.",
  },
};

export default function ApiSettingsPage() {
  const [items, setItems] = useState<ApiSettingItem[]>([]);
  const [drafts, setDrafts] = useState<Record<string, { mode: "SANDBOX" | "PRODUCTION"; isEnabled: boolean; config: Record<string, string> }>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<string | null>(null);
  const [testing, setTesting] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/api-settings");
      const data = await res.json();
      const list: ApiSettingItem[] = data.settings ?? [];
      setItems(list);
      const nextDrafts: typeof drafts = {};
      for (const s of list) {
        const cfg: Record<string, string> = {};
        for (const f of FIELD_DEFS[s.provider]) {
          cfg[f.key] = f.secret ? "" : s.fields[f.key] || "";
        }
        nextDrafts[s.provider] = { mode: s.mode, isEnabled: s.isEnabled, config: cfg };
      }
      setDrafts(nextDrafts);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleSave = async (provider: "DIGIFLAZZ" | "TRIPAY" | "WHATSAPP") => {
    const draft = drafts[provider];
    if (!draft) return;
    setSaving(provider);
    try {
      const res = await fetch("/api/admin/api-settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider,
          mode: draft.mode,
          isEnabled: draft.isEnabled,
          config: draft.config,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Gagal menyimpan konfigurasi.");
        return;
      }
      toast.success(`Konfigurasi ${provider} disimpan terenkripsi (AES-256-GCM).`);
      await load();
    } catch {
      toast.error("Gagal menghubungi server.");
    } finally {
      setSaving(null);
    }
  };

  const handleTest = async (provider: "DIGIFLAZZ" | "TRIPAY" | "WHATSAPP") => {
    setTesting(provider);
    try {
      const res = await fetch("/api/admin/api-settings/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ provider }),
      });
      const data = await res.json();
      if (data.ok) {
        toast.success(data.message);
      } else {
        toast.error(data.message || "Uji koneksi gagal.");
      }
      await load();
    } catch {
      toast.error("Gagal menguji koneksi.");
    } finally {
      setTesting(null);
    }
  };

  const copyWebhook = (url: string) => {
    navigator.clipboard.writeText(url);
    toast.success("URL Webhook disalin!");
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          Pengaturan API & Integrasi
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Seluruh API key, private key, dan webhook secret dienkripsi dengan AES-256-GCM di PostgreSQL dan tidak pernah dikirim ulang ke browser.
        </p>
      </div>

      <div className="flex items-start gap-3 rounded-2xl border border-primary/25 bg-primary/5 p-4 text-xs text-foreground">
        <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
        <div>
          <span className="font-semibold">Keamanan Kredensial:</span> Secara default seluruh API dibiarkan kosong. Masukkan kredensial <strong>Sandbox</strong> untuk pengujian atau <strong>Production</strong> untuk transaksi nyata. Kolom rahasia yang dibiarkan kosong akan mempertahankan nilai tersimpan sebelumnya.
        </div>
      </div>

      {loading ? (
        <div className="py-12 text-center">
          <Loader2 className="mx-auto h-7 w-7 animate-spin text-primary" />
        </div>
      ) : (
        <div className="space-y-6">
          {items.map((item) => {
            const meta = PROVIDER_META[item.provider];
            const draft = drafts[item.provider];
            if (!draft) return null;

            return (
              <Card key={item.provider}>
                <CardHeader className="flex flex-col justify-between gap-4 border-b border-border pb-5 sm:flex-row sm:items-center">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <KeyRound className="h-5 w-5 text-primary" />
                      <CardTitle>{meta.title}</CardTitle>
                      <StatusBadge status={item.lastTestStatus || "UNCONFIGURED"} />
                    </div>
                    <CardDescription>{meta.desc}</CardDescription>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <div className="flex items-center gap-2 rounded-lg border border-border bg-muted/50 p-1">
                      {(["SANDBOX", "PRODUCTION"] as const).map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() =>
                            setDrafts((prev) => ({
                              ...prev,
                              [item.provider]: { ...prev[item.provider], mode: m },
                            }))
                          }
                          className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                            draft.mode === m
                              ? m === "PRODUCTION"
                                ? "bg-emerald-600 text-white"
                                : "bg-primary text-primary-foreground"
                              : "text-muted-foreground hover:text-foreground"
                          }`}
                        >
                          {m}
                        </button>
                      ))}
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-medium text-muted-foreground">Aktif</span>
                      <Switch
                        checked={draft.isEnabled}
                        onCheckedChange={(checked) =>
                          setDrafts((prev) => ({
                            ...prev,
                            [item.provider]: { ...prev[item.provider], isEnabled: checked },
                          }))
                        }
                      />
                    </div>
                  </div>
                </CardHeader>

                <CardContent className="space-y-5 pt-6">
                  {draft.mode === "PRODUCTION" && (
                    <div className="flex items-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-800 dark:text-amber-200">
                      <ShieldAlert className="h-4 w-4 shrink-0" />
                      Mode <strong>PRODUCTION</strong> aktif. Pastikan kredensial production, IP whitelist Digiflazz, dan Webhook URL sudah diatur dengan benar.
                    </div>
                  )}

                  <div className="grid gap-4 sm:grid-cols-2">
                    {FIELD_DEFS[item.provider].map((f) => {
                      const isConfigured = item.configuredFields.includes(f.key);
                      const preview = item.fields[f.key];
                      return (
                        <div key={f.key}>
                          <label className="mb-1.5 flex items-center justify-between text-xs font-semibold">
                            <span>{f.label}</span>
                            {f.secret && isConfigured && (
                              <span className="font-mono text-[10px] text-emerald-600 dark:text-emerald-400">
                                Tersimpan ({preview})
                              </span>
                            )}
                          </label>
                          <Input
                            type={f.secret ? "password" : "text"}
                            value={draft.config[f.key] ?? ""}
                            onChange={(e) =>
                              setDrafts((prev) => ({
                                ...prev,
                                [item.provider]: {
                                  ...prev[item.provider],
                                  config: {
                                    ...prev[item.provider].config,
                                    [f.key]: e.target.value,
                                  },
                                },
                              }))
                            }
                            placeholder={f.secret && isConfigured ? "Biarkan kosong untuk mempertahankan" : f.placeholder}
                            autoComplete="off"
                          />
                        </div>
                      );
                    })}
                  </div>

                  {item.webhookUrl && (
                    <div className="rounded-xl border border-border bg-muted/40 p-3.5">
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                        Webhook / Callback URL (Daftarkan di dashboard {item.provider})
                      </div>
                      <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2">
                        <code className="break-all font-mono text-xs text-primary">
                          {item.webhookUrl}
                        </code>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => copyWebhook(item.webhookUrl!)}
                          className="gap-1.5"
                        >
                          <Copy className="h-3.5 w-3.5" />
                          Salin URL
                        </Button>
                      </div>
                    </div>
                  )}

                  {item.lastTestMessage && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-muted/60 px-4 py-3 text-xs">
                      <span className="text-foreground">{item.lastTestMessage}</span>
                      <div className="flex items-center gap-3 text-muted-foreground">
                        {item.lastBalance !== null && (
                          <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                            Saldo: {formatIDR(item.lastBalance)}
                          </span>
                        )}
                        {item.lastTestAt && <span>Dicek: {formatDateID(item.lastTestAt)}</span>}
                      </div>
                    </div>
                  )}

                  <div className="flex flex-wrap justify-end gap-2.5 pt-1">
                    <Button
                      variant="outline"
                      disabled={testing === item.provider}
                      onClick={() => handleTest(item.provider)}
                      className="gap-2"
                    >
                      {testing === item.provider ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <PlugZap className="h-4 w-4" />
                      )}
                      Uji Koneksi
                    </Button>
                    <Button
                      disabled={saving === item.provider}
                      onClick={() => handleSave(item.provider)}
                      className="gap-2"
                    >
                      {saving === item.provider ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Save className="h-4 w-4" />
                      )}
                      Simpan Terenkripsi
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
