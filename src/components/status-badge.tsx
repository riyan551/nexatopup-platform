import { Badge } from "./ui/badge";

const STATUS_MAP: Record<
  string,
  { label: string; variant: "success" | "warning" | "danger" | "info" | "muted" | "default" }
> = {
  UNPAID: { label: "Belum Dibayar", variant: "warning" },
  PAID: { label: "Dibayar", variant: "info" },
  PROCESSING: { label: "Diproses", variant: "default" },
  SUCCESS: { label: "Sukses", variant: "success" },
  FAILED: { label: "Gagal", variant: "danger" },
  EXPIRED: { label: "Kedaluwarsa", variant: "muted" },
  REFUNDED: { label: "Refund", variant: "muted" },
  REFUND: { label: "Refund", variant: "muted" },
  CONNECTED: { label: "Terhubung", variant: "success" },
  UNCONFIGURED: { label: "Belum Dikonfigurasi", variant: "warning" },
  PENDING_TEST: { label: "Perlu Uji Koneksi", variant: "info" },
  COMPLETED: { label: "Selesai", variant: "success" },
  PENDING: { label: "Antrean", variant: "warning" },
  RUNNING: { label: "Berjalan", variant: "info" },
  SENT: { label: "Terkirim", variant: "success" },
  SKIPPED: { label: "Dilewati", variant: "muted" },
};

export function StatusBadge({ status }: { status: string }) {
  const key = status?.toUpperCase() || "UNPAID";
  const cfg = STATUS_MAP[key] ?? { label: key, variant: "muted" as const };
  return <Badge variant={cfg.variant}>{cfg.label}</Badge>;
}
