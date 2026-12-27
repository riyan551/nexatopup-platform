"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  Loader2,
  RefreshCw,
} from "lucide-react";
import { toast } from "sonner";
import { Navbar } from "@/components/customer/navbar";
import { Footer } from "@/components/customer/footer";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/status-badge";
import { formatDateID, formatIDR } from "@/lib/utils";

interface OrderDetail {
  invoiceNumber: string;
  categoryName: string;
  categorySlug: string;
  categoryImage: string | null;
  productName: string;
  targetUserId: string;
  targetZoneId: string | null;
  contactWhatsapp: string | null;
  contactEmail: string | null;
  sellPrice: number;
  discountAmount: number;
  paymentFee: number;
  totalAmount: number;
  paymentMethodCode: string;
  paymentMethodName: string;
  status: string;
  mode: string;
  supplierSn: string | null;
  supplierMessage: string | null;
  createdAt: string;
  paidAt: string | null;
  completedAt: string | null;
  expiredAt: string | null;
  invoice: {
    reference: string | null;
    status: string;
    payCode: string | null;
    payUrl: string | null;
    checkoutUrl: string | null;
    qrUrl: string | null;
    qrDataUrl: string | null;
    instructions: Array<{ title: string; steps: string[] }> | null;
    expiredAt: string;
  } | null;
}

const STEPS = [
  { key: "UNPAID", label: "Menunggu Bayar" },
  { key: "PAID", label: "Dibayar" },
  { key: "PROCESSING", label: "Diproses" },
  { key: "SUCCESS", label: "Selesai" },
];

export default function OrderPage({ params }: { params: Promise<{ invoiceNumber: string }> }) {
  const { invoiceNumber } = use(params);
  const [order, setOrder] = useState<OrderDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [countdown, setCountdown] = useState("");

  const fetchOrder = async () => {
    try {
      const res = await fetch(`/api/public/orders/${encodeURIComponent(invoiceNumber)}`);
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Invoice tidak ditemukan.");
        setOrder(null);
      } else {
        setOrder(data.order);
        setError(null);
      }
    } catch {
      setError("Gagal memuat status transaksi.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOrder();
    const poll = setInterval(() => {
      if (order && ["UNPAID", "PAID", "PROCESSING"].includes(order.status)) {
        fetchOrder();
      }
    }, 10_000);
    return () => clearInterval(poll);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [invoiceNumber]);

  useEffect(() => {
    if (!order?.expiredAt || order.status !== "UNPAID") {
      setCountdown("");
      return;
    }
    const tick = () => {
      const diff = new Date(order.expiredAt!).getTime() - Date.now();
      if (diff <= 0) {
        setCountdown("Kedaluwarsa");
        return;
      }
      const h = Math.floor(diff / 3600_000);
      const m = Math.floor((diff % 3600_000) / 60_000);
      const s = Math.floor((diff % 60_000) / 1000);
      setCountdown(`${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`);
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [order?.expiredAt, order?.status]);

  const copyText = (value: string, label: string) => {
    navigator.clipboard.writeText(value);
    toast.success(`${label} disalin!`);
  };

  const activeStepIdx = order
    ? order.status === "SUCCESS"
      ? 3
      : order.status === "PROCESSING"
      ? 2
      : order.status === "PAID"
      ? 1
      : 0
    : 0;

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-8 sm:px-6">
        <div className="mb-6 flex items-center justify-between gap-4">
          <Link
            href="/transactions"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" />
            Riwayat Transaksi
          </Link>
          <Button variant="outline" size="sm" onClick={fetchOrder} className="gap-1.5">
            <RefreshCw className="h-3.5 w-3.5" />
            Segarkan Status
          </Button>
        </div>

        {loading ? (
          <Card className="p-12 text-center">
            <Loader2 className="mx-auto h-8 w-8 animate-spin text-primary" />
            <p className="mt-3 text-sm text-muted-foreground">Memuat detail invoice...</p>
          </Card>
        ) : error || !order ? (
          <Card className="p-12 text-center">
            <h1 className="text-xl font-bold text-foreground">Invoice Tidak Ditemukan</h1>
            <p className="mt-2 text-sm text-muted-foreground">{error}</p>
            <Link href="/" className="mt-6 inline-block">
              <Button>Kembali ke Beranda</Button>
            </Link>
          </Card>
        ) : (
          <div className="space-y-6">
            {/* Header Status Card */}
            <Card>
              <CardContent className="pt-6">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="text-xs text-muted-foreground">Nomor Invoice</div>
                    <div className="mt-1 flex items-center gap-2">
                      <h1 className="font-mono text-xl font-bold text-foreground sm:text-2xl">
                        {order.invoiceNumber}
                      </h1>
                      <button
                        type="button"
                        onClick={() => copyText(order.invoiceNumber, "Nomor Invoice")}
                        className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer"
                      >
                        <Copy className="h-4 w-4" />
                      </button>
                    </div>
                    <div className="mt-1 text-xs text-muted-foreground">
                      Dibuat {formatDateID(order.createdAt)} • Mode {order.mode}
                    </div>
                  </div>
                  <div className="text-right">
                    <StatusBadge status={order.status} />
                    {order.status === "UNPAID" && countdown && (
                      <div className="mt-2 flex items-center justify-end gap-1.5 font-mono text-sm font-bold text-amber-600 dark:text-amber-400">
                        <Clock className="h-4 w-4" />
                        {countdown}
                      </div>
                    )}
                  </div>
                </div>

                {/* Progress Steps */}
                <div className="mt-8 grid grid-cols-4 gap-2">
                  {STEPS.map((step, idx) => {
                    const done = idx <= activeStepIdx && !["FAILED", "EXPIRED"].includes(order.status);
                    return (
                      <div key={step.key} className="text-center">
                        <div
                          className={`mx-auto flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold ${
                            done
                              ? "bg-primary text-primary-foreground"
                              : "border border-border bg-muted text-muted-foreground"
                          }`}
                        >
                          {done && idx < activeStepIdx ? <CheckCircle2 className="h-4 w-4" /> : idx + 1}
                        </div>
                        <div className="mt-2 text-[11px] font-medium text-muted-foreground">
                          {step.label}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>

            {/* Payment Instructions (if UNPAID) */}
            {order.status === "UNPAID" && order.invoice && (
              <Card className="border-primary/30">
                <CardHeader>
                  <CardTitle>Instruksi Pembayaran ({order.paymentMethodName})</CardTitle>
                </CardHeader>
                <CardContent className="space-y-6">
                  <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-start">
                    {(order.invoice.qrDataUrl || order.invoice.qrUrl) && (
                      <div className="rounded-2xl border border-border bg-white p-3 shadow-sm">
                        <img
                          src={order.invoice.qrDataUrl || order.invoice.qrUrl!}
                          alt="QR Code Pembayaran"
                          className="h-52 w-52 object-contain"
                        />
                      </div>
                    )}
                    <div className="flex-1 space-y-4 w-full">
                      {order.invoice.payCode && (
                        <div className="rounded-xl border border-border bg-muted/50 p-4">
                          <div className="text-xs text-muted-foreground">
                            Kode Bayar / Nomor Virtual Account
                          </div>
                          <div className="mt-1 flex items-center justify-between gap-3">
                            <span className="font-mono text-xl font-bold text-foreground">
                              {order.invoice.payCode}
                            </span>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => copyText(order.invoice!.payCode!, "Kode Pembayaran")}
                            >
                              <Copy className="h-3.5 w-3.5" />
                              Salin
                            </Button>
                          </div>
                        </div>
                      )}
                      <div className="rounded-xl border border-border bg-muted/50 p-4">
                        <div className="text-xs text-muted-foreground">Total yang Harus Dibayar</div>
                        <div className="mt-1 text-2xl font-bold text-primary">
                          {formatIDR(order.totalAmount)}
                        </div>
                      </div>
                      {order.invoice.checkoutUrl && (
                        <a href={order.invoice.checkoutUrl} target="_blank" rel="noopener noreferrer">
                          <Button className="w-full gap-2">
                            Buka Halaman Pembayaran Tripay
                            <ExternalLink className="h-4 w-4" />
                          </Button>
                        </a>
                      )}
                      <p className="text-xs text-muted-foreground">
                        Status akan diperbarui otomatis setelah pembayaran terverifikasi oleh callback resmi Tripay.
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Order Summary */}
            <Card>
              <CardHeader>
                <CardTitle>Rincian Pesanan</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Game</span>
                  <span className="font-medium text-foreground">{order.categoryName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Produk</span>
                  <span className="font-medium text-foreground">{order.productName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">ID Akun Game</span>
                  <span className="font-mono font-medium text-foreground">
                    {order.targetUserId}
                    {order.targetZoneId ? ` (${order.targetZoneId})` : ""}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Metode Pembayaran</span>
                  <span className="font-medium text-foreground">{order.paymentMethodName}</span>
                </div>
                {order.supplierSn && (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">SN / Referensi</span>
                    <span className="font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                      {order.supplierSn}
                    </span>
                  </div>
                )}
                <div className="flex justify-between border-t border-border pt-3 text-base font-bold">
                  <span>Total Pembayaran</span>
                  <span className="text-primary">{formatIDR(order.totalAmount)}</span>
                </div>
              </CardContent>
            </Card>
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
}
