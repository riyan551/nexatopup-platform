"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  LayoutDashboard,
  Package,
  Receipt,
  CreditCard,
  Percent,
  Users,
  Tag,
  Settings,
  KeyRound,
  Activity,
  LogOut,
  Menu,
  X,
  ExternalLink,
  Loader2,
} from "lucide-react";
import { toast } from "sonner";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { href: "/admin", label: "Overview", icon: LayoutDashboard, exact: true },
  { href: "/admin/products", label: "Produk & Game", icon: Package },
  { href: "/admin/transactions", label: "Transaksi", icon: Receipt },
  { href: "/admin/payments", label: "Pembayaran", icon: CreditCard },
  { href: "/admin/pricing", label: "Aturan Harga", icon: Percent },
  { href: "/admin/promotions", label: "Promo & Voucher", icon: Tag },
  { href: "/admin/users", label: "Pengguna & Admin", icon: Users },
  { href: "/admin/settings/api", label: "Pengaturan API", icon: KeyRound },
  { href: "/admin/settings", label: "Pengaturan Website", icon: Settings, exact: true },
  { href: "/admin/logs", label: "Audit & Logs", icon: Activity },
];

interface AdminInfo {
  id: string;
  name: string;
  email: string;
  roleCode: string;
  roleName: string;
}

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [admin, setAdmin] = useState<AdminInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const isAuthPage = pathname === "/admin/login";

  useEffect(() => {
    if (isAuthPage) {
      setLoading(false);
      return;
    }
    fetch("/api/auth/admin/me")
      .then(async (r) => {
        if (!r.ok) {
          const setupRes = await fetch("/api/setup").then((s) => s.json()).catch(() => ({ needsSetup: false }));
          router.replace(setupRes.needsSetup ? "/setup" : "/admin/login");
          return;
        }
        const d = await r.json();
        setAdmin(d.admin);
      })
      .finally(() => setLoading(false));
  }, [isAuthPage, router]);

  if (isAuthPage) {
    return <>{children}</>;
  }

  if (loading || !admin) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  const handleLogout = async () => {
    await fetch("/api/auth/admin/logout", { method: "POST" });
    toast.success("Anda telah keluar.");
    router.replace("/admin/login");
  };

  const sidebarContent = (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center gap-2.5 border-b border-border px-5">
        <img src="/images/logo.svg" alt="NexaTopup" className="h-8 w-8 rounded-lg" />
        <div className="min-w-0 leading-tight">
          <div className="truncate text-sm font-bold text-foreground">NexaTopup</div>
          <div className="text-[11px] font-medium text-muted-foreground">Admin Panel</div>
        </div>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
        {NAV_ITEMS.map((item) => {
          const active = item.exact
            ? pathname === item.href
            : pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setSidebarOpen(false)}
              className={cn(
                "flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors",
                active
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground"
              )}
            >
              <item.icon className="h-4 w-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-border p-4">
        <div className="mb-3 rounded-xl bg-muted/60 p-3">
          <div className="truncate text-xs font-bold text-foreground">{admin.name}</div>
          <div className="truncate text-[11px] text-muted-foreground">{admin.roleName}</div>
        </div>
        <Button variant="outline" size="sm" onClick={handleLogout} className="w-full gap-2">
          <LogOut className="h-3.5 w-3.5" />
          Keluar
        </Button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-background">
      {/* Desktop sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-border bg-card lg:block">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Mobile drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-black/60" onClick={() => setSidebarOpen(false)} />
          <aside className="relative z-10 w-64 bg-card shadow-2xl">
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              className="absolute right-3 top-4 rounded-lg p-1.5 text-muted-foreground hover:bg-muted"
            >
              <X className="h-4 w-4" />
            </button>
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-border bg-background/85 px-4 backdrop-blur-xl sm:px-6">
          <div className="flex items-center gap-3">
            <Button
              variant="ghost"
              size="icon"
              className="lg:hidden"
              onClick={() => setSidebarOpen(true)}
            >
              <Menu className="h-5 w-5" />
            </Button>
            <div className="hidden text-sm font-medium text-muted-foreground sm:block">
              Panel Kontrol Platform Top-Up Otomatis
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Link href="/" target="_blank">
              <Button variant="outline" size="sm" className="gap-1.5">
                <ExternalLink className="h-3.5 w-3.5" />
                Lihat Website
              </Button>
            </Link>
            <ThemeToggle />
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
