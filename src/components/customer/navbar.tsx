"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Menu, X, ShieldCheck, Search } from "lucide-react";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface NavbarProps {
  siteName?: string;
  logoUrl?: string | null;
}

const NAV_LINKS = [
  { href: "/", label: "Beranda" },
  { href: "/#katalog", label: "Game" },
  { href: "/transactions", label: "Cek Transaksi" },
  { href: "/help", label: "Bantuan" },
];

export function Navbar({ siteName = "NexaTopup", logoUrl }: NavbarProps) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-border/80 bg-background/85 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Link href="/" className="flex items-center gap-2.5 shrink-0">
          <img
            src={logoUrl || "/images/logo.svg"}
            alt={siteName}
            className="h-9 w-9 rounded-xl object-cover shadow-sm"
          />
          <div className="leading-tight">
            <div className="text-base font-bold tracking-tight text-foreground">{siteName}</div>
            <div className="hidden text-[11px] font-medium text-muted-foreground sm:block">
              Top-Up Otomatis
            </div>
          </div>
        </Link>

        <nav className="hidden items-center gap-1 md:flex">
          {NAV_LINKS.map((item) => {
            const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href.split("#")[0]) && item.href !== "/#katalog";
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "rounded-lg px-3.5 py-2 text-sm font-medium transition-colors",
                  active ? "bg-accent text-accent-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground"
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2">
          <Link href="/transactions" className="hidden sm:inline-flex">
            <Button variant="outline" size="sm" className="gap-1.5">
              <Search className="h-3.5 w-3.5" />
              Lacak Invoice
            </Button>
          </Link>
          <ThemeToggle />
          <Link href="/admin" className="hidden md:inline-flex">
            <Button size="sm" className="gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5" />
              Admin
            </Button>
          </Link>
          <Button
            variant="ghost"
            size="icon"
            className="md:hidden"
            aria-label="Buka menu navigasi"
            onClick={() => setOpen((v) => !v)}
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </Button>
        </div>
      </div>

      {open && (
        <div className="border-t border-border bg-card px-4 py-3 md:hidden">
          <div className="flex flex-col gap-1">
            {NAV_LINKS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setOpen(false)}
                className="rounded-lg px-3 py-2.5 text-sm font-medium text-foreground hover:bg-muted"
              >
                {item.label}
              </Link>
            ))}
            <Link
              href="/admin"
              onClick={() => setOpen(false)}
              className="mt-1 rounded-lg bg-primary px-3 py-2.5 text-center text-sm font-semibold text-primary-foreground"
            >
              Dashboard Admin
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
