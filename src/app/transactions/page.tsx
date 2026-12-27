"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Loader2, Receipt, Search } from "lucide-react";
import { Navbar } from "@/components/customer/navbar";
import { Footer } from "@/components/customer/footer";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/status-badge";
import { formatDateID, formatIDR } from "@/lib/utils";

interface OrderSummary {
  invoiceNumber: string;
  categoryName: string;
  productName: string;
  targetUserId: string;
  targetZoneId: string | null;
  totalAmount: number;
  paymentMethodName: string;
  status: string;
  createdAt: string;
}

export default function TransactionsPage() {
  const [query, setQuery] = useState("");
  const [orders, setOrders] = useState<OrderSummary[]>([]);
  const [searched, setSearched] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/public/orders?q=${encodeURIComponent(query.trim())}`);
      const data = await res.json();
      setOrders(data.orders ?? []);
      setSearched(true);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-10 sm:px-6">
        <div className="mx-auto max-w-2xl text-center">
          <h1 className="text-3xl font-bold tracking-tight text-foreground">
            Cek Status & Riwayat Transaksi
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Masukkan nomor invoice, nomor WhatsApp, atau email yang digunakan saat pembelian.
          </p>
          <form onSubmit={handleSearch} className="mt-6 flex gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="INV-261227-XXXX / 0812xxxx / email"
                className="h-11 pl-10"
              />
            </div>
            <Button type="submit" size="lg" disabled={loading}>
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Cari"}
            </Button>
          </form>
        </div>

        <div className="mt-10">
          {!searched ? (
            <Card className="p-12 text-center">
              <Receipt className="mx-auto h-10 w-10 text-muted-foreground/60" />
              <p className="mt-3 text-sm font-medium text-foreground">
                Lacak pesanan Anda secara real-time
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Seluruh transaksi tersimpan aman dengan verifikasi otomatis.
              </p>
            </Card>
          ) : orders.length === 0 ? (
            <Card className="p-12 text-center">
              <p className="text-sm font-semibold text-foreground">Transaksi tidak ditemukan</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Pastikan nomor invoice, nomor WhatsApp, atau email sudah benar.
              </p>
            </Card>
          ) : (
            <div className="space-y-3">
              {orders.map((o) => (
                <Link key={o.invoiceNumber} href={`/order/${o.invoiceNumber}`}>
                  <Card className="transition-colors hover:border-primary/40">
                    <CardContent className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-sm font-bold text-foreground">
                            {o.invoiceNumber}
                          </span>
                          <StatusBadge status={o.status} />
                        </div>
                        <div className="mt-1 text-sm font-medium text-foreground">
                          {o.categoryName} — {o.productName}
                        </div>
                        <div className="mt-0.5 text-xs text-muted-foreground">
                          {formatDateID(o.createdAt)} • {o.paymentMethodName}
                        </div>
                      </div>
                      <div className="flex items-center gap-4">
                        <div className="text-right">
                          <div className="text-base font-bold text-primary">
                            {formatIDR(o.totalAmount)}
                          </div>
                        </div>
                        <ArrowRight className="h-4 w-4 text-muted-foreground" />
                      </div>
                    </CardContent>
                  </Card>
                </Link>
              ))}
            </div>
          )}
        </div>
      </main>
      <Footer />
    </div>
  );
}
