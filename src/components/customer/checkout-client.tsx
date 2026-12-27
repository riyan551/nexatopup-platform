"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  CreditCard,
  Info,
  Loader2,
  Lock,
  ShieldCheck,
  Tag,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatIDR, cn } from "@/lib/utils";

interface ProductItem {
  id: string;
  skuCode: string;
  name: string;
  productType: string;
  description: string | null;
  sellPrice: number;
  effectivePrice: number;
  isPromo: boolean;
  available: boolean;
}

interface ChannelItem {
  id: string;
  code: string;
  name: string;
  group: string;
  iconUrl: string | null;
  feeFlat: number;
  feePercent: number;
  feePaidBy: "CUSTOMER" | "MERCHANT";
  minAmount: number;
  maxAmount: number;
}

interface CategoryDetail {
  id: string;
  slug: string;
  name: string;
  publisher: string | null;
  imageUrl: string | null;
  description: string | null;
  guideText: string | null;
  requiresZoneId: boolean;
  userIdLabel: string;
  zoneIdLabel: string | null;
  userIdPlaceholder: string | null;
  zoneIdPlaceholder: string | null;
}

export function CheckoutClient({
  category,
  products,
  channels,
  tripayReady,
  tripayMode,
}: {
  category: CategoryDetail;
  products: ProductItem[];
  channels: ChannelItem[];
  tripayReady: boolean;
  tripayMode: "SANDBOX" | "PRODUCTION";
}) {
  const router = useRouter();
  const [userId, setUserId] = useState("");
  const [zoneId, setZoneId] = useState("");
  const [selectedProductId, setSelectedProductId] = useState<string>(products[0]?.id ?? "");
  const [selectedChannelCode, setSelectedChannelCode] = useState<string>(channels[0]?.code ?? "");
  const [whatsapp, setWhatsapp] = useState("");
  const [email, setEmail] = useState("");
  const [promoCode, setPromoCode] = useState("");
  const [appliedPromo, setAppliedPromo] = useState<{ code: string; name: string; discountAmount: number } | null>(null);
  const [validatingPromo, setValidatingPromo] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const selectedProduct = useMemo(
    () => products.find((p) => p.id === selectedProductId) ?? null,
    [products, selectedProductId]
  );

  const selectedChannel = useMemo(
    () => channels.find((c) => c.code === selectedChannelCode) ?? null,
    [channels, selectedChannelCode]
  );

  const groupedChannels = useMemo(() => {
    const map = new Map<string, ChannelItem[]>();
    for (const ch of channels) {
      const list = map.get(ch.group) ?? [];
      list.push(ch);
      map.set(ch.group, list);
    }
    return Array.from(map.entries());
  }, [channels]);

  const computeFee = (ch: ChannelItem | null, base: number) => {
    if (!ch || ch.feePaidBy === "MERCHANT") return 0;
    let fee = Math.round(ch.feeFlat + (base * ch.feePercent) / 100);
    if (["OVO", "SHOPEEPAY", "DANA"].includes(ch.code.toUpperCase()) && fee > 0 && fee < 1000) {
      fee = 1000;
    }
    return fee;
  };

  const basePrice = selectedProduct?.effectivePrice ?? 0;
  const discount = appliedPromo?.discountAmount ?? 0;
  const subtotal = Math.max(0, basePrice - discount);
  const paymentFee = computeFee(selectedChannel, subtotal);
  const totalAmount = subtotal + paymentFee;

  const handleApplyPromo = async () => {
    if (!promoCode.trim()) return;
    if (!selectedProduct) {
      toast.error("Pilih nominal top-up terlebih dahulu.");
      return;
    }
    setValidatingPromo(true);
    try {
      const res = await fetch("/api/public/promo/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: promoCode.trim(), subtotal: basePrice }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAppliedPromo(null);
        toast.error(data.error || "Kode promo tidak berlaku.");
      } else {
        setAppliedPromo(data.promo);
        toast.success(`Kode ${data.promo.code} berhasil diterapkan!`);
      }
    } catch {
      toast.error("Gagal memvalidasi kode promo.");
    } finally {
      setValidatingPromo(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userId.trim()) {
      toast.error(`Masukkan ${category.userIdLabel} terlebih dahulu.`);
      return;
    }
    if (category.requiresZoneId && !zoneId.trim()) {
      toast.error(`Masukkan ${category.zoneIdLabel || "Zone ID"} terlebih dahulu.`);
      return;
    }
    if (!selectedProduct) {
      toast.error("Pilih nominal top-up.");
      return;
    }
    if (!selectedChannel) {
      toast.error("Pilih metode pembayaran.");
      return;
    }
    if (!whatsapp.trim() && !email.trim()) {
      toast.error("Masukkan nomor WhatsApp atau email untuk notifikasi.");
      return;
    }

    setSubmitting(true);
    try {
      const idempotencyKey = `ck-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
      const res = await fetch("/api/public/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: selectedProduct.id,
          paymentChannelCode: selectedChannel.code,
          targetUserId: userId.trim(),
          targetZoneId: zoneId.trim() || null,
          contactWhatsapp: whatsapp.trim() || null,
          contactEmail: email.trim() || null,
          promoCode: appliedPromo?.code || null,
          idempotencyKey,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Gagal membuat invoice pembayaran.");
        return;
      }
      toast.success("Invoice berhasil dibuat! Mengalihkan ke halaman pembayaran...");
      router.push(`/order/${data.invoiceNumber}`);
    } catch {
      toast.error("Koneksi gagal. Silakan coba lagi.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="grid gap-6 lg:grid-cols-12">
      {/* Left: Steps 1-4 */}
      <div className="space-y-6 lg:col-span-8">
        {!tripayReady && (
          <div className="flex items-start gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-800 dark:text-amber-200">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
            <div>
              <p className="font-semibold">Payment Gateway Tripay Belum Dikonfigurasi</p>
              <p className="mt-0.5 text-xs opacity-90">
                Pembuatan invoice nyata membutuhkan API Key, Merchant Code, dan Private Key Tripay.
                Administrator dapat mengaturnya melalui <strong>Dashboard Admin → Pengaturan API</strong>.
              </p>
            </div>
          </div>
        )}

        {/* Step 1: Target Account */}
        <Card>
          <CardHeader className="flex flex-row items-center gap-3 pb-4">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary text-xs font-bold text-primary-foreground">
              1
            </span>
            <CardTitle>Masukkan Data Akun</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className={cn("grid gap-4", category.requiresZoneId ? "sm:grid-cols-2" : "sm:grid-cols-1")}>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-foreground">
                  {category.userIdLabel} *
                </label>
                <Input
                  id="input-user-id"
                  value={userId}
                  onChange={(e) => setUserId(e.target.value)}
                  placeholder={category.userIdPlaceholder || `Masukkan ${category.userIdLabel}`}
                  required
                />
              </div>
              {category.requiresZoneId && (
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-foreground">
                    {category.zoneIdLabel || "Zone ID"} *
                  </label>
                  <Input
                    id="input-zone-id"
                    value={zoneId}
                    onChange={(e) => setZoneId(e.target.value)}
                    placeholder={category.zoneIdPlaceholder || "Masukkan Zone ID / Server"}
                    required
                  />
                </div>
              )}
            </div>
            {category.guideText && (
              <div className="flex items-start gap-2 rounded-xl bg-muted/70 p-3 text-xs text-muted-foreground">
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                <span>{category.guideText}</span>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Step 2: Nominal */}
        <Card>
          <CardHeader className="flex flex-row items-center gap-3 pb-4">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary text-xs font-bold text-primary-foreground">
              2
            </span>
            <CardTitle>Pilih Nominal Top-Up</CardTitle>
          </CardHeader>
          <CardContent>
            {products.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
                Belum ada nominal aktif untuk game ini.
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {products.map((prod) => {
                  const selected = prod.id === selectedProductId;
                  return (
                    <button
                      key={prod.id}
                      type="button"
                      disabled={!prod.available}
                      onClick={() => {
                        setSelectedProductId(prod.id);
                        setAppliedPromo(null);
                      }}
                      className={cn(
                        "relative flex flex-col items-start rounded-xl border p-3.5 text-left transition-all cursor-pointer",
                        selected
                          ? "border-primary bg-primary/10 ring-1 ring-primary"
                          : "border-border bg-background hover:border-primary/40 hover:bg-muted/50",
                        !prod.available && "opacity-50 cursor-not-allowed"
                      )}
                    >
                      {selected && (
                        <CheckCircle2 className="absolute right-2.5 top-2.5 h-4 w-4 text-primary" />
                      )}
                      <span className="pr-5 text-sm font-semibold leading-snug text-foreground">
                        {prod.name}
                      </span>
                      <div className="mt-2 flex flex-wrap items-baseline gap-1.5">
                        <span className="text-sm font-bold text-primary">
                          {formatIDR(prod.effectivePrice)}
                        </span>
                        {prod.isPromo && (
                          <span className="text-[11px] text-muted-foreground line-through">
                            {formatIDR(prod.sellPrice)}
                          </span>
                        )}
                      </div>
                      {!prod.available && (
                        <span className="mt-1 text-[10px] font-semibold text-destructive">Gangguan</span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Step 3: Payment Method */}
        <Card>
          <CardHeader className="flex flex-row items-center gap-3 pb-4">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary text-xs font-bold text-primary-foreground">
              3
            </span>
            <CardTitle>Pilih Metode Pembayaran</CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            {groupedChannels.map(([groupName, list]) => (
              <div key={groupName}>
                <div className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  {groupName}
                </div>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  {list.map((ch) => {
                    const selected = ch.code === selectedChannelCode;
                    const fee = computeFee(ch, subtotal);
                    const total = subtotal + fee;
                    return (
                      <button
                        key={ch.code}
                        type="button"
                        onClick={() => setSelectedChannelCode(ch.code)}
                        className={cn(
                          "flex items-center justify-between gap-3 rounded-xl border p-3.5 text-left transition-all cursor-pointer",
                          selected
                            ? "border-primary bg-primary/10 ring-1 ring-primary"
                            : "border-border bg-background hover:border-primary/40 hover:bg-muted/50"
                        )}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            {ch.iconUrl ? (
                              <img src={ch.iconUrl} alt={ch.name} className="h-5 w-8 object-contain" />
                            ) : (
                              <CreditCard className="h-4 w-4 text-primary shrink-0" />
                            )}
                            <span className="truncate text-sm font-semibold text-foreground">
                              {ch.code}
                            </span>
                          </div>
                          <div className="mt-0.5 truncate text-[11px] text-muted-foreground">
                            {ch.name}
                          </div>
                        </div>
                        <div className="shrink-0 text-right">
                          <div className="text-xs font-bold text-foreground">
                            {selectedProduct ? formatIDR(total) : "-"}
                          </div>
                          {fee > 0 && (
                            <div className="text-[10px] text-muted-foreground">
                              +{formatIDR(fee)} fee
                            </div>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        {/* Step 4: Contact & Promo */}
        <Card>
          <CardHeader className="flex flex-row items-center gap-3 pb-4">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary text-xs font-bold text-primary-foreground">
              4
            </span>
            <CardTitle>Kontak & Kode Promo</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-foreground">
                  Nomor WhatsApp *
                </label>
                <Input
                  id="input-whatsapp"
                  value={whatsapp}
                  onChange={(e) => setWhatsapp(e.target.value)}
                  placeholder="Contoh: 081234567890"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-foreground">
                  Email (Opsional)
                </label>
                <Input
                  id="input-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nama@email.com"
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-foreground">
                Kode Promo
              </label>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Tag className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={promoCode}
                    onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
                    placeholder="Masukkan kode voucher"
                    className="pl-9 uppercase"
                  />
                </div>
                <Button
                  type="button"
                  variant="outline"
                  disabled={validatingPromo || !promoCode.trim()}
                  onClick={handleApplyPromo}
                >
                  {validatingPromo ? <Loader2 className="h-4 w-4 animate-spin" /> : "Terapkan"}
                </Button>
              </div>
              {appliedPromo && (
                <p className="mt-1.5 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                  Promo {appliedPromo.code} aktif: hemat {formatIDR(appliedPromo.discountAmount)}.
                </p>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Right: Sticky Summary */}
      <div className="lg:col-span-4">
        <div className="sticky top-24 space-y-4">
          <Card className="border-primary/25">
            <CardHeader className="pb-4">
              <div className="flex items-center gap-3">
                <img
                  src={category.imageUrl || "/images/game-ml.jpg"}
                  alt={category.name}
                  className="h-14 w-12 rounded-xl object-cover"
                />
                <div>
                  <CardTitle className="text-base">{category.name}</CardTitle>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Mode Pembayaran: {tripayMode}
                  </p>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2.5 border-t border-border pt-4 text-sm">
                <div className="flex justify-between gap-2">
                  <span className="text-muted-foreground">Nominal</span>
                  <span className="font-medium text-right text-foreground">
                    {selectedProduct?.name || "-"}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-muted-foreground">Tujuan</span>
                  <span className="font-mono text-xs font-medium text-foreground">
                    {userId ? (zoneId ? `${userId} (${zoneId})` : userId) : "-"}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-muted-foreground">Pembayaran</span>
                  <span className="font-medium text-foreground">
                    {selectedChannel?.code || "-"}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-muted-foreground">Harga Produk</span>
                  <span className="text-foreground">{formatIDR(basePrice)}</span>
                </div>
                {discount > 0 && (
                  <div className="flex justify-between gap-2 text-emerald-600 dark:text-emerald-400">
                    <span>Diskon Promo</span>
                    <span>-{formatIDR(discount)}</span>
                  </div>
                )}
                <div className="flex justify-between gap-2">
                  <span className="text-muted-foreground">Biaya Layanan</span>
                  <span className="text-foreground">{formatIDR(paymentFee)}</span>
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-border pt-4">
                <span className="text-sm font-semibold text-foreground">Total Pembayaran</span>
                <span className="text-xl font-bold text-primary">{formatIDR(totalAmount)}</span>
              </div>

              <Button
                id="btn-submit-checkout"
                type="submit"
                size="lg"
                className="w-full"
                disabled={submitting || !selectedProduct || !selectedChannel}
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Membuat Invoice...
                  </>
                ) : (
                  <>
                    <Lock className="h-4 w-4" />
                    Buat Pesanan & Bayar
                  </>
                )}
              </Button>

              <div className="flex items-center justify-center gap-1.5 text-[11px] text-muted-foreground">
                <ShieldCheck className="h-3.5 w-3.5 text-primary" />
                <span>Diverifikasi otomatis via callback resmi Tripay</span>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </form>
  );
}
