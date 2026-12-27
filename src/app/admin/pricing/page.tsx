"use client";

import { useEffect, useState } from "react";
import { Calculator, Loader2, Save } from "lucide-react";
import { toast } from "sonner";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

interface CatRule {
  id: string;
  name: string;
  marginType: "PERCENT" | "FIXED" | null;
  marginValue: number | null;
  roundingMode: "NONE" | "UP_100" | "UP_500" | "UP_1000";
}

export default function AdminPricingPage() {
  const [globalMarginType, setGlobalMarginType] = useState<"PERCENT" | "FIXED">("PERCENT");
  const [globalMarginValue, setGlobalMarginValue] = useState("5");
  const [globalRoundingMode, setGlobalRoundingMode] = useState<"NONE" | "UP_100" | "UP_500" | "UP_1000">("UP_100");
  const [categories, setCategories] = useState<CatRule[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/pricing");
      const d = await res.json();
      if (d.global) {
        setGlobalMarginType(d.global.globalMarginType);
        setGlobalMarginValue(String(d.global.globalMarginValue));
        setGlobalRoundingMode(d.global.globalRoundingMode);
      }
      setCategories(d.categories ?? []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const saveGlobal = async (recalculateAll: boolean) => {
    setSaving(true);
    try {
      const res = await fetch("/api/admin/pricing", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          globalMarginType,
          globalMarginValue: Number(globalMarginValue),
          globalRoundingMode,
          recalculateAll,
        }),
      });
      const d = await res.json();
      if (!res.ok) toast.error(d.error || "Gagal menyimpan aturan harga.");
      else
        toast.success(
          recalculateAll
            ? `Aturan disimpan & ${d.recalculatedCount} produk dihitung ulang!`
            : "Aturan margin global disimpan."
        );
    } finally {
      setSaving(false);
    }
  };

  const saveCategory = async (cat: CatRule) => {
    const res = await fetch("/api/admin/pricing", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ categoryUpdate: cat }),
    });
    if (res.ok) toast.success(`Margin ${cat.name} diperbarui.`);
    else toast.error("Gagal memperbarui margin kategori.");
  };

  if (loading) {
    return (
      <div className="py-12 text-center">
        <Loader2 className="mx-auto h-7 w-7 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Pengaturan Harga & Margin</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Atur margin persentase, nominal tetap, pembulatan harga jual, dan override per kategori game.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Aturan Margin Global</CardTitle>
          <CardDescription>
            Berlaku otomatis untuk seluruh produk yang tidak menggunakan harga khusus.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1.5 block text-xs font-semibold">Tipe Margin</label>
              <select
                value={globalMarginType}
                onChange={(e) => setGlobalMarginType(e.target.value as "PERCENT" | "FIXED")}
                className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm"
              >
                <option value="PERCENT">Persentase (%)</option>
                <option value="FIXED">Nominal Tetap (Rp)</option>
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold">
                Nilai Margin ({globalMarginType === "PERCENT" ? "%" : "Rp"})
              </label>
              <Input
                type="number"
                value={globalMarginValue}
                onChange={(e) => setGlobalMarginValue(e.target.value)}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold">Pembulatan Harga</label>
              <select
                value={globalRoundingMode}
                onChange={(e) => setGlobalRoundingMode(e.target.value as CatRule["roundingMode"])}
                className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm"
              >
                <option value="NONE">Tanpa Pembulatan</option>
                <option value="UP_100">Ke Atas Rp 100</option>
                <option value="UP_500">Ke Atas Rp 500</option>
                <option value="UP_1000">Ke Atas Rp 1.000</option>
              </select>
            </div>
          </div>
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="outline" disabled={saving} onClick={() => saveGlobal(false)} className="gap-2">
              <Save className="h-4 w-4" />
              Simpan Aturan
            </Button>
            <Button disabled={saving} onClick={() => saveGlobal(true)} className="gap-2">
              <Calculator className="h-4 w-4" />
              Simpan & Hitung Ulang Semua Produk
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Override Margin per Kategori</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {categories.map((cat, idx) => (
            <div key={cat.id} className="grid items-center gap-3 rounded-xl border border-border p-3.5 sm:grid-cols-12">
              <div className="font-medium text-sm sm:col-span-4">{cat.name}</div>
              <select
                value={cat.marginType ?? ""}
                onChange={(e) => {
                  const next = [...categories];
                  next[idx] = { ...cat, marginType: (e.target.value || null) as CatRule["marginType"] };
                  setCategories(next);
                }}
                className="h-9 rounded-lg border border-input bg-background px-2.5 text-xs sm:col-span-3"
              >
                <option value="">Ikuti Global</option>
                <option value="PERCENT">Persentase (%)</option>
                <option value="FIXED">Tetap (Rp)</option>
              </select>
              <Input
                type="number"
                placeholder="Nilai"
                value={cat.marginValue ?? ""}
                onChange={(e) => {
                  const next = [...categories];
                  next[idx] = { ...cat, marginValue: e.target.value === "" ? null : Number(e.target.value) };
                  setCategories(next);
                }}
                className="h-9 text-xs sm:col-span-2"
              />
              <Button size="sm" variant="outline" onClick={() => saveCategory(cat)} className="sm:col-span-3">
                Simpan Kategori
              </Button>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
