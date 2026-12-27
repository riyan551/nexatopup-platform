"use client";

import { useEffect, useState } from "react";
import { Loader2, Plus } from "lucide-react";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { formatIDR } from "@/lib/utils";

export default function AdminPromotionsPage() {
  const [items, setItems] = useState<Array<Record<string, unknown>>>([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({
    code: "",
    name: "",
    discountType: "PERCENT" as "PERCENT" | "FIXED",
    discountValue: "10",
    minPurchase: "10000",
    maxDiscount: "10000",
  });

  const load = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/promotions");
      const d = await res.json();
      setItems(d.items ?? []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/promotions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        code: form.code,
        name: form.name,
        discountType: form.discountType,
        discountValue: Number(form.discountValue),
        minPurchase: Number(form.minPurchase || 0),
        maxDiscount: form.maxDiscount ? Number(form.maxDiscount) : null,
      }),
    });
    const d = await res.json();
    if (!res.ok) toast.error(d.error || "Gagal membuat promo.");
    else {
      toast.success("Promo berhasil dibuat.");
      setForm((p) => ({ ...p, code: "", name: "" }));
      await load();
    }
  };

  const toggleActive = async (id: string, isActive: boolean) => {
    await fetch("/api/admin/promotions", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, isActive }),
    });
    await load();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Promo & Kode Voucher</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Buat kode diskon otomatis untuk meningkatkan konversi pelanggan.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Plus className="h-4 w-4 text-primary" />
            Buat Kode Promo Baru
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleCreate} className="grid gap-3 sm:grid-cols-3">
            <Input
              placeholder="Kode (cth: HEMAT10)"
              value={form.code}
              onChange={(e) => setForm((p) => ({ ...p, code: e.target.value.toUpperCase() }))}
              required
            />
            <Input
              placeholder="Nama Promo"
              value={form.name}
              onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
              required
            />
            <select
              value={form.discountType}
              onChange={(e) => setForm((p) => ({ ...p, discountType: e.target.value as "PERCENT" | "FIXED" }))}
              className="h-10 rounded-lg border border-input bg-background px-3 text-sm"
            >
              <option value="PERCENT">Persentase (%)</option>
              <option value="FIXED">Nominal Tetap (Rp)</option>
            </select>
            <Input
              type="number"
              placeholder="Nilai Diskon"
              value={form.discountValue}
              onChange={(e) => setForm((p) => ({ ...p, discountValue: e.target.value }))}
              required
            />
            <Input
              type="number"
              placeholder="Minimal Belanja"
              value={form.minPurchase}
              onChange={(e) => setForm((p) => ({ ...p, minPurchase: e.target.value }))}
            />
            <Button type="submit">Buat Promo</Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Daftar Promo ({items.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="py-8 text-center">
              <Loader2 className="mx-auto h-6 w-6 animate-spin text-primary" />
            </div>
          ) : items.length === 0 ? (
            <p className="text-sm text-muted-foreground">Belum ada kode promo aktif.</p>
          ) : (
            <div className="space-y-3">
              {items.map((p) => (
                <div key={String(p.id)} className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border p-4">
                  <div>
                    <div className="font-mono text-sm font-bold text-primary">{String(p.code)}</div>
                    <div className="text-sm font-medium">{String(p.name)}</div>
                    <div className="text-xs text-muted-foreground">
                      Diskon:{" "}
                      {p.discountType === "PERCENT"
                        ? `${p.discountValue}%`
                        : formatIDR(Number(p.discountValue))}{" "}
                      • Min: {formatIDR(Number(p.minPurchase))} • Digunakan: {String(p.usedCount)}x
                    </div>
                  </div>
                  <Switch
                    checked={Boolean(p.isActive)}
                    onCheckedChange={(v) => toggleActive(String(p.id), v)}
                  />
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
