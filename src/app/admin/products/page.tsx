"use client";

import { useEffect, useState } from "react";
import { Loader2, Plus, RefreshCw, Search, Star } from "lucide-react";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { formatIDR } from "@/lib/utils";

interface ProductRow {
  id: string;
  categoryId: string;
  categoryName: string;
  skuCode: string;
  supplierSkuCode: string | null;
  name: string;
  costPrice: number;
  sellPrice: number;
  promoPrice: number | null;
  isManual: boolean;
  isFeatured: boolean;
  isActive: boolean;
  supplierAvailable: boolean;
  sortOrder: number;
}

interface CategoryOption {
  id: string;
  name: string;
  slug: string;
}

export default function AdminProductsPage() {
  const [items, setItems] = useState<ProductRow[]>([]);
  const [categories, setCategories] = useState<CategoryOption[]>([]);
  const [total, setTotal] = useState(0);
  const [q, setQ] = useState("");
  const [catFilter, setCatFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({
    categoryId: "",
    skuCode: "",
    supplierSkuCode: "",
    name: "",
    costPrice: "",
    sellPrice: "",
  });

  const load = async () => {
    setLoading(true);
    try {
      const sp = new URLSearchParams({ pageSize: "50" });
      if (q.trim()) sp.set("q", q.trim());
      if (catFilter) sp.set("categoryId", catFilter);
      const res = await fetch(`/api/admin/products?${sp.toString()}`);
      const data = await res.json();
      setItems(data.items ?? []);
      setTotal(data.total ?? 0);
      setCategories(data.categories ?? []);
      if (!form.categoryId && data.categories?.[0]?.id) {
        setForm((prev) => ({ ...prev, categoryId: data.categories[0].id }));
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [catFilter]);

  const handleSync = async () => {
    setSyncing(true);
    try {
      const res = await fetch("/api/admin/products/sync", { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Sinkronisasi Digiflazz gagal.");
      } else {
        toast.success(
          `Sinkronisasi selesai: ${data.totalFetched} produk (${data.createdCount} baru, ${data.updatedCount} diperbarui).`
        );
        await load();
      }
    } finally {
      setSyncing(false);
    }
  };

  const toggleProduct = async (id: string, patch: Record<string, unknown>) => {
    const res = await fetch(`/api/admin/products/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    if (res.ok) {
      toast.success("Produk diperbarui.");
      await load();
    } else {
      const d = await res.json();
      toast.error(d.error || "Gagal memperbarui produk.");
    }
  };

  const handleAddManual = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/products", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        categoryId: form.categoryId,
        skuCode: form.skuCode,
        supplierSkuCode: form.supplierSkuCode || null,
        name: form.name,
        costPrice: Number(form.costPrice || 0),
        sellPrice: Number(form.sellPrice || 0),
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error || "Gagal menambah produk.");
      return;
    }
    toast.success("Produk manual ditambahkan!");
    setShowAdd(false);
    setForm((prev) => ({ ...prev, skuCode: "", supplierSkuCode: "", name: "", costPrice: "", sellPrice: "" }));
    await load();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Manajemen Produk</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Total {total} produk terdaftar. Kelola harga modal, harga jual, status, dan sinkronisasi Digiflazz.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => setShowAdd((v) => !v)} className="gap-2">
            <Plus className="h-4 w-4" />
            Tambah Manual
          </Button>
          <Button onClick={handleSync} disabled={syncing} className="gap-2">
            <RefreshCw className={`h-4 w-4 ${syncing ? "animate-spin" : ""}`} />
            Sinkronisasi Digiflazz
          </Button>
        </div>
      </div>

      {showAdd && (
        <Card className="border-primary/30">
          <CardHeader>
            <CardTitle>Tambah Produk Manual</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleAddManual} className="grid gap-4 sm:grid-cols-3">
              <select
                value={form.categoryId}
                onChange={(e) => setForm((p) => ({ ...p, categoryId: e.target.value }))}
                className="h-10 rounded-lg border border-input bg-background px-3 text-sm"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <Input
                placeholder="SKU Internal (cth: ML-500)"
                value={form.skuCode}
                onChange={(e) => setForm((p) => ({ ...p, skuCode: e.target.value }))}
                required
              />
              <Input
                placeholder="SKU Digiflazz (opsional)"
                value={form.supplierSkuCode}
                onChange={(e) => setForm((p) => ({ ...p, supplierSkuCode: e.target.value }))}
              />
              <Input
                placeholder="Nama Produk"
                value={form.name}
                onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                required
              />
              <Input
                type="number"
                placeholder="Harga Modal (Rp)"
                value={form.costPrice}
                onChange={(e) => setForm((p) => ({ ...p, costPrice: e.target.value }))}
                required
              />
              <Input
                type="number"
                placeholder="Harga Jual (Rp)"
                value={form.sellPrice}
                onChange={(e) => setForm((p) => ({ ...p, sellPrice: e.target.value }))}
                required
              />
              <div className="sm:col-span-3 flex justify-end gap-2">
                <Button type="button" variant="ghost" onClick={() => setShowAdd(false)}>
                  Batal
                </Button>
                <Button type="submit">Simpan Produk</Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && load()}
              placeholder="Cari nama produk atau SKU..."
              className="pl-9"
            />
          </div>
          <div className="flex items-center gap-2">
            <select
              value={catFilter}
              onChange={(e) => setCatFilter(e.target.value)}
              className="h-10 rounded-lg border border-input bg-background px-3 text-sm"
            >
              <option value="">Semua Kategori</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <Button variant="outline" size="sm" onClick={load}>
              Filter
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="py-10 text-center">
              <Loader2 className="mx-auto h-6 w-6 animate-spin text-primary" />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-border text-xs text-muted-foreground">
                    <th className="pb-3 pr-4 font-semibold">SKU</th>
                    <th className="pb-3 pr-4 font-semibold">Produk</th>
                    <th className="pb-3 pr-4 font-semibold">Modal</th>
                    <th className="pb-3 pr-4 font-semibold">Jual</th>
                    <th className="pb-3 pr-4 font-semibold">Margin</th>
                    <th className="pb-3 pr-4 font-semibold">Unggulan</th>
                    <th className="pb-3 font-semibold">Aktif</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {items.map((p) => {
                    const margin = p.sellPrice - p.costPrice;
                    return (
                      <tr key={p.id} className="hover:bg-muted/40">
                        <td className="py-3 pr-4 font-mono text-xs">
                          <div className="font-semibold text-foreground">{p.skuCode}</div>
                          <Badge variant={p.isManual ? "muted" : "info"} className="mt-1 text-[10px]">
                            {p.isManual ? "Manual" : "Digiflazz"}
                          </Badge>
                        </td>
                        <td className="py-3 pr-4">
                          <div className="font-medium text-foreground">{p.name}</div>
                          <div className="text-xs text-muted-foreground">{p.categoryName}</div>
                        </td>
                        <td className="py-3 pr-4 text-xs text-muted-foreground">
                          {formatIDR(p.costPrice)}
                        </td>
                        <td className="py-3 pr-4 font-semibold text-foreground">
                          {formatIDR(p.sellPrice)}
                        </td>
                        <td className="py-3 pr-4 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                          {formatIDR(margin)}
                        </td>
                        <td className="py-3 pr-4">
                          <button
                            type="button"
                            onClick={() => toggleProduct(p.id, { isFeatured: !p.isFeatured })}
                            className="cursor-pointer rounded-md p-1 hover:bg-muted"
                            title="Toggle unggulan"
                          >
                            <Star
                              className={`h-4 w-4 ${
                                p.isFeatured ? "fill-amber-400 text-amber-400" : "text-muted-foreground"
                              }`}
                            />
                          </button>
                        </td>
                        <td className="py-3">
                          <Switch
                            checked={p.isActive}
                            onCheckedChange={(v) => toggleProduct(p.id, { isActive: v })}
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
