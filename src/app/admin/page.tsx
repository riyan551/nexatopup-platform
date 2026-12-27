"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  DollarSign,
  KeyRound,
  Package,
  Receipt,
  TrendingUp,
  XCircle,
} from "lucide-react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusBadge } from "@/components/status-badge";
import { formatDateID, formatIDR } from "@/lib/utils";

interface OverviewData {
  stats: {
    totalTransactions: number;
    totalRevenue: number;
    totalProfit: number;
    successCount: number;
    pendingCount: number;
    failedCount: number;
    unpaidCount: number;
    activeProducts: number;
    activeCategories: number;
    pendingJobs: number;
  };
  chartSeries: Array<{ date: string; revenue: number; profit: number; count: number }>;
  recentTransactions: Array<{
    id: string;
    invoiceNumber: string;
    categoryName: string;
    productName: string;
    totalAmount: number;
    profitAmount: number;
    paymentMethodName: string;
    status: string;
    createdAt: string;
  }>;
  apiSettings: Array<{
    provider: string;
    mode: string;
    isEnabled: boolean;
    lastTestStatus: string | null;
    lastBalance: number | null;
  }>;
}

export default function AdminOverviewPage() {
  const [data, setData] = useState<OverviewData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/admin/overview")
      .then((r) => r.json())
      .then(setData)
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-9 w-64" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-28 rounded-2xl" />
          ))}
        </div>
        <Skeleton className="h-80 rounded-2xl" />
      </div>
    );
  }

  const s = data?.stats;
  const unconfigured = (data?.apiSettings ?? []).filter(
    (a) => (a.provider === "DIGIFLAZZ" || a.provider === "TRIPAY") && a.lastTestStatus === "UNCONFIGURED"
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Dashboard Overview
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Ringkasan operasional real-time langsung dari database PostgreSQL.
          </p>
        </div>
        <Link href="/admin/settings/api">
          <Button variant="outline" size="sm" className="gap-2">
            <KeyRound className="h-4 w-4" />
            Pengaturan API
          </Button>
        </Link>
      </div>

      {/* Honest API Setup Banner */}
      {unconfigured.length > 0 && (
        <div className="flex flex-col justify-between gap-4 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-5 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
            <div>
              <h2 className="text-sm font-bold text-amber-900 dark:text-amber-200">
                Integrasi {unconfigured.map((u) => u.provider).join(" & ")} Belum Dikonfigurasi
              </h2>
              <p className="mt-0.5 text-xs text-amber-800/90 dark:text-amber-200/80">
                Kredensial API sengaja dikosongkan. Tambahkan API Key Anda di Pengaturan API untuk mengaktifkan sinkronisasi produk dan pembayaran otomatis (Sandbox/Production).
              </p>
            </div>
          </div>
          <Link href="/admin/settings/api" className="shrink-0">
            <Button size="sm">Konfigurasi Sekarang</Button>
          </Link>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[
          { label: "Total Transaksi", value: String(s?.totalTransactions ?? 0), icon: Receipt, sub: `${s?.unpaidCount ?? 0} menunggu pembayaran` },
          { label: "Total Pendapatan", value: formatIDR(s?.totalRevenue ?? 0), icon: DollarSign, sub: "Hanya transaksi SUCCESS" },
          { label: "Total Keuntungan", value: formatIDR(s?.totalProfit ?? 0), icon: TrendingUp, sub: "Margin bersih terverifikasi" },
          { label: "Transaksi Sukses", value: String(s?.successCount ?? 0), icon: CheckCircle2, sub: `${s?.activeProducts ?? 0} produk aktif` },
          { label: "Transaksi Pending", value: String(s?.pendingCount ?? 0), icon: Clock, sub: `${s?.pendingJobs ?? 0} antrean background job` },
          { label: "Transaksi Gagal", value: String(s?.failedCount ?? 0), icon: XCircle, sub: "Tinjau & retry aman jika lunas" },
        ].map((kpi) => (
          <Card key={kpi.label}>
            <CardContent className="flex items-start justify-between p-5">
              <div>
                <p className="text-xs font-medium text-muted-foreground">{kpi.label}</p>
                <p className="mt-2 text-2xl font-bold tracking-tight text-foreground">{kpi.value}</p>
                <p className="mt-1 text-[11px] text-muted-foreground">{kpi.sub}</p>
              </div>
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <kpi.icon className="h-5 w-5" />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* API Connection Status Row */}
      <div className="grid gap-4 md:grid-cols-3">
        {(data?.apiSettings ?? []).map((api) => (
          <Card key={api.provider}>
            <CardContent className="flex items-center justify-between p-5">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold text-foreground">{api.provider}</span>
                  <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-[10px] font-semibold text-muted-foreground">
                    {api.mode}
                  </span>
                </div>
                <div className="mt-2">
                  <StatusBadge status={api.lastTestStatus || "UNCONFIGURED"} />
                </div>
                {api.lastBalance !== null && (
                  <p className="mt-1.5 text-xs text-muted-foreground">
                    Saldo: {formatIDR(api.lastBalance)}
                  </p>
                )}
              </div>
              <Activity className="h-5 w-5 text-muted-foreground" />
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Revenue & Profit Chart */}
      <Card>
        <CardHeader>
          <CardTitle>Grafik Penjualan & Keuntungan (14 Hari Terakhir)</CardTitle>
          <CardDescription>
            Data dihitung langsung dari transaksi berstatus SUCCESS di database (tanpa data palsu).
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data?.chartSeries ?? []}>
                <defs>
                  <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#2563EB" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#2563EB" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="profGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#38BDF8" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#38BDF8" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="date" tick={{ fill: "var(--muted-foreground)", fontSize: 11 }} />
                <YAxis tick={{ fill: "var(--muted-foreground)", fontSize: 11 }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "var(--card)",
                    borderColor: "var(--border)",
                    borderRadius: "12px",
                    fontSize: "12px",
                  }}
                />
                <Area type="monotone" dataKey="revenue" name="Pendapatan (Rp)" stroke="#2563EB" strokeWidth={2} fill="url(#revGrad)" />
                <Area type="monotone" dataKey="profit" name="Keuntungan (Rp)" stroke="#38BDF8" strokeWidth={2} fill="url(#profGrad)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      {/* Recent Transactions */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle>Transaksi Terbaru</CardTitle>
            <CardDescription>Daftar pesanan terbaru yang masuk ke sistem.</CardDescription>
          </div>
          <Link href="/admin/transactions">
            <Button variant="ghost" size="sm" className="gap-1">
              Lihat Semua
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </Link>
        </CardHeader>
        <CardContent>
          {(data?.recentTransactions ?? []).length === 0 ? (
            <div className="rounded-xl border border-dashed border-border p-10 text-center">
              <Package className="mx-auto h-8 w-8 text-muted-foreground/60" />
              <p className="mt-2 text-sm font-medium text-foreground">Belum ada transaksi</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Hubungkan API Tripay & Digiflazz (Sandbox atau Production) untuk mulai memproses transaksi nyata.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-border text-xs text-muted-foreground">
                    <th className="pb-3 font-semibold">Invoice</th>
                    <th className="pb-3 font-semibold">Produk</th>
                    <th className="pb-3 font-semibold">Total</th>
                    <th className="pb-3 font-semibold">Status</th>
                    <th className="pb-3 font-semibold">Waktu</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {data!.recentTransactions.map((t) => (
                    <tr key={t.id} className="hover:bg-muted/40">
                      <td className="py-3 font-mono text-xs font-semibold text-primary">
                        {t.invoiceNumber}
                      </td>
                      <td className="py-3">
                        <div className="font-medium text-foreground">{t.categoryName}</div>
                        <div className="text-xs text-muted-foreground">{t.productName}</div>
                      </td>
                      <td className="py-3 font-semibold">{formatIDR(t.totalAmount)}</td>
                      <td className="py-3">
                        <StatusBadge status={t.status} />
                      </td>
                      <td className="py-3 text-xs text-muted-foreground">{formatDateID(t.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
