"use client";

import { useEffect, useState } from "react";
import { Loader2, RefreshCw, RotateCcw, Search, Eye } from "lucide-react";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/status-badge";
import { formatDateID, formatIDR } from "@/lib/utils";

interface TrxRow {
  id: string;
  invoiceNumber: string;
  categoryName: string;
  productName: string;
  customerNo: string;
  totalAmount: number;
  profitAmount: number;
  paymentMethodName: string;
  status: string;
  mode: string;
  supplierStatus: string | null;
  supplierMessage: string | null;
  supplierSn: string | null;
  createdAt: string;
}

export default function AdminTransactionsPage() {
  const [items, setItems] = useState<TrxRow[]>([]);
  const [total, setTotal] = useState(0);
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(true);
  const [detail, setDetail] = useState<Record<string, unknown> | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const sp = new URLSearchParams();
      if (q.trim()) sp.set("q", q.trim());
      if (status) sp.set("status", status);
      const res = await fetch(`/api/admin/transactions?${sp.toString()}`);
      const data = await res.json();
      setItems(data.items ?? []);
      setTotal(data.total ?? 0);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status]);

  const openDetail = async (id: string) => {
    const res = await fetch(`/api/admin/transactions/${id}`);
    const data = await res.json();
    if (res.ok) setDetail(data.transaction);
  };

  const runAction = async (id: string, action: "CHECK_PAYMENT" | "RETRY_TOPUP" | "MARK_REFUNDED") => {
    const res = await fetch(`/api/admin/transactions/${id}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    const data = await res.json();
    if (res.ok && data.ok !== false) {
      toast.success(`Aksi ${action} berhasil dijalankan.`);
      await load();
      await openDetail(id);
    } else {
      toast.error(data.error || "Aksi gagal.");
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Manajemen Transaksi</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Total {total} transaksi. Inspeksi respons Digiflazz/Tripay dan lakukan retry aman dengan ref_id konsisten.
        </p>
      </div>

      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && load()}
              placeholder="Cari invoice, ID game, WA, email..."
              className="pl-9"
            />
          </div>
          <div className="flex gap-2">
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="h-10 rounded-lg border border-input bg-background px-3 text-sm"
            >
              <option value="">Semua Status</option>
              {["UNPAID", "PAID", "PROCESSING", "SUCCESS", "FAILED", "EXPIRED", "REFUNDED"].map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
            <Button variant="outline" size="sm" onClick={load}>
              <RefreshCw className="h-4 w-4" />
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="py-10 text-center">
              <Loader2 className="mx-auto h-6 w-6 animate-spin text-primary" />
            </div>
          ) : items.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border p-12 text-center">
              <p className="text-sm font-medium">Belum ada transaksi tercatat</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Data transaksi nyata (Sandbox/Production) akan muncul di sini setelah checkout berhasil dibuat.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-border text-xs text-muted-foreground">
                    <th className="pb-3 pr-4 font-semibold">Invoice</th>
                    <th className="pb-3 pr-4 font-semibold">Produk / Tujuan</th>
                    <th className="pb-3 pr-4 font-semibold">Total / Laba</th>
                    <th className="pb-3 pr-4 font-semibold">Status</th>
                    <th className="pb-3 pr-4 font-semibold">Waktu</th>
                    <th className="pb-3 font-semibold">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {items.map((t) => (
                    <tr key={t.id} className="hover:bg-muted/40">
                      <td className="py-3 pr-4 font-mono text-xs font-semibold text-primary">
                        {t.invoiceNumber}
                      </td>
                      <td className="py-3 pr-4">
                        <div className="font-medium">{t.categoryName} • {t.productName}</div>
                        <div className="font-mono text-xs text-muted-foreground">{t.customerNo}</div>
                      </td>
                      <td className="py-3 pr-4">
                        <div className="font-semibold">{formatIDR(t.totalAmount)}</div>
                        <div className="text-xs text-emerald-600 dark:text-emerald-400">
                          Laba {formatIDR(t.profitAmount)}
                        </div>
                      </td>
                      <td className="py-3 pr-4">
                        <StatusBadge status={t.status} />
                      </td>
                      <td className="py-3 pr-4 text-xs text-muted-foreground">{formatDateID(t.createdAt)}</td>
                      <td className="py-3">
                        <Button variant="outline" size="sm" onClick={() => openDetail(t.id)} className="gap-1">
                          <Eye className="h-3.5 w-3.5" />
                          Detail
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {detail && (
        <Card className="border-primary/30">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="font-mono text-base">
              Detail: {String(detail.invoiceNumber)}
            </CardTitle>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="outline" onClick={() => runAction(String(detail.id), "CHECK_PAYMENT")}>
                Cek Pembayaran Tripay
              </Button>
              <Button size="sm" onClick={() => runAction(String(detail.id), "RETRY_TOPUP")} className="gap-1">
                <RotateCcw className="h-3.5 w-3.5" />
                Retry Top-Up Aman
              </Button>
              <Button size="sm" variant="destructive" onClick={() => runAction(String(detail.id), "MARK_REFUNDED")}>
                Refund
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setDetail(null)}>
                Tutup
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <pre className="max-h-96 overflow-auto rounded-xl bg-navy p-4 font-mono text-xs text-sky-100">
              {JSON.stringify(detail, null, 2)}
            </pre>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
