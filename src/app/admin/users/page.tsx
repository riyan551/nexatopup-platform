"use client";

import { useEffect, useState } from "react";
import { Loader2, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";

export default function AdminUsersPage() {
  const [users, setUsers] = useState<Array<Record<string, unknown>>>([]);
  const [admins, setAdmins] = useState<Array<Record<string, unknown>>>([]);
  const [roles, setRoles] = useState<Array<{ id: string; code: string; name: string; _count: { permissions: number } }>>([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({ name: "", email: "", password: "", roleId: "" });

  const load = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/users");
      const d = await res.json();
      setUsers(d.users ?? []);
      setAdmins(d.admins ?? []);
      setRoles(d.roles ?? []);
      if (!form.roleId && d.roles?.[0]?.id) {
        setForm((p) => ({ ...p, roleId: d.roles[0].id }));
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const createAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/users", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "CREATE_ADMIN", ...form }),
    });
    const d = await res.json();
    if (!res.ok) toast.error(d.error || "Gagal menambah admin.");
    else {
      toast.success("Administrator baru berhasil ditambahkan.");
      setForm((p) => ({ ...p, name: "", email: "", password: "" }));
      await load();
    }
  };

  const toggleBlock = async (id: string, isBlocked: boolean) => {
    const res = await fetch("/api/admin/users", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "TOGGLE_BLOCK_USER", id, isBlocked }),
    });
    if (res.ok) {
      toast.success(isBlocked ? "Akun diblokir." : "Blokir akun dibuka.");
      await load();
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Pengguna & Administrator</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Kelola akun pelanggan, blokir penyalahgunaan, serta hak akses RBAC administrator.
        </p>
      </div>

      {loading ? (
        <div className="py-12 text-center">
          <Loader2 className="mx-auto h-7 w-7 animate-spin text-primary" />
        </div>
      ) : (
        <>
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <UserPlus className="h-4 w-4 text-primary" />
                Tambah Administrator
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <form onSubmit={createAdmin} className="grid gap-3 sm:grid-cols-4">
                <Input placeholder="Nama" value={form.name} onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))} required />
                <Input type="email" placeholder="Email" value={form.email} onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))} required />
                <Input type="password" placeholder="Password (min 10 karakter)" value={form.password} onChange={(e) => setForm((p) => ({ ...p, password: e.target.value }))} required />
                <select value={form.roleId} onChange={(e) => setForm((p) => ({ ...p, roleId: e.target.value }))} className="h-10 rounded-lg border border-input bg-background px-3 text-sm">
                  {roles.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name} ({r._count.permissions} izin)
                    </option>
                  ))}
                </select>
                <div className="sm:col-span-4 flex justify-end">
                  <Button type="submit">Simpan Administrator</Button>
                </div>
              </form>

              <div className="space-y-2.5 border-t border-border pt-4">
                {admins.map((a) => {
                  const role = a.role as { name: string; code: string };
                  return (
                    <div key={String(a.id)} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border p-3.5 text-sm">
                      <div>
                        <div className="font-semibold">{String(a.name)}</div>
                        <div className="text-xs text-muted-foreground">{String(a.email)}</div>
                      </div>
                      <Badge variant="info">{role.name}</Badge>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Pelanggan Terdaftar ({users.length})</CardTitle>
            </CardHeader>
            <CardContent>
              {users.length === 0 ? (
                <p className="text-sm text-muted-foreground">Belum ada pelanggan terdaftar.</p>
              ) : (
                <div className="space-y-2.5">
                  {users.map((u) => (
                    <div key={String(u.id)} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border p-3.5 text-sm">
                      <div>
                        <div className="font-semibold">{String(u.name)}</div>
                        <div className="text-xs text-muted-foreground">{String(u.email)}</div>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="text-xs text-muted-foreground">Diblokir</span>
                        <Switch checked={Boolean(u.isBlocked)} onCheckedChange={(v) => toggleBlock(String(u.id), v)} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
