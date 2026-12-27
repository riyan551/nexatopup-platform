"use client";

import { useEffect, useState } from "react";
import { Loader2, RefreshCw } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { formatDateID, cn } from "@/lib/utils";

const TABS = [
  { key: "audit", label: "Audit Admin" },
  { key: "api", label: "Log API" },
  { key: "sync", label: "Sinkronisasi Produk" },
  { key: "supplier_callbacks", label: "Callback Digiflazz" },
  { key: "notifications", label: "Notifikasi" },
  { key: "jobs", label: "Background Jobs" },
];

export default function AdminLogsPage() {
  const [tab, setTab] = useState("audit");
  const [items, setItems] = useState<Array<Record<string, unknown>>>([]);
  const [loading, setLoading] = useState(true);

  const load = async (targetTab: string) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/audit?tab=${targetTab}`);
      const d = await res.json();
      setItems(d.items ?? []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load(tab);
  }, [tab]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Audit, Log API & Queue</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Jejak audit lengkap untuk seluruh aktivitas administrator, panggilan API, webhook, dan automation jobs.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => load(tab)} className="gap-2">
          <RefreshCw className="h-4 w-4" />
          Segarkan
        </Button>
      </div>

      <div className="flex flex-wrap gap-2">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={cn(
              "rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer",
              tab === t.key
                ? "bg-primary text-primary-foreground"
                : "border border-border bg-card text-muted-foreground hover:bg-muted"
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{TABS.find((t) => t.key === tab)?.label} ({items.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="py-10 text-center">
              <Loader2 className="mx-auto h-6 w-6 animate-spin text-primary" />
            </div>
          ) : items.length === 0 ? (
            <p className="text-sm text-muted-foreground">Belum ada catatan log untuk kategori ini.</p>
          ) : (
            <div className="space-y-2.5">
              {items.map((item, idx) => (
                <div key={String(item.id ?? idx)} className="rounded-xl border border-border p-3.5 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2 font-semibold text-foreground">
                    <span>
                      {String(item.action || item.endpoint || item.eventType || item.type || item.status || "LOG")}
                    </span>
                    <span className="font-mono text-[11px] font-normal text-muted-foreground">
                      {formatDateID(String(item.createdAt || item.startedAt || ""))}
                    </span>
                  </div>
                  <p className="mt-1 text-muted-foreground">
                    {String(
                      item.summary ||
                        item.message ||
                        item.errorMessage ||
                        (item.provider ? `${item.provider} (${item.mode})` : "") ||
                        JSON.stringify(item).slice(0, 180)
                    )}
                  </p>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
