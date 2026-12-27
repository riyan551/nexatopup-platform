"use client";

import { useEffect, useState } from "react";
import { Loader2, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { StatusBadge } from "@/components/status-badge";
import { formatDateID, formatIDR } from "@/lib/utils";

export default function AdminPaymentsPage() {
  const [channels, setChannels] = useState<Array<Record<string, unknown>>>([]);
  const [invoices, setInvoices] = useState<Array<Record<string, unknown>>>([]);
  const [callbacks, setCallbacks] = useState<Array<Record<string, unknown>>>([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/payments");
      const d = await res.json();
      setChannels(d.channels ?? []);
      setInvoices(d.invoices ?? []);
      setCallbacks(d.callbacks ?? []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const syncChannels = async () => {
    setSyncing(true);
    try {
      const res = await fetch("/api/admin/payments", { method: "POST" });
      const d = await res.json();
      if (!res.ok) toast.error(d.error || "Gagal sinkronisasi Tripay.");
      else {
        toast.success(`${d.count} channel Tripay berhasil disinkronkan.`);
        await load();
      }
    } finally {
      setSyncing(false);
    }
  };

  const toggleChannel = async (id: string, isActive: boolean) => {
    await fetch("/api/admin/payments", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, isActive }),
    });
    toast.success("Status channel diperbarui.");
    await load();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Manajemen Pembayaran</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Channel pembayaran Tripay, daftar invoice, dan riwayat callback webhook terverifikasi.
          </p>
        </div>
        <Button onClick={syncChannels} disabled={syncing} className="gap-2">
          <RefreshCw className={`h-4 w-4 ${syncing ? "animate-spin" : ""}`} />
          Sinkronisasi Channel Tripay
        </Button>
      </div>

      {loading ? (
        <div className="py-12 text-center">
          <Loader2 className="mx-auto h-7 w-7 animate-spin text-primary" />
        </div>
      ) : (
        <>
          <Card>
            <CardHeader>
              <CardTitle>Channel Pembayaran ({channels.length})</CardTitle>
            </CardHeader>
            <CardContent className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-border text-xs text-muted-foreground">
                    <th className="pb-3 pr-4">Kode</th>
                    <th className="pb-3 pr-4">Nama Channel</th>
                    <th className="pb-3 pr-4">Grup</th>
                    <th className="pb-3 pr-4">Biaya</th>
                    <th className="pb-3">Aktif</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {channels.map((ch) => (
                    <tr key={String(ch.id)}>
                      <td className="py-3 pr-4 font-mono text-xs font-bold">{String(ch.code)}</td>
                      <td className="py-3 pr-4">{String(ch.name)}</td>
                      <td className="py-3 pr-4 text-xs text-muted-foreground">{String(ch.group)}</td>
                      <td className="py-3 pr-4 text-xs">
                        {formatIDR(Number(ch.feeFlat))} + {String(ch.feePercent)}%
                      </td>
                      <td className="py-3">
                        <Switch
                          checked={Boolean(ch.isActive)}
                          onCheckedChange={(v) => toggleChannel(String(ch.id), v)}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Invoice Terbaru ({invoices.length})</CardTitle>
              </CardHeader>
              <CardContent>
                {invoices.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Belum ada invoice Tripay.</p>
                ) : (
                  <div className="space-y-2.5">
                    {invoices.slice(0, 10).map((inv) => (
                      <div key={String(inv.id)} className="flex items-center justify-between rounded-xl border border-border p-3 text-xs">
                        <div>
                          <div className="font-mono font-bold">{String(inv.merchantRef)}</div>
                          <div className="text-muted-foreground">{String(inv.paymentName)}</div>
                        </div>
                        <div className="text-right">
                          <div className="font-semibold">{formatIDR(Number(inv.amount))}</div>
                          <StatusBadge status={String(inv.status)} />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Riwayat Callback Tripay ({callbacks.length})</CardTitle>
              </CardHeader>
              <CardContent>
                {callbacks.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Belum ada callback masuk.</p>
                ) : (
                  <div className="space-y-2.5">
                    {callbacks.slice(0, 10).map((cb) => (
                      <div key={String(cb.id)} className="flex items-center justify-between rounded-xl border border-border p-3 text-xs">
                        <div>
                          <div className="font-mono font-bold">{String(cb.merchantRef || cb.reference || "-")}</div>
                          <div className="text-muted-foreground">{formatDateID(String(cb.createdAt))}</div>
                        </div>
                        <StatusBadge status={cb.signatureValid ? "CONNECTED" : "FAILED"} />
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
