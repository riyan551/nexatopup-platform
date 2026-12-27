"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowRight, Search, Sparkles, Tag } from "lucide-react";
import { Input } from "@/components/ui/input";
import { formatIDR, cn } from "@/lib/utils";

export interface PublicCategory {
  id: string;
  slug: string;
  name: string;
  publisher: string | null;
  groupType: string;
  imageUrl: string | null;
  isFeatured: boolean;
  productCount: number;
}

export interface PublicFeaturedProduct {
  id: string;
  name: string;
  skuCode: string;
  categorySlug: string;
  categoryName: string;
  categoryImage: string | null;
  sellPrice: number;
  effectivePrice: number;
  isPromo: boolean;
}

const GROUPS = [
  { key: "ALL", label: "Semua" },
  { key: "GAME", label: "Game" },
  { key: "VOUCHER", label: "Voucher" },
  { key: "OTHER", label: "Lainnya" },
];

export function StorefrontClient({
  categories,
  featuredProducts,
}: {
  categories: PublicCategory[];
  featuredProducts: PublicFeaturedProduct[];
}) {
  const [group, setGroup] = useState("ALL");
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return categories.filter((c) => {
      const matchGroup = group === "ALL" || c.groupType === group;
      const matchQuery =
        !q || c.name.toLowerCase().includes(q) || (c.publisher?.toLowerCase().includes(q) ?? false);
      return matchGroup && matchQuery;
    });
  }, [categories, group, query]);

  return (
    <div className="space-y-16">
      {/* Game Catalog Section */}
      <section id="katalog" className="scroll-mt-24">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              Game Populer
            </h2>
            <p className="mt-1.5 text-sm text-muted-foreground">
              Pilih game untuk mulai top-up otomatis dengan harga transparan.
            </p>
          </div>
          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              id="search-game-input"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari game atau publisher..."
              className="pl-9"
            />
          </div>
        </div>

        <div className="mt-6 flex flex-wrap gap-2">
          {GROUPS.map((g) => (
            <button
              key={g.key}
              type="button"
              onClick={() => setGroup(g.key)}
              className={cn(
                "rounded-lg px-4 py-2 text-sm font-medium transition-all cursor-pointer",
                group === g.key
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "border border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground"
              )}
            >
              {g.label}
            </button>
          ))}
        </div>

        {filtered.length === 0 ? (
          <div className="mt-8 rounded-2xl border border-dashed border-border bg-card p-12 text-center">
            <p className="text-sm font-medium text-foreground">Game tidak ditemukan</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Coba kata kunci lain atau sinkronisasi produk dari Digiflazz melalui panel admin.
            </p>
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            {filtered.map((cat) => (
              <Link
                key={cat.id}
                href={`/game/${cat.slug}`}
                className="group relative flex flex-col overflow-hidden rounded-2xl border border-border bg-card transition-all duration-200 hover:-translate-y-1 hover:border-primary/50 hover:shadow-lg hover:shadow-primary/10"
              >
                <div className="relative aspect-[3/4] w-full overflow-hidden bg-navy">
                  <img
                    src={cat.imageUrl || "/images/game-hsr.svg"}
                    alt={cat.name}
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#050914] via-[#050914]/25 to-transparent" />
                  <div className="absolute inset-x-0 bottom-0 p-3.5">
                    <div className="text-[11px] font-medium text-sky-300">
                      {cat.publisher || "Digital Product"}
                    </div>
                    <h3 className="mt-0.5 line-clamp-2 text-sm font-bold leading-snug text-white">
                      {cat.name}
                    </h3>
                  </div>
                </div>
                <div className="flex items-center justify-between px-3.5 py-2.5 text-xs">
                  <span className="text-muted-foreground">{cat.productCount} nominal</span>
                  <span className="inline-flex items-center gap-1 font-semibold text-primary group-hover:translate-x-0.5 transition-transform">
                    Top-Up
                    <ArrowRight className="h-3 w-3" />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Featured & Promo Products */}
      {featuredProducts.length > 0 && (
        <section>
          <div className="flex items-end justify-between gap-4">
            <div>
              <h2 className="flex items-center gap-2 text-2xl font-bold tracking-tight text-foreground">
                <Sparkles className="h-5 w-5 text-primary" />
                Promo & Pilihan Unggulan
              </h2>
              <p className="mt-1.5 text-sm text-muted-foreground">
                Nominal terlaris dengan penawaran terbaik hari ini.
              </p>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {featuredProducts.map((item) => (
              <Link
                key={item.id}
                href={`/game/${item.categorySlug}`}
                className="group flex items-center gap-3.5 rounded-2xl border border-border bg-card p-3.5 transition-all hover:border-primary/40 hover:shadow-md"
              >
                <img
                  src={item.categoryImage || "/images/game-ml.jpg"}
                  alt={item.categoryName}
                  className="h-16 w-14 shrink-0 rounded-xl object-cover"
                />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[11px] font-medium text-muted-foreground">
                    {item.categoryName}
                  </div>
                  <div className="truncate text-sm font-semibold text-foreground">{item.name}</div>
                  <div className="mt-1 flex items-baseline gap-2">
                    <span className="text-sm font-bold text-primary">
                      {formatIDR(item.effectivePrice)}
                    </span>
                    {item.isPromo && (
                      <span className="inline-flex items-center gap-0.5 text-[11px] text-muted-foreground line-through">
                        {formatIDR(item.sellPrice)}
                      </span>
                    )}
                  </div>
                </div>
                {item.isPromo && (
                  <span className="shrink-0 rounded-md bg-emerald-500/15 p-1.5 text-emerald-600 dark:text-emerald-400">
                    <Tag className="h-3.5 w-3.5" />
                  </span>
                )}
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
