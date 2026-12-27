"use client";

import { useEffect, useState } from "react";
import { Loader2, Save } from "lucide-react";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";

export default function AdminSettingsPage() {
  const [form, setForm] = useState({
    siteName: "NexaTopup",
    tagline: "",
    description: "",
    contactWhatsapp: "",
    contactEmail: "",
    contactTelegram: "",
    helpContent: "",
    maintenanceMode: false,
    maintenanceMessage: "",
    invoiceExpiryMinutes: 60,
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetch("/api/admin/settings")
      .then((r) => r.json())
      .then((d) => {
        if (d.settings) {
          setForm({
            siteName: d.settings.siteName ?? "NexaTopup",
            tagline: d.settings.tagline ?? "",
            description: d.settings.description ?? "",
            contactWhatsapp: d.settings.contactWhatsapp ?? "",
            contactEmail: d.settings.contactEmail ?? "",
            contactTelegram: d.settings.contactTelegram ?? "",
            helpContent: d.settings.helpContent ?? "",
            maintenanceMode: Boolean(d.settings.maintenanceMode),
            maintenanceMessage: d.settings.maintenanceMessage ?? "",
            invoiceExpiryMinutes: Number(d.settings.invoiceExpiryMinutes ?? 60),
          });
        }
      })
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      if (res.ok) toast.success("Pengaturan website disimpan.");
      else toast.error("Gagal menyimpan pengaturan.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="py-12 text-center">
        <Loader2 className="mx-auto h-7 w-7 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <form onSubmit={handleSave} className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Pengaturan Website</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Identitas website, informasi kontak, pusat bantuan, dan mode pemeliharaan.
          </p>
        </div>
        <Button type="submit" disabled={saving} className="gap-2">
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          Simpan Perubahan
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Identitas & Kontak</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-semibold">Nama Website</label>
            <Input value={form.siteName} onChange={(e) => setForm((p) => ({ ...p, siteName: e.target.value }))} />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold">Tagline</label>
            <Input value={form.tagline} onChange={(e) => setForm((p) => ({ ...p, tagline: e.target.value }))} />
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1.5 block text-xs font-semibold">Deskripsi</label>
            <Input value={form.description} onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))} />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold">WhatsApp Resmi</label>
            <Input value={form.contactWhatsapp} onChange={(e) => setForm((p) => ({ ...p, contactWhatsapp: e.target.value }))} placeholder="0812xxxxxxxx" />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold">Email Resmi</label>
            <Input value={form.contactEmail} onChange={(e) => setForm((p) => ({ ...p, contactEmail: e.target.value }))} placeholder="support@domain.com" />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold">Telegram</label>
            <Input value={form.contactTelegram} onChange={(e) => setForm((p) => ({ ...p, contactTelegram: e.target.value }))} placeholder="@nexatopup" />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold">Kedaluwarsa Invoice (Menit)</label>
            <Input type="number" value={form.invoiceExpiryMinutes} onChange={(e) => setForm((p) => ({ ...p, invoiceExpiryMinutes: Number(e.target.value || 60) }))} />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Halaman Bantuan & Mode Pemeliharaan</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold">Konten Pusat Bantuan</label>
            <textarea
              rows={6}
              value={form.helpContent}
              onChange={(e) => setForm((p) => ({ ...p, helpContent: e.target.value }))}
              className="w-full rounded-xl border border-input bg-background p-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </div>
          <div className="flex items-center justify-between rounded-xl border border-border p-4">
            <div>
              <div className="text-sm font-semibold">Maintenance Mode</div>
              <div className="text-xs text-muted-foreground">
                Menutup sementara halaman pelanggan dan checkout saat pemeliharaan sistem.
              </div>
            </div>
            <Switch
              checked={form.maintenanceMode}
              onCheckedChange={(v) => setForm((p) => ({ ...p, maintenanceMode: v }))}
            />
          </div>
        </CardContent>
      </Card>
    </form>
  );
}
