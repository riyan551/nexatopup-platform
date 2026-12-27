"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Lock, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

export default function SetupPage() {
  const router = useRouter();
  const [checking, setChecking] = useState(true);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [requiresToken, setRequiresToken] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [setupToken, setSetupToken] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetch("/api/setup")
      .then((r) => r.json())
      .then((d) => {
        setNeedsSetup(Boolean(d.needsSetup));
        setRequiresToken(Boolean(d.requiresToken));
        if (!d.needsSetup) {
          router.replace("/admin/login");
        }
      })
      .finally(() => setChecking(false));
  }, [router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/setup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password, setupToken: setupToken || undefined }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Setup gagal.");
        return;
      }
      toast.success("Akun Super Administrator berhasil dibuat!");
      router.replace("/admin");
    } catch {
      toast.error("Gagal terhubung ke server.");
    } finally {
      setSubmitting(false);
    }
  };

  if (checking) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!needsSetup) return null;

  return (
    <div className="flex min-h-screen items-center justify-center bg-navy px-4 py-12">
      <Card className="w-full max-w-md border-white/10 bg-card shadow-2xl">
        <CardHeader className="text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/15 text-primary">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <CardTitle className="text-2xl font-bold">Setup Administrator Pertama</CardTitle>
          <CardDescription>
            Tidak ada password default tertanam di kode. Buat akun Super Admin pertama Anda untuk mengamankan panel.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-semibold">Nama Lengkap</label>
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Administrator Utama"
                required
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold">Email Admin</label>
              <Input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@domainanda.com"
                required
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold">Password Kuat</label>
              <Input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Min. 10 karakter, huruf besar & angka"
                required
              />
              <p className="mt-1 text-[11px] text-muted-foreground">
                Disimpan aman dengan hashing bcrypt (cost 12).
              </p>
            </div>
            {requiresToken && (
              <div>
                <label className="mb-1.5 block text-xs font-semibold">Setup Token (dari .env)</label>
                <Input
                  type="password"
                  value={setupToken}
                  onChange={(e) => setSetupToken(e.target.value)}
                  placeholder="Masukkan SETUP_TOKEN"
                  required
                />
              </div>
            )}
            <Button type="submit" size="lg" className="w-full" disabled={submitting}>
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Menyimpan...
                </>
              ) : (
                <>
                  <Lock className="h-4 w-4" />
                  Buat Akun Super Admin
                </>
              )}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
